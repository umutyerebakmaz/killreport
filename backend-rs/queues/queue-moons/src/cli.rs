//! Moon repair queue: queues the moon rows that have no name for
//! `worker-moons`. Not part of the normal flow, where the chain creates the
//! rows. The Rust counterpart of `backend/src/queues/queue-moons.ts`. See the spec,
//! `docs/superpowers/specs/2026-12-27-rust-universe-chain-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node script:
//! `yarn queue:moons:rs`.

use universe_topology::cli::{exit_on_error, repair, Script};

use crate::nameless;

#[tokio::main]
pub async fn main() {
    runner::init();
    let script = Script {
        noun: "moons",
        worker: "worker:moons:rs",
    };
    let result = repair(&script, |pool| async move { nameless(&pool).await }).await;
    exit_on_error(&script, result);
}
