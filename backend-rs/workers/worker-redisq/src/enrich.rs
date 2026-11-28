//! Enrichment before the save (spec §4): every character, corporation,
//! alliance and type the killmail names that the database does not have is
//! fetched from ESI and written, so the killmail never reaches the live feed
//! with a name missing. The writes are `entity_info`'s, the same ones the
//! info workers make.
//!
//! An entity ESI will not give is logged and queued to its own info queue,
//! for its worker to retry; the killmail is saved regardless.

use std::future::Future;

use esi::EsiClient;
use futures_util::stream::{self, StreamExt};
pub use killmail_writer::missing::{missing, Missing};
use killmail_writer::KillmailDetail;
use sqlx::PgPool;
use tracing::warn;

use crate::outbox::Outbox;

/// Fetches in flight at once within one kind, as Node's batches of 10.
const CONCURRENCY: usize = 10;

/// One enrichment's tally.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct Enriched {
    pub written: usize,
    pub failed: usize,
}

/// Fetch and write one kind, [`CONCURRENCY`] at a time; returns the IDs that
/// failed.
async fn fetch_all<'a, F, Fut>(entity: &str, ids: &'a [i32], fetch: F) -> Vec<i32>
where
    F: Fn(i32) -> Fut,
    Fut: Future<Output = anyhow::Result<entity_info::Fetched>> + 'a,
{
    stream::iter(ids.iter().copied())
        .map(|id| {
            let fut = fetch(id);
            async move { (id, fut.await) }
        })
        .buffer_unordered(CONCURRENCY)
        .filter_map(|(id, result)| async move {
            match result {
                Ok(_) => None,
                Err(e) => {
                    warn!("   ✗ {entity} {id} not enriched: {e:#}");
                    Some(id)
                }
            }
        })
        .collect()
        .await
}

/// Write what [`missing`] finds, alliances first, then corporations,
/// characters and types, as Node orders them. Only the lookup's database
/// error is an `Err`; a fetch that fails is counted, logged and queued.
pub async fn enrich(
    pool: &PgPool,
    esi: &EsiClient,
    outbox: &dyn Outbox,
    detail: &KillmailDetail,
) -> sqlx::Result<Enriched> {
    let missing = missing(pool, detail).await?;
    let mut tally = Enriched::default();

    let kinds = [
        ("alliance", &missing.alliances),
        ("corporation", &missing.corporations),
        ("character", &missing.characters),
        ("type", &missing.types),
    ];
    for (entity, ids) in kinds {
        if ids.is_empty() {
            continue;
        }
        let failed = match entity {
            "alliance" => {
                fetch_all(entity, ids, |id| {
                    entity_info::alliance::fetch_and_upsert(pool, esi, id)
                })
                .await
            }
            "corporation" => {
                fetch_all(entity, ids, |id| {
                    entity_info::corporation::fetch_and_upsert(pool, esi, id)
                })
                .await
            }
            "character" => {
                fetch_all(entity, ids, |id| {
                    entity_info::character::fetch_and_upsert(pool, esi, id)
                })
                .await
            }
            _ => {
                fetch_all(entity, ids, |id| {
                    entity_info::type_info::fetch_and_upsert(pool, esi, id)
                })
                .await
            }
        };
        tally.written += ids.len() - failed.len();
        tally.failed += failed.len();
        if !failed.is_empty() {
            let queue = format!("esi_{entity}_info_queue");
            if let Err(e) = outbox.publish_entities(&queue, &failed).await {
                warn!(
                    "   ⚠️  {} {entity}(s) not queued to {queue}: {e:#}",
                    failed.len()
                );
            }
        }
    }
    Ok(tally)
}
