//! The solar system queue publisher's testable part: the ESI list fetch.

pub mod cli;

use esi::{EsiClient, EsiError};

/// The queue `worker-solar-systems` consumes. Its messages are plain integers.
pub const QUEUE_NAME: &str = "esi_solar_systems_queue";

/// Every solar system ID ESI knows, unfiltered: this is a root scan, and the
/// worker updates the rows that already exist.
pub async fn fetch_solar_system_ids(esi: EsiClient) -> Result<Vec<i32>, EsiError> {
    esi.get("/universe/systems/").await
}
