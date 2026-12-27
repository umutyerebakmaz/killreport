//! The queue publisher's testable part: where the IDs come from.

pub mod cli;

use sqlx::PgPool;

/// The queue `worker-type-dogma` consumes.
pub const QUEUE_NAME: &str = "esi_type_dogma_queue";
/// The `source` field of every message, the Node script's name.
pub const SOURCE: &str = "queue-type-dogma";

/// Every type in the table, in ID order.
pub async fn type_ids(pool: &PgPool) -> sqlx::Result<Vec<i32>> {
    sqlx::query_scalar("SELECT id FROM types ORDER BY id")
        .fetch_all(pool)
        .await
}
