//! The star repair queue's testable part: which rows need a name.

pub mod cli;

use sqlx::PgPool;
use universe_topology::{Envelope, StarMessage};

/// The `source` field of every message, the Node script's name.
pub const SOURCE: &str = "queue-stars";

/// Every star row without a name, in ID order, as the message its worker
/// reads.
pub async fn nameless(pool: &PgPool) -> sqlx::Result<Vec<StarMessage>> {
    let rows: Vec<(i32, i32)> = sqlx::query_as(
        "SELECT star_id, solar_system_id
         FROM stars
         WHERE name IS NULL
         ORDER BY star_id",
    )
    .fetch_all(pool)
    .await?;
    let envelope = Envelope::now(SOURCE);
    Ok(rows
        .into_iter()
        .map(|(star_id, solar_system_id)| StarMessage {
            envelope: envelope.clone(),
            star_id,
            solar_system_id,
        })
        .collect())
}
