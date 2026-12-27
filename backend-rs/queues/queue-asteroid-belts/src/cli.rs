//! Asteroid belt repair queue: queues the asteroid belt rows that have no name for
//! `worker-asteroid-belts`. Not part of the normal flow, where the chain creates the
//! rows. The Rust counterpart of `backend/src/queues/queue-asteroid-belts.ts`. See the spec,
//! `docs/superpowers/specs/2026-12-27-rust-universe-chain-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node script:
//! `yarn queue:asteroid-belts:rs`.

use universe_topology::cli::{exit_on_error, repair, Script};

use crate::nameless;

#[tokio::main]
pub async fn main() {
    runner::init();
    let script = Script {
        noun: "asteroid belts",
        worker: "worker:asteroid-belts:rs",
    };
    let result = repair(&script, |pool| async move { nameless(&pool).await }).await;
    exit_on_error(&script, result);
}
