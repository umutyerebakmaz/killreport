//! The alliance and corporation character queue publisher's testable parts:
//! where the IDs come from.

pub mod cli;

use sqlx::PgPool;

/// The queue `worker-info-characters` consumes.
pub const QUEUE_NAME: &str = "esi_character_info_queue";
/// The `source` field of every message, the same as the Node script.
pub const SOURCE: &str = "alliance_corporation_characters";

/// Every character an alliance names as its creator, or a corporation as its
/// CEO or creator, that `characters` does not have yet, in ID order
/// (`queue-alliance-corporation-characters.ts:47-103`, as one anti-join).
///
/// NPCs are left out: an ID below 1,000,000 or in 3,000,000..4,000,000 is an
/// NPC (the rule `isNPCCharacter` states and CLAUDE.md documents for this
/// script), and NPC corporations' CEOs are ESI lookups that never resolve.
/// The same rule leaves out 0, which Node skipped as falsy.
pub async fn missing_character_ids(pool: &PgPool) -> sqlx::Result<Vec<i32>> {
    sqlx::query_scalar(
        "SELECT ids.id
         FROM (
           SELECT creator_id AS id FROM alliances
           UNION
           SELECT ceo_id FROM corporations
           UNION
           SELECT creator_id FROM corporations
         ) ids
         WHERE ids.id >= 1000000
           AND NOT (ids.id >= 3000000 AND ids.id < 4000000)
           AND NOT EXISTS (SELECT 1 FROM characters c WHERE c.id = ids.id)
         ORDER BY ids.id",
    )
    .fetch_all(pool)
    .await
}
