//! The backfill worker's parts, split from the binary so the tests can reach
//! them: the read, the formula, the write, and `handle`.

use anyhow::bail;
use chrono::{NaiveDateTime, Utc};
use killmail_value::{compute, type_info, Item, Values};
use runner::{Context, Outcome, Processed, Worker};
use sqlx::PgPool;

pub struct BackfillWorker {
    pub pool: PgPool,
}

/// What [`backfill`] did with one killmail.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Backfilled {
    NoKillmail,
    NoVictim,
    /// No market data at all, not settled: the row keeps whatever value it
    /// had, and a later run tries again.
    Zero,
    /// Zero, and settled: every price is final and nothing has one. The
    /// row keeps its value and is only marked `values_settled`.
    ZeroSettled,
    Saved(Values),
}

impl Worker for BackfillWorker {
    const QUEUE_NAME: &'static str = "backfill_killmail_values_queue";
    const CONSUMER_TAG: &'static str = "worker-backfill-values-rs";
    const STARTED: &'static str = "💰 backfill killmail values worker started";
    const WAITING_FOR: &'static str = "killmails";
    const ENTITY: &'static str = "killmail";

    async fn handle(&self, id: i32, _ctx: &Context<'_>) -> anyhow::Result<Processed> {
        let (outcome, detail) = match backfill(&self.pool, id, Utc::now().naive_utc()).await? {
            Backfilled::NoKillmail => (Outcome::Unchanged, format!(" {id} (not found)")),
            Backfilled::NoVictim => (Outcome::Unchanged, format!(" {id} (no victim)")),
            Backfilled::Zero => (Outcome::Unchanged, format!(" {id} (zero values)")),
            Backfilled::ZeroSettled => (Outcome::Updated, format!(" {id} (zero values, settled)")),
            Backfilled::Saved(v) => (
                Outcome::Updated,
                format!(
                    " KM {id}: total={:.2}, destroyed={:.2}, dropped={:.2}, settled={}",
                    v.total, v.destroyed, v.dropped, v.settled
                ),
            ),
        };
        Ok(Processed { outcome, detail })
    }
}

/// Recalculate one killmail's value at its kill-date prices and save it,
/// with `values_settled`, to `killmails` and its denormalized copy in
/// `killmail_filters`, in one transaction. `now` is
/// `updated_at`, bound from the application in UTC: Prisma's `@updatedAt`
/// is not written by raw SQL, and the database's own clock would be the
/// session's local time.
pub async fn backfill(
    pool: &PgPool,
    killmail_id: i32,
    now: NaiveDateTime,
) -> anyhow::Result<Backfilled> {
    // `killmail_time` is a UTC `timestamp without time zone`; its date is
    // the kill day, independent of the session's time zone.
    let found: Option<(NaiveDateTime, Option<i32>)> = sqlx::query_as(
        "SELECT k.killmail_time, v.ship_type_id
         FROM killmails k
         LEFT JOIN victims v ON v.killmail_id = k.killmail_id
         WHERE k.killmail_id = $1",
    )
    .bind(killmail_id)
    .fetch_optional(pool)
    .await?;
    let (kill_date, ship_type_id) = match found {
        None => return Ok(Backfilled::NoKillmail),
        Some((_, None)) => return Ok(Backfilled::NoVictim),
        Some((killmail_time, Some(ship_type_id))) => (killmail_time.date(), ship_type_id),
    };

    // In `id` order, so the sum adds the items in a fixed order.
    let items: Vec<(i32, Option<i32>, Option<i32>, i32)> = sqlx::query_as(
        "SELECT item_type_id, quantity_destroyed, quantity_dropped, singleton
         FROM killmail_items
         WHERE killmail_id = $1
         ORDER BY id",
    )
    .bind(killmail_id)
    .fetch_all(pool)
    .await?;
    let items: Vec<Item> = items
        .into_iter()
        .map(
            |(type_id, quantity_destroyed, quantity_dropped, singleton)| Item {
                type_id,
                quantity_destroyed,
                quantity_dropped,
                singleton,
            },
        )
        .collect();

    let mut type_ids: Vec<i32> = std::iter::once(ship_type_id)
        .chain(items.iter().map(|item| item.type_id))
        .collect();
    type_ids.sort_unstable();
    type_ids.dedup();
    let types = type_info(pool, &type_ids, kill_date).await?;

    let values = compute(ship_type_id, &items, &types);
    if values.is_zero() {
        if !values.settled {
            return Ok(Backfilled::Zero);
        }
        // Final, and nothing has a price: the value stays as it is, but the
        // daily run need not pick the killmail up again.
        sqlx::query("UPDATE killmails SET values_settled = true WHERE killmail_id = $1")
            .bind(killmail_id)
            .execute(pool)
            .await?;
        return Ok(Backfilled::ZeroSettled);
    }

    let mut tx = pool.begin().await?;
    let updated = sqlx::query(
        "UPDATE killmails
         SET total_value = $2, destroyed_value = $3, dropped_value = $4,
             values_settled = $5, updated_at = $6
         WHERE killmail_id = $1",
    )
    .bind(killmail_id)
    .bind(values.total)
    .bind(values.destroyed)
    .bind(values.dropped)
    .bind(values.settled)
    .bind(now)
    .execute(&mut *tx)
    .await?
    .rows_affected();
    if updated != 1 {
        bail!("killmail {killmail_id} was not updated ({updated} rows)");
    }
    sqlx::query("UPDATE killmail_filters SET total_value = $2 WHERE killmail_id = $1")
        .bind(killmail_id)
        .bind(values.total)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;

    Ok(Backfilled::Saved(values))
}
