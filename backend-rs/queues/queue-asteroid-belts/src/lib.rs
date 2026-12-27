//! The asteroid belt repair queue's testable part: which rows need a name.

pub mod cli;

use sqlx::PgPool;
use universe_topology::{AsteroidBeltMessage, Envelope};

/// The `source` field of every message, the Node script's name.
pub const SOURCE: &str = "queue-asteroid-belts";

/// Every asteroid belt row without a name, in ID order, as the message its worker
/// reads. The planet and the orbit come from the row, because ESI's by-ID
/// answer has neither.
pub async fn nameless(pool: &PgPool) -> sqlx::Result<Vec<AsteroidBeltMessage>> {
    let rows: Vec<(i32, i32, i32, i32)> = sqlx::query_as(
        "SELECT asteroid_belt_id, solar_system_id, planet_id, COALESCE(orbit_index, 0)
         FROM asteroid_belts
         WHERE name IS NULL
         ORDER BY asteroid_belt_id",
    )
    .fetch_all(pool)
    .await?;
    let envelope = Envelope::now(SOURCE);
    Ok(rows
        .into_iter()
        .map(
            |(belt_id, solar_system_id, planet_id, orbit_index)| AsteroidBeltMessage {
                envelope: envelope.clone(),
                belt_id,
                solar_system_id,
                planet_id,
                orbit_index,
            },
        )
        .collect())
}
