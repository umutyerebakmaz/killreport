//! Station repair queue: queues the station rows that have no name for
//! `worker-stations`. Not part of the normal flow, where the chain creates the
//! rows. The Rust counterpart of `backend/src/queues/queue-stations.ts`. See the spec,
//! `docs/superpowers/specs/2026-12-27-rust-universe-chain-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node script:
//! `yarn queue:stations:rs`.

use universe_topology::cli::{exit_on_error, repair, Script};

use crate::nameless;

#[tokio::main]
pub async fn main() {
    runner::init();
    let script = Script {
        noun: "stations",
        worker: "worker:stations:rs",
    };
    let result = repair(&script, |pool| async move { nameless(&pool).await }).await;
    exit_on_error(&script, result);
}
