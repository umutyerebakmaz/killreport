//! The dogma effect queue publisher's testable part: the ESI list fetch.

pub mod cli;

use esi::{EsiClient, EsiError};

/// The queue `worker-info-dogma-effects` consumes.
pub const QUEUE_NAME: &str = "esi_dogma_effect_info_queue";
/// The `source` field of every message, the Node script's name.
pub const SOURCE: &str = "queue-dogma-effects";

/// Every dogma effect ID ESI knows, unfiltered: this is a root scan, and the
/// worker updates the rows that already exist.
pub async fn fetch_effect_ids(esi: &EsiClient) -> Result<Vec<i32>, EsiError> {
    esi.get("/dogma/effects/").await
}
