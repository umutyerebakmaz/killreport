//! The region queue publisher's testable part: the ESI list fetch.

pub mod cli;

use esi::{EsiClient, EsiError};

/// The queue `worker-regions` consumes. Its messages are plain integers.
pub const QUEUE_NAME: &str = "esi_regions_queue";

/// Every region ID ESI knows, unfiltered: this is a root scan, and the
/// worker updates the rows that already exist.
pub async fn fetch_region_ids(esi: EsiClient) -> Result<Vec<i32>, EsiError> {
    esi.get("/universe/regions/").await
}
