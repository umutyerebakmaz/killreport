//! The planet repair queue's testable part: which rows need a name.

pub mod cli;

use sqlx::PgPool;
use universe_topology::{Envelope, PlanetMessage};

/// The `source` field of every message, the Node script's name.
pub const SOURCE: &str = "queue-planets";

/// Every planet row without a name, in ID order, as the message its worker
/// reads. The child lists stay empty: `worker-planets` numbers children by
/// their place in the list, so sending the ones the database has could
/// renumber them, and nameless children have repair queues of their own.
pub async fn nameless(pool: &PgPool) -> sqlx::Result<Vec<PlanetMessage>> {
    let rows: Vec<(i32, i32, i32)> = sqlx::query_as(
        "SELECT planet_id, solar_system_id, COALESCE(orbit_index, 0)
         FROM planets
         WHERE name IS NULL
         ORDER BY planet_id",
    )
    .fetch_all(pool)
    .await?;
    let envelope = Envelope::now(SOURCE);
    Ok(rows
        .into_iter()
        .map(|(planet_id, solar_system_id, orbit_index)| PlanetMessage {
            envelope: envelope.clone(),
            planet_id,
            solar_system_id,
            orbit_index,
            moon_ids: Vec::new(),
            asteroid_belt_ids: Vec::new(),
        })
        .collect())
}
