//! Solar system queue publisher: fetches every solar system ID from ESI and queues it
//! for `worker-solar-systems`. The Rust counterpart of
//! `backend/src/queues/queue-solar-systems.ts`: same queue, same messages. See the spec,
//! `docs/superpowers/specs/2026-12-27-rust-universe-chain-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node script:
//! `yarn queue:solar-systems:rs`.

use universe_topology::cli::{exit_on_error, root_scan, Script};

use crate::{fetch_solar_system_ids, QUEUE_NAME};

#[tokio::main]
pub async fn main() {
    runner::init();
    let script = Script {
        noun: "solar systems",
        worker: "worker:solar-systems:rs",
    };
    exit_on_error(
        &script,
        root_scan(&script, QUEUE_NAME, fetch_solar_system_ids).await,
    );
}
