//! The queue publisher's testable part: where the IDs come from.

pub mod cli;

use sqlx::PgPool;

/// The queue `worker-info-item-groups` consumes.
pub const QUEUE_NAME: &str = "esi_item_group_info_queue";
/// The `source` field of every message, as the Node script writes it.
pub const SOURCE: &str = "queueMissingGroups";

/// Every group a type belongs to that `item_groups` does not have, in ID
/// order.
pub async fn missing_group_ids(pool: &PgPool) -> sqlx::Result<Vec<i32>> {
    sqlx::query_scalar(
        "SELECT DISTINCT t.group_id
         FROM types t
         WHERE NOT EXISTS (SELECT 1 FROM item_groups g WHERE g.id = t.group_id)
         ORDER BY t.group_id",
    )
    .fetch_all(pool)
    .await
}
