//! Killmail items worker: fetches a stored killmail again from ESI's public
//! `/killmails/{id}/{hash}/` and rewrites its items, container contents
//! included, and its values. For killmails saved before contents were
//! stored; `queue-killmail-items` finds them. See the spec,
//! `docs/superpowers/specs/2026-12-01-killmail-container-items-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node scripts:
//! `yarn worker:killmail-items:rs`.

use worker_killmail_items::ItemsWorker;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    runner::run(|r| ItemsWorker {
        pool: r.pool,
        esi: r.esi,
    })
    .await
}
