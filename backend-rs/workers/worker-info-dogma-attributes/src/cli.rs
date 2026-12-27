//! Dogma attribute info worker: fetches dogma attributes from ESI and saves them. The
//! Rust counterpart of `backend/src/workers/worker-info-dogma-attributes.ts`: same queue,
//! same messages, same columns. An existing row is updated, never skipped, so
//! a re-run picks up what CCP changed. See the spec,
//! `docs/superpowers/specs/2026-12-27-rust-static-reference-data-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node worker:
//! `yarn worker:info:dogma-attributes:rs`.

use crate::AttributeWorker;

#[tokio::main]
pub async fn main() -> anyhow::Result<()> {
    runner::run(|r| AttributeWorker {
        pool: r.pool,
        esi: r.esi,
    })
    .await
}
