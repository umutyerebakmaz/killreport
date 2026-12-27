//! The type dogma worker: one message brings one type's
//! `type_dogma_attributes` and `type_dogma_effects` rows in line with ESI.

pub mod cli;

use std::collections::BTreeMap;

use esi::EsiClient;
use runner::{Context, Outcome, Processed, Worker};
use serde::Deserialize;
use sqlx::PgPool;
use tracing::warn;

/// The dogma part of `GET /universe/types/{id}/`. ESI leaves a list out when
/// the type has none, so an absent one is empty. `type_id` is required: an
/// answer without it is not a type and must not empty the type's rows.
#[derive(Debug, Clone, Default, Deserialize)]
pub struct TypeDogma {
    pub type_id: i32,
    #[serde(default)]
    pub dogma_attributes: Vec<TypeAttribute>,
    #[serde(default)]
    pub dogma_effects: Vec<TypeEffect>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct TypeAttribute {
    pub attribute_id: i32,
    pub value: f64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct TypeEffect {
    pub effect_id: i32,
    #[serde(default)]
    pub is_default: bool,
}

/// What [`sync`] did.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Synced {
    /// Rows inserted, updated or deleted; a row already right is not counted.
    pub changed: u64,
    /// IDs ESI lists that `dogma_attributes` does not have. Not stored.
    pub unknown_attributes: Vec<i32>,
    /// The same for `dogma_effects`.
    pub unknown_effects: Vec<i32>,
}

/// Make a type's rows in both tables match `dogma`, in one transaction: rows
/// ESI no longer lists go, the rest are inserted or updated, and a row whose
/// value is already right is not written.
///
/// The type's row is locked first, so two deliveries of the same type run one
/// after the other and cannot deadlock. A repeated ID is written once.
pub async fn sync(pool: &PgPool, type_id: i32, dogma: &TypeDogma) -> sqlx::Result<Synced> {
    let (attribute_ids, values): (Vec<i32>, Vec<f64>) = dogma
        .dogma_attributes
        .iter()
        .map(|a| (a.attribute_id, a.value))
        .collect::<BTreeMap<_, _>>()
        .into_iter()
        .unzip();
    let (effect_ids, defaults): (Vec<i32>, Vec<bool>) = dogma
        .dogma_effects
        .iter()
        .map(|e| (e.effect_id, e.is_default))
        .collect::<BTreeMap<_, _>>()
        .into_iter()
        .unzip();

    let mut tx = pool.begin().await?;
    sqlx::query("SELECT 1 FROM types WHERE id = $1 FOR NO KEY UPDATE")
        .bind(type_id)
        .execute(&mut *tx)
        .await?;

    // Read before the inserts: an ID added to those tables in between is then
    // reported although it was stored, never dropped without a word.
    let unknown_attributes = sqlx::query_scalar(
        "SELECT u.id FROM unnest($1::int4[]) AS u(id)
         WHERE NOT EXISTS (SELECT 1 FROM dogma_attributes d WHERE d.id = u.id)
         ORDER BY u.id",
    )
    .bind(&attribute_ids)
    .fetch_all(&mut *tx)
    .await?;
    let unknown_effects = sqlx::query_scalar(
        "SELECT u.id FROM unnest($1::int4[]) AS u(id)
         WHERE NOT EXISTS (SELECT 1 FROM dogma_effects d WHERE d.id = u.id)
         ORDER BY u.id",
    )
    .bind(&effect_ids)
    .fetch_all(&mut *tx)
    .await?;

    let mut changed = 0;
    changed += sqlx::query(
        "DELETE FROM type_dogma_attributes WHERE type_id = $1 AND attribute_id <> ALL($2)",
    )
    .bind(type_id)
    .bind(&attribute_ids)
    .execute(&mut *tx)
    .await?
    .rows_affected();
    changed += sqlx::query(
        "INSERT INTO type_dogma_attributes (type_id, attribute_id, value, created_at, updated_at)
         SELECT $1, u.id, u.value, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
         FROM unnest($2::int4[], $3::float8[]) AS u(id, value)
         JOIN dogma_attributes d ON d.id = u.id
         ORDER BY u.id
         ON CONFLICT (type_id, attribute_id) DO UPDATE SET
           value = EXCLUDED.value,
           updated_at = EXCLUDED.updated_at
         WHERE type_dogma_attributes.value IS DISTINCT FROM EXCLUDED.value",
    )
    .bind(type_id)
    .bind(&attribute_ids)
    .bind(&values)
    .execute(&mut *tx)
    .await?
    .rows_affected();
    changed +=
        sqlx::query("DELETE FROM type_dogma_effects WHERE type_id = $1 AND effect_id <> ALL($2)")
            .bind(type_id)
            .bind(&effect_ids)
            .execute(&mut *tx)
            .await?
            .rows_affected();
    changed += sqlx::query(
        "INSERT INTO type_dogma_effects (type_id, effect_id, is_default, created_at, updated_at)
         SELECT $1, u.id, u.value, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
         FROM unnest($2::int4[], $3::bool[]) AS u(id, value)
         JOIN dogma_effects d ON d.id = u.id
         ORDER BY u.id
         ON CONFLICT (type_id, effect_id) DO UPDATE SET
           is_default = EXCLUDED.is_default,
           updated_at = EXCLUDED.updated_at
         WHERE type_dogma_effects.is_default IS DISTINCT FROM EXCLUDED.is_default",
    )
    .bind(type_id)
    .bind(&effect_ids)
    .bind(&defaults)
    .execute(&mut *tx)
    .await?
    .rows_affected();
    tx.commit().await?;

    Ok(Synced {
        changed,
        unknown_attributes,
        unknown_effects,
    })
}

pub struct TypeDogmaWorker {
    pub pool: PgPool,
    pub esi: EsiClient,
}

impl Worker for TypeDogmaWorker {
    const QUEUE_NAME: &'static str = "esi_type_dogma_queue";
    const CONSUMER_TAG: &'static str = "worker-type-dogma-rs";
    const STARTED: &'static str = "🔧 type dogma worker started";
    const WAITING_FOR: &'static str = "types";
    const ENTITY: &'static str = "type";

    async fn handle(&self, id: i32, _ctx: &Context<'_>) -> anyhow::Result<Processed> {
        let name: Option<String> = sqlx::query_scalar("SELECT name FROM types WHERE id = $1")
            .bind(id)
            .fetch_optional(&self.pool)
            .await?;
        let Some(name) = name else {
            warn!("  ⚠️  type {id} is not in the database, skipping");
            return Ok(Processed {
                outcome: Outcome::Unchanged,
                detail: format!(" type {id} (not in the database)"),
            });
        };

        let dogma: TypeDogma = self.esi.get(&format!("/universe/types/{id}/")).await?;
        let synced = sync(&self.pool, id, &dogma).await?;
        if !synced.unknown_attributes.is_empty() {
            warn!(
                "  ⚠️  [{id}] {name}: attributes not in the database: {:?}",
                synced.unknown_attributes
            );
        }
        if !synced.unknown_effects.is_empty() {
            warn!(
                "  ⚠️  [{id}] {name}: effects not in the database: {:?}",
                synced.unknown_effects
            );
        }

        Ok(Processed {
            outcome: if synced.changed > 0 {
                Outcome::Updated
            } else {
                Outcome::Unchanged
            },
            detail: format!(
                " [{id}] {name}: {} attributes, {} effects, {} rows changed",
                dogma.dogma_attributes.len(),
                dogma.dogma_effects.len(),
                synced.changed
            ),
        })
    }
}
