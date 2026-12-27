//! The dogma attribute queue publisher's testable part: the ESI list fetch.

pub mod cli;

use esi::{EsiClient, EsiError};

/// The queue `worker-info-dogma-attributes` consumes.
pub const QUEUE_NAME: &str = "esi_dogma_attribute_info_queue";
/// The `source` field of every message, the Node script's name.
pub const SOURCE: &str = "queue-dogma-attributes";

/// Every dogma attribute ID ESI knows, unfiltered: this is a root scan, and the
/// worker updates the rows that already exist.
pub async fn fetch_attribute_ids(esi: &EsiClient) -> Result<Vec<i32>, EsiError> {
    esi.get("/dogma/attributes/").await
}
