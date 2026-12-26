//! A killmail's ISK value: the formula of
//! `backend/src/helpers/calculate-killmail-values.ts`, split into a pure
//! [`compute`] and the one read it needs, [`type_info`]. Shared by the
//! backfill worker and the killmail writer; see the specs,
//! `docs/superpowers/specs/2026-11-26-rust-backfill-values-design.md` and
//! `docs/superpowers/specs/2026-12-01-kill-date-prices-design.md`.
//!
//! Each type is priced on the killmail's UTC day by the SQL function
//! `kill_date_prices` (migration
//! `20261226201332_kill_date_prices_history_fallback`), the one place the
//! price rule lives. A price is *settled* once the market days it rests on
//! are loaded; until then it comes from the days that are loaded, or from
//! today's `market_prices.sell` when there are none, and the killmail's
//! `values_settled` stays false so the daily backfill recomputes it.
//!
//! The arithmetic keeps Node's order (the ship first, then each item in
//! turn, `total` summed on its own rather than as `destroyed + dropped`) so
//! that the `f64` results match the Node worker's to the bit.

use std::collections::HashMap;

use chrono::NaiveDate;
use sqlx::PgExecutor;

/// Pods: `CAPSULE_GROUP_IDS` in `backend/src/config/ship-groups.ts`. Group,
/// not type 670, so that the Genolution variant counts as well.
pub const CAPSULE_GROUP_ID: i32 = 29;
/// A pod's flat price, as zKillboard and EVE-KILL value it: a pod has no
/// market price of its own, and what a pod kill is worth lives in its
/// implants.
pub const CAPSULE_VALUE: f64 = 10000.0;
/// A blueprint copy's fixed price.
const BPC_VALUE: f64 = 0.01;
/// `killmail_items.singleton` of a blueprint copy.
const SINGLETON_COPY: i32 = 2;

/// One `killmail_items` row.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Item {
    pub type_id: i32,
    pub quantity_destroyed: Option<i32>,
    pub quantity_dropped: Option<i32>,
    pub singleton: i32,
}

/// What the formula needs to know about a type. A type missing from the map
/// counts as the default: no price, not settled, no group, not a blueprint.
#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub struct TypeInfo {
    /// The unit price on the kill date, from `kill_date_prices`.
    pub price: f64,
    /// Whether `price` is final; when false it is interim: loaded
    /// history first, then today's sell, then 0.
    pub settled: bool,
    /// `None` for a type `types` does not have yet.
    pub group_id: Option<i32>,
    /// The type's category is named `blueprint`, case-insensitively.
    pub is_blueprint: bool,
}

/// The three cached columns of `killmails`, rounded to two places, and
/// `values_settled`.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Values {
    pub total: f64,
    pub destroyed: f64,
    pub dropped: f64,
    /// The ship's and every item's price is settled.
    pub settled: bool,
}

impl Values {
    /// All three are zero: no market data at all.
    pub fn is_zero(&self) -> bool {
        self.total == 0.0 && self.destroyed == 0.0 && self.dropped == 0.0
    }
}

/// The value of a killmail whose victim flew `ship_type_id`. The ship is
/// always destroyed; a pod is worth [`CAPSULE_VALUE`], a blueprint copy
/// 0.01, anything else its kill-date price, and a type without one 0. The
/// values are settled when the ship's and every item's price is.
pub fn compute(ship_type_id: i32, items: &[Item], types: &HashMap<i32, TypeInfo>) -> Values {
    let lookup = |id: i32| types.get(&id).copied().unwrap_or_default();

    let ship = lookup(ship_type_id);
    let ship_price = if ship.group_id == Some(CAPSULE_GROUP_ID) {
        CAPSULE_VALUE
    } else {
        ship.price
    };

    let mut total = ship_price;
    let mut destroyed = ship_price;
    let mut dropped = 0.0;
    let mut settled = ship.settled;

    for item in items {
        let info = lookup(item.type_id);
        let price = if info.is_blueprint && item.singleton == SINGLETON_COPY {
            BPC_VALUE
        } else {
            info.price
        };
        let quantity_destroyed = f64::from(item.quantity_destroyed.unwrap_or(0));
        let quantity_dropped = f64::from(item.quantity_dropped.unwrap_or(0));

        destroyed += price * quantity_destroyed;
        dropped += price * quantity_dropped;
        total += price * (quantity_destroyed + quantity_dropped);
        settled &= info.settled;
    }

    Values {
        total: round2(total),
        destroyed: round2(destroyed),
        dropped: round2(dropped),
        settled,
    }
}

/// `Math.round(x * 100) / 100`. The values are never negative, where
/// `round` (half away from zero) and `Math.round` (half up) agree.
fn round2(x: f64) -> f64 {
    (x * 100.0).round() / 100.0
}

/// Kill-date price, settled flag, group and blueprint flag for every type
/// in `type_ids`, in one query. `kill_date` is the killmail's UTC day.
/// `kill_date_prices` returns a row for every distinct ID, so every type
/// is in the map; types, groups and categories are left-joined, and a type
/// `types` does not have yet keeps its price with no group.
pub async fn type_info<'e>(
    executor: impl PgExecutor<'e>,
    type_ids: &[i32],
    kill_date: NaiveDate,
) -> sqlx::Result<HashMap<i32, TypeInfo>> {
    let rows: Vec<(i32, f64, bool, Option<i32>, bool)> = sqlx::query_as(
        "SELECT p.type_id,
                p.price,
                p.settled,
                t.group_id,
                COALESCE(lower(c.name) = 'blueprint', false)
         FROM kill_date_prices($1, $2) p
         LEFT JOIN types t ON t.id = p.type_id
         LEFT JOIN item_groups g ON g.id = t.group_id
         LEFT JOIN categories c ON c.id = g.category_id",
    )
    .bind(type_ids)
    .bind(kill_date)
    .fetch_all(executor)
    .await?;

    Ok(rows
        .into_iter()
        .map(|(id, price, settled, group_id, is_blueprint)| {
            (
                id,
                TypeInfo {
                    price,
                    settled,
                    group_id,
                    is_blueprint,
                },
            )
        })
        .collect())
}
