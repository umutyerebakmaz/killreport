//! Constellation queue publisher: fetches every constellation ID from ESI and queues it
//! for `worker-constellations`. The Rust counterpart of
//! `backend/src/queues/queue-constellations.ts`: same queue, same messages. See the spec,
//! `docs/superpowers/specs/2026-12-27-rust-universe-chain-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node script:
//! `yarn queue:constellations:rs`.

use universe_topology::cli::{exit_on_error, root_scan, Script};

use crate::{fetch_constellation_ids, QUEUE_NAME};

#[tokio::main]
pub async fn main() {
    runner::init();
    let script = Script {
        noun: "constellations",
        worker: "worker:constellations:rs",
    };
    exit_on_error(
        &script,
        root_scan(&script, QUEUE_NAME, fetch_constellation_ids).await,
    );
}
