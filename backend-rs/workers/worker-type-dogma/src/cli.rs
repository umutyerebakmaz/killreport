//! Type dogma worker: brings a type's dogma attributes and effects in line
//! with ESI. The Rust counterpart of `backend/src/workers/worker-type-dogma.ts`:
//! same queue, same messages, same tables. A type that already has dogma is
//! updated, never skipped, so a re-run picks up what CCP changed. See the
//! spec, `docs/superpowers/specs/2026-12-27-rust-static-reference-data-design.md`.
//!
//! Run it after the dogma attributes and effects are loaded: an ID those
//! tables do not have is skipped with a warning.
//!
//! Run from `backend/` so it reads the same `.env` as the Node worker:
//! `yarn worker:type-dogma:rs`.

use crate::TypeDogmaWorker;

#[tokio::main]
pub async fn main() -> anyhow::Result<()> {
    runner::run(|r| TypeDogmaWorker {
        pool: r.pool,
        esi: r.esi,
    })
    .await
}
