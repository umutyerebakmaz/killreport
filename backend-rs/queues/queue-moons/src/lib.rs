//! The moon repair queue's testable part: which rows need a name.

pub mod cli;

use sqlx::PgPool;
use universe_topology::{Envelope, MoonMessage};

/// The `source` field of every message, the Node script's name.
pub const SOURCE: &str = "queue-moons";

/// Every moon row without a name, in ID order, as the message its worker
/// reads. The planet and the orbit come from the row, because ESI's by-ID
/// answer has neither.
pub async fn nameless(pool: &PgPool) -> sqlx::Result<Vec<MoonMessage>> {
    let rows: Vec<(i32, i32, i32, i32)> = sqlx::query_as(
        "SELECT moon_id, solar_system_id, planet_id, COALESCE(orbit_index, 0)
         FROM moons
         WHERE name IS NULL
         ORDER BY moon_id",
    )
    .fetch_all(pool)
    .await?;
    let envelope = Envelope::now(SOURCE);
    Ok(rows
        .into_iter()
        .map(
            |(moon_id, solar_system_id, planet_id, orbit_index)| MoonMessage {
                envelope: envelope.clone(),
                moon_id,
                solar_system_id,
                planet_id,
                orbit_index,
            },
        )
        .collect())
}
