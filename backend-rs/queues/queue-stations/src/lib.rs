//! The station repair queue's testable part: which rows need a name.

pub mod cli;

use sqlx::PgPool;
use universe_topology::{Envelope, StationMessage};

/// The `source` field of every message, the Node script's name.
pub const SOURCE: &str = "queue-stations";

/// Every station row without a name, in ID order, as the message its worker
/// reads.
pub async fn nameless(pool: &PgPool) -> sqlx::Result<Vec<StationMessage>> {
    let rows: Vec<(i32, i32)> = sqlx::query_as(
        "SELECT station_id, solar_system_id
         FROM stations
         WHERE name IS NULL
         ORDER BY station_id",
    )
    .fetch_all(pool)
    .await?;
    let envelope = Envelope::now(SOURCE);
    Ok(rows
        .into_iter()
        .map(|(station_id, solar_system_id)| StationMessage {
            envelope: envelope.clone(),
            station_id,
            solar_system_id,
        })
        .collect())
}
