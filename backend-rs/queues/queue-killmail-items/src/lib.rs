//! The killmail items queue's parts, split from the binary so the tests can
//! reach them. `worker-killmail-items` depends on this crate for
//! `QUEUE_NAME`. See the spec,
//! `docs/superpowers/specs/2026-12-01-killmail-container-items-design.md`.

pub mod cli;

use sqlx::PgPool;

pub const QUEUE_NAME: &str = "esi_killmail_items_queue";
pub const SOURCE: &str = "queue-killmail-items";

/// Killmails saved before container contents were stored: those with a
/// top-level item that can hold others and no content row yet.
///
/// An item that can hold others, checked against live data on 2026-12-01:
/// - a container: groups 12 Cargo Container, 340 Secure Cargo Container,
///   448 Audit Log Secure Container, 649 Freight Container;
/// - an assembled ship (category 6) in the Ship Hangar (flag 90), the Fleet
///   Hangar (155), a specialized ship hold (138-142) or the Frigate Escape
///   Bay (179), whose contents are its own fit. The escape bay alone held a
///   ship on 2,716 killmails on 2026-12-01.
///
/// A killmail whose containers were all empty has no content row either, so
/// it comes back on every run; they are few, and the run is by hand.
pub async fn candidates(pool: &PgPool) -> sqlx::Result<Vec<i32>> {
    sqlx::query_scalar(
        "SELECT DISTINCT ki.killmail_id
         FROM killmail_items ki
         JOIN types t ON t.id = ki.item_type_id
         JOIN item_groups g ON g.id = t.group_id
         WHERE ki.parent_item_id IS NULL
           AND (g.id IN (12, 340, 448, 649)
                OR (g.category_id = 6 AND ki.flag IN (90, 155, 138, 139, 140, 141, 142, 179)))
           AND NOT EXISTS (
               SELECT 1 FROM killmail_items c
               WHERE c.killmail_id = ki.killmail_id
                 AND c.parent_item_id IS NOT NULL)
         ORDER BY ki.killmail_id",
    )
    .fetch_all(pool)
    .await
}
