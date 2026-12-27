//! Fetch one killmail by hand. Run from `backend/` so it reads the same
//! `.env` as the Node script:
//!
//! ```text
//! yarn fetch:killmail:rs <killmail_id> <killmail_hash>
//! ```

use crate::{fetch, parse_args, Request};
use anyhow::Context as _;
use chrono::Utc;
use esi::{EsiClient, RateLimiter};
use killmail_writer::Saved;
use tracing::{error, info};

#[tokio::main]
pub async fn main() {
    runner::init();
    let request = match parse_args(&runner::args()) {
        Ok(request) => request,
        Err(message) => {
            error!("❌ {message}");
            std::process::exit(1);
        }
    };
    if let Err(e) = run(&request).await {
        error!("❌ {e:#}");
        std::process::exit(1);
    }
}

async fn run(request: &Request) -> anyhow::Result<()> {
    let database_url = std::env::var("DATABASE_URL").context("DATABASE_URL is not set")?;
    let limiter = RateLimiter::from_env().map_err(anyhow::Error::msg)?;
    let esi = EsiClient::new(limiter);
    let pool = db::worker_pool(&database_url)?;

    info!("📡 fetching killmail {} from ESI...", request.id);
    let fetched = fetch(&pool, &esi, request, Utc::now().naive_utc()).await;
    pool.close().await;
    let fetched = fetched?;

    let detail = &fetched.detail;
    let victim = match detail.victim.character_id {
        Some(id) => id.to_string(),
        None => "none".to_owned(),
    };
    info!("   time: {}", detail.killmail_time);
    info!("   system: {}", detail.solar_system_id);
    info!("   victim character: {victim}");
    info!("   attackers: {}", detail.attackers.len());
    info!("   items: {}", detail.victim.items.len());

    match fetched.saved {
        Saved::AlreadyStored => info!("⚠️  killmail {} is already stored", request.id),
        Saved::Written => {
            info!("✅ killmail {} saved", request.id);
            info!("💡 to fetch the names it is missing:");
            info!("   yarn scan:entities:rs");
            info!("   yarn worker:info:characters:rs");
            info!("   yarn worker:info:corporations:rs");
            info!("   yarn worker:info:alliances:rs");
            info!("   yarn worker:info:types:rs");
        }
    }
    Ok(())
}
