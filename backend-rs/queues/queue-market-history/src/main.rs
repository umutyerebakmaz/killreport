//! Market history queue publisher: queues every day of EVE Ref market
//! history an unsettled killmail still needs, for `worker-market-history`.
//! The days come from the `market_history_needs()` SQL function; each
//! message id is the day as YYYYMMDD (`day_id`). See the spec,
//! `docs/superpowers/specs/2026-12-01-kill-date-prices-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node scripts:
//!
//! ```text
//! yarn queue:market-history:rs
//! ```

use anyhow::Context as _;
use mq::{connect, declare_worker_queue, publish_entities};
use queue_market_history::{day_id, needed_days, QUEUE_NAME, SOURCE};
use tracing::{debug, error, info};

#[tokio::main]
async fn main() {
    runner::init();
    if let Err(e) = queue_market_history().await {
        error!("failed to queue market history days: {e:#}");
        std::process::exit(1);
    }
}

async fn queue_market_history() -> anyhow::Result<()> {
    let rabbitmq_url = std::env::var("RABBITMQ_URL").context("RABBITMQ_URL is not set")?;
    let database_url = std::env::var("DATABASE_URL").context("DATABASE_URL is not set")?;

    info!("finding the market history days unsettled killmails need...");
    let pool = db::worker_pool(&database_url)?;
    let days = needed_days(&pool).await;
    pool.close().await;
    let days = days?;
    info!("found {} days to load", days.len());

    if days.is_empty() {
        info!("✅ no days to load");
        return Ok(());
    }

    let ids: Vec<i32> = days.into_iter().map(day_id).collect();
    info!("adding to queue: {QUEUE_NAME}");

    let (connection, channel) = connect(&rabbitmq_url).await?;
    declare_worker_queue(&channel, QUEUE_NAME).await?;
    let queued = publish_entities(
        &channel,
        QUEUE_NAME,
        SOURCE,
        &ids,
        None,
        |batch, total, len| {
            debug!("queued batch {batch}/{total} ({len} days)");
        },
    )
    .await?;

    info!("✅ all {queued} days queued successfully!");
    info!("now run the worker: yarn worker:market-history:rs");

    channel.close(200, "done").await?;
    connection.close(200, "done").await?;
    Ok(())
}
