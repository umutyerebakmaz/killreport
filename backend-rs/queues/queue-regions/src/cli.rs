//! Region queue publisher: fetches every region ID from ESI and queues it
//! for `worker-regions`. The Rust counterpart of
//! `backend/src/queues/queue-regions.ts`: same queue, same messages. See the spec,
//! `docs/superpowers/specs/2026-12-27-rust-universe-chain-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node script:
//! `yarn queue:regions:rs`.

use universe_topology::cli::{exit_on_error, root_scan, Script};

use crate::{fetch_region_ids, QUEUE_NAME};

#[tokio::main]
pub async fn main() {
    runner::init();
    let script = Script {
        noun: "regions",
        worker: "worker:regions:rs",
    };
    exit_on_error(
        &script,
        root_scan(&script, QUEUE_NAME, fetch_region_ids).await,
    );
}
