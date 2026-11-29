//! The zKillboard history queue's message. A login publishes
//! `{userId, characterId, characterName, queuedAt}`; the worker's own
//! republish is the shared `{entityId, queuedAt, source}`. Only the
//! character is read.

use runner::EntityQueueMessage;
use serde::Deserialize;

#[derive(Deserialize)]
struct Body {
    #[serde(rename = "characterId", alias = "entityId")]
    character_id: i32,
}

/// `characterId` or `entityId` becomes `entity_id`; every other field is
/// ignored. A body with neither is an error, down the shared failure path.
pub fn parse(body: &[u8]) -> Result<EntityQueueMessage, serde_json::Error> {
    let body: Body = serde_json::from_slice(body)?;
    Ok(EntityQueueMessage {
        entity_id: body.character_id,
        full_sync: false,
        killmail_hash: None,
        announce: false,
    })
}
