//! The zKillboard queue publisher's testable parts: which characters it
//! queues.

pub mod cli;

use sqlx::PgPool;

/// The queue `worker-zkillboard` consumes.
pub const QUEUE_NAME: &str = "zkillboard_character_queue";
/// The `source` field of every message, the Node script's name.
pub const SOURCE: &str = "queue-zkillboard";

/// Every logged-in user's character, in ID order.
///
/// The Node script (`queue-zkillboard-sync.ts:16-26`) also required an
/// unexpired access token. zKillboard history is public and the worker uses
/// no token, so that filter only dropped every user about twenty minutes
/// after their last login, the same mistake `killmail-sync-cron.ts` removed
/// from the ESI syncs.
pub async fn user_character_ids(pool: &PgPool) -> sqlx::Result<Vec<i32>> {
    sqlx::query_scalar("SELECT character_id FROM users ORDER BY character_id")
        .fetch_all(pool)
        .await
}
