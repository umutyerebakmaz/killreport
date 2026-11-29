//! Save one zKillboard page: complete killmails go through the shared
//! killmail writer, the rest wait in `killmail_refs`, and the entities the
//! saved killmails name that the database lacks are queued to their info
//! queues. Nothing is announced: an imported history is not news.

use std::collections::{BTreeSet, HashSet};

use chrono::NaiveDateTime;
use killmail_refs::{record, Ref};
use killmail_writer::missing::missing;
use killmail_writer::{save, Saved};
use mq::EntityMessage;
use runner::Publisher;
use serde_json::Value;
use sqlx::PgPool;
use tracing::warn;

use crate::element::{parse_element, Element};

/// `killmail_refs.source` of what this worker could not save itself.
pub const REF_SOURCE: &str = "zkillboard";
/// `source` of the entity messages.
const MESSAGE_SOURCE: &str = "worker-zkillboard";

/// What one page came to.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct PageTally {
    pub saved: u64,
    /// Already in `killmails`, or seen twice on the page.
    pub stored: u64,
    /// Written to `killmail_refs` for the detail worker.
    pub deferred: u64,
    pub invalid: u64,
    /// Entity messages published.
    pub queued_entities: u64,
}

/// A `save` error only sends that killmail to `killmail_refs`. Any other
/// error once a killmail is written (`missing`, the refs `record`, an
/// entity publish) returns `Err` and drops what the page collected so far:
/// the refs not yet recorded and the entity messages for the killmails
/// already written, which stay written. It
/// heals: the retry, or the next login, walks the month again, the stored
/// killmails are skipped and the rest are saved or recorded, and the
/// entities the dropped messages named are found by `scan:entities`.
pub async fn save_page(
    pool: &PgPool,
    publisher: &dyn Publisher,
    elements: &[Value],
    now: NaiveDateTime,
) -> anyhow::Result<PageTally> {
    let parsed: Vec<Element> = elements.iter().map(parse_element).collect();
    let mut tally = PageTally::default();

    let ids: Vec<i32> = parsed
        .iter()
        .filter_map(|e| match e {
            Element::Killmail { id, .. } | Element::Ref { id, .. } => Some(*id),
            Element::Invalid(_) => None,
        })
        .collect();
    let existing: HashSet<i32> =
        sqlx::query_scalar("SELECT killmail_id FROM killmails WHERE killmail_id = ANY($1::int[])")
            .bind(&ids)
            .fetch_all(pool)
            .await?
            .into_iter()
            .collect();

    let mut refs: Vec<Ref> = Vec::new();
    let (mut alliances, mut corporations, mut characters, mut types) = (
        BTreeSet::new(),
        BTreeSet::new(),
        BTreeSet::new(),
        BTreeSet::new(),
    );
    for element in parsed {
        match element {
            Element::Invalid(reason) => {
                warn!("   ⚠️  zKillboard element skipped: {reason}");
                tally.invalid += 1;
            }
            Element::Killmail { id, .. } | Element::Ref { id, .. } if existing.contains(&id) => {
                tally.stored += 1;
            }
            Element::Ref { id, hash } => refs.push(Ref {
                killmail_id: id,
                killmail_hash: hash,
            }),
            Element::Killmail { id, hash, detail } => match save(pool, &detail, &hash, now).await {
                Ok(Saved::Written) => {
                    tally.saved += 1;
                    let gaps = missing(pool, &detail).await?;
                    alliances.extend(gaps.alliances);
                    corporations.extend(gaps.corporations);
                    characters.extend(gaps.characters);
                    types.extend(gaps.types);
                }
                Ok(Saved::AlreadyStored) => tally.stored += 1,
                Err(error) => {
                    warn!("   ⚠️  killmail {id} not saved, left to the detail worker: {error:#}");
                    refs.push(Ref {
                        killmail_id: id,
                        killmail_hash: hash,
                    });
                }
            },
        }
    }

    tally.deferred = refs.len() as u64;
    record(pool, &refs, REF_SOURCE, now).await?;

    for (queue, ids) in [
        ("esi_alliance_info_queue", alliances),
        ("esi_corporation_info_queue", corporations),
        ("esi_character_info_queue", characters),
        ("esi_type_info_queue", types),
    ] {
        if ids.is_empty() {
            continue;
        }
        let messages: Vec<EntityMessage> = ids
            .into_iter()
            .map(|id| EntityMessage::at(id, MESSAGE_SOURCE, now.and_utc()))
            .collect();
        tally.queued_entities += publisher.publish(queue, &messages, None).await?;
    }
    Ok(tally)
}
