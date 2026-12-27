//! The category queue publisher's testable part: the ESI list fetch.

pub mod cli;

use esi::{EsiClient, EsiError};

/// The queue `worker-info-categories` consumes.
pub const QUEUE_NAME: &str = "esi_category_info_queue";
/// The `source` field of every message, the Node script's name.
pub const SOURCE: &str = "queue-categories";

/// Every category ID ESI knows, unfiltered: this is a root scan, and the
/// worker updates the rows that already exist.
pub async fn fetch_category_ids(esi: &EsiClient) -> Result<Vec<i32>, EsiError> {
    esi.get("/universe/categories/").await
}
