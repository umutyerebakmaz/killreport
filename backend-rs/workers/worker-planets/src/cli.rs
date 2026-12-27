//! Planet worker: the Rust counterpart of
//! `backend/src/workers/worker-planets.ts`. Same queue, same messages, same columns.
//! See the spec, `docs/superpowers/specs/2026-12-27-rust-universe-chain-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node worker:
//! `yarn worker:planets:rs`.

use crate::PlanetWorker;

#[tokio::main]
pub async fn main() -> anyhow::Result<()> {
    runner::run(|r| PlanetWorker {
        pool: r.pool,
        esi: r.esi,
    })
    .await
}
