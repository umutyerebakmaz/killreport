//! Market history worker: downloads one day's EVE Ref market history file
//! and writes the Jita average, or NULL, for every type the unsettled kills
//! need on that day. The only writer of `market_history`. See the spec,
//! `docs/superpowers/specs/2026-12-01-kill-date-prices-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the other workers:
//! `yarn worker:market-history:rs`.

use worker_market_history::{everef, MarketHistoryWorker};

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    runner::run(|r| MarketHistoryWorker {
        pool: r.pool,
        http: everef::client(),
        base_url: everef::BASE_URL.to_owned(),
        today: || chrono::Utc::now().date_naive(),
    })
    .await
}
