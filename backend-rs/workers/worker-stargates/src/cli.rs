//! Stargate worker: the Rust counterpart of
//! `backend/src/workers/worker-stargates.ts`. Same queue, same messages, same columns.
//! See the spec, `docs/superpowers/specs/2026-12-27-rust-universe-chain-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node worker:
//! `yarn worker:stargates:rs`.

use crate::StargateWorker;

#[tokio::main]
pub async fn main() -> anyhow::Result<()> {
    runner::run(|r| StargateWorker {
        pool: r.pool,
        esi: r.esi,
    })
    .await
}
