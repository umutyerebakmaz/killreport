//! The stargate repair queue's testable part: which rows need a name.

pub mod cli;

use sqlx::PgPool;
use universe_topology::{Envelope, StargateMessage};

/// The `source` field of every message, the Node script's name.
pub const SOURCE: &str = "queue-stargates";

/// Every stargate row without a name, in ID order, as the message its worker
/// reads.
pub async fn nameless(pool: &PgPool) -> sqlx::Result<Vec<StargateMessage>> {
    let rows: Vec<(i32, i32)> = sqlx::query_as(
        "SELECT stargate_id, solar_system_id
         FROM stargates
         WHERE name IS NULL
         ORDER BY stargate_id",
    )
    .fetch_all(pool)
    .await?;
    let envelope = Envelope::now(SOURCE);
    Ok(rows
        .into_iter()
        .map(|(stargate_id, solar_system_id)| StargateMessage {
            envelope: envelope.clone(),
            stargate_id,
            solar_system_id,
        })
        .collect())
}
