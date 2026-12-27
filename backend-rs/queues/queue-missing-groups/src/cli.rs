//! Missing item group queue publisher: queues every item group a type names that
//! is not in the database yet, for `worker-info-item-groups`.
//! The Rust counterpart of `backend/src/queues/queue-missing-groups.ts`: same queue,
//! same messages. See the spec,
//! `docs/superpowers/specs/2026-12-27-rust-static-reference-data-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node script:
//! `yarn queue:missing-groups:rs`.

use crate::{missing_group_ids, QUEUE_NAME, SOURCE};
use anyhow::Context as _;
use mq::{connect, declare_worker_queue, publish_entities};
use tracing::{debug, error, info};

/// The priority the Node script has always sent.
const PRIORITY: u8 = 5;

#[tokio::main]
pub async fn main() {
    runner::init();
    if let Err(e) = queue_ids().await {
        error!("failed to queue missing item groups: {e:#}");
        std::process::exit(1);
    }
}

async fn queue_ids() -> anyhow::Result<()> {
    let rabbitmq_url = std::env::var("RABBITMQ_URL").context("RABBITMQ_URL is not set")?;
    let database_url = std::env::var("DATABASE_URL").context("DATABASE_URL is not set")?;

    info!("scanning types for missing item groups...");
    let pool = db::worker_pool(&database_url)?;
    let ids = missing_group_ids(&pool).await;
    pool.close().await;
    let ids = ids?;
    info!("found {} missing item groups", ids.len());
    if ids.is_empty() {
        info!("all item groups are already in the database!");
        return Ok(());
    }

    info!("adding to queue: {QUEUE_NAME}");

    let (connection, channel) = connect(&rabbitmq_url).await?;
    declare_worker_queue(&channel, QUEUE_NAME).await?;
    let queued = publish_entities(
        &channel,
        QUEUE_NAME,
        SOURCE,
        &ids,
        Some(PRIORITY),
        |batch, total, len| {
            debug!("queued batch {batch}/{total} ({len} missing item groups)");
        },
    )
    .await?;

    info!("all {queued} missing item groups queued successfully!");
    info!("now run the worker: yarn worker:info:item-groups:rs");

    channel.close(200, "done").await?;
    connection.close(200, "done").await?;
    Ok(())
}
