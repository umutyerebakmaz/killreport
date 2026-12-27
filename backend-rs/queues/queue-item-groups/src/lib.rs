//! The item group queue publisher's testable part: the ESI list fetch.

pub mod cli;

use esi::{EsiClient, EsiError};

/// The queue `worker-info-item-groups` consumes.
pub const QUEUE_NAME: &str = "esi_item_group_info_queue";
/// The `source` field of every message, the Node script's name.
pub const SOURCE: &str = "queue-item-groups";

/// Every item group ID ESI knows, unfiltered: this is a root scan, and the
/// worker updates the rows that already exist.
///
/// The list is paged (`X-Pages: 2` on 2026-12-27). A page that cannot be
/// read fails the whole fetch, so a partial list is never queued.
pub async fn fetch_item_group_ids(esi: &EsiClient) -> Result<Vec<i32>, EsiError> {
    esi.get_paged("/universe/groups/").await
}
