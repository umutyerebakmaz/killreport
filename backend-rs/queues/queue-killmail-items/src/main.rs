//! Killmail items queue publisher: queues the killmails saved before
//! container contents were stored, for `worker-killmail-items` to fetch
//! again from ESI. See the spec,
//! `docs/superpowers/specs/2026-12-01-killmail-container-items-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node scripts:
//!
//! ```text
//! yarn queue:killmail-items:rs
//! ```

use anyhow::Context as _;
use lapin::options::ConfirmSelectOptions;
use mq::{connect, declare_worker_queue, publish_killmails};
use queue_killmail_items::{candidates, QUEUE_NAME, SOURCE};
use tracing::{error, info};

const BATCH: usize = 500;

#[tokio::main]
async fn main() {
    runner::init();
    if let Err(e) = queue_killmail_items().await {
        error!("failed to queue killmails for their items: {e:#}");
        std::process::exit(1);
    }
}

async fn queue_killmail_items() -> anyhow::Result<()> {
    let rabbitmq_url = std::env::var("RABBITMQ_URL").context("RABBITMQ_URL is not set")?;
    let database_url = std::env::var("DATABASE_URL").context("DATABASE_URL is not set")?;

    info!("finding killmails stored without their container contents...");
    let pool = db::worker_pool(&database_url)?;
    let ids = candidates(&pool).await;
    pool.close().await;
    let ids = ids?;
    info!("found {} killmails", ids.len());
    if ids.is_empty() {
        info!("✅ nothing to fetch again");
        return Ok(());
    }

    let (connection, channel) = connect(&rabbitmq_url).await?;
    declare_worker_queue(&channel, QUEUE_NAME).await?;
    channel
        .confirm_select(ConfirmSelectOptions::default())
        .await?;
    let mut queued = 0;
    for chunk in ids.chunks(BATCH) {
        queued += publish_killmails(&channel, QUEUE_NAME, SOURCE, chunk).await?;
        info!("  📤 queued {queued}/{}", ids.len());
    }
    info!("✅ successfully queued {queued} killmails to {QUEUE_NAME}");
    info!("now run the worker: yarn worker:killmail-items:rs");

    channel.close(200, "done").await?;
    connection.close(200, "done").await?;
    Ok(())
}
