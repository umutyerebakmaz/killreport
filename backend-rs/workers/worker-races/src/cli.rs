//! Race job: fetches every race from ESI and saves it, then exits. The
//! Rust counterpart of `backend/src/workers/worker-races.ts`. Static data: run
//! by hand, never on a timer. Unlike Node it exits 1 when a row cannot be
//! written. See the spec,
//! `docs/superpowers/specs/2026-12-27-rust-static-reference-data-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node script:
//! `yarn worker:races:rs`.

use crate::sync;
use anyhow::Context as _;
use esi::{EsiClient, RateLimiter};
use tracing::{error, info};

#[tokio::main]
pub async fn main() {
    runner::init();
    if let Err(e) = run().await {
        error!("❌ race sync failed: {e:#}");
        std::process::exit(1);
    }
}

async fn run() -> anyhow::Result<()> {
    let database_url = std::env::var("DATABASE_URL").context("DATABASE_URL is not set")?;
    let limiter = RateLimiter::from_env().map_err(anyhow::Error::msg)?;

    info!("🚀 starting race sync...");
    let pool = db::worker_pool(&database_url)?;
    let result = sync(&EsiClient::new(limiter), &pool).await;
    pool.close().await;
    info!("✅ race sync completed! total: {}", result?);
    Ok(())
}
