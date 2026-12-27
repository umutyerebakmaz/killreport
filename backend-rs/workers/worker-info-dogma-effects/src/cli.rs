//! Dogma effect info worker: fetches dogma effects from ESI and saves them. The
//! Rust counterpart of `backend/src/workers/worker-info-dogma-effects.ts`: same queue,
//! same messages, same columns. An existing row is updated, never skipped, so
//! a re-run picks up what CCP changed. See the spec,
//! `docs/superpowers/specs/2026-12-27-rust-static-reference-data-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node worker:
//! `yarn worker:info:dogma-effects:rs`.

use crate::EffectWorker;

#[tokio::main]
pub async fn main() -> anyhow::Result<()> {
    runner::run(|r| EffectWorker {
        pool: r.pool,
        esi: r.esi,
    })
    .await
}
