//! Type dogma queue publisher: queues every type in the database for
//! `worker-type-dogma`, which brings its dogma up to date.
//! The Rust counterpart of `backend/src/queues/queue-type-dogma.ts`: same queue,
//! same messages. See the spec,
//! `docs/superpowers/specs/2026-12-27-rust-static-reference-data-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node script:
//! `yarn queue:type-dogma:rs`.

use crate::{type_ids, QUEUE_NAME, SOURCE};
use anyhow::Context as _;
use mq::{connect, declare_worker_queue, publish_entities};
use tracing::{debug, error, info};

#[tokio::main]
pub async fn main() {
    runner::init();
    if let Err(e) = queue_ids().await {
        error!("failed to queue types: {e:#}");
        std::process::exit(1);
    }
}

async fn queue_ids() -> anyhow::Result<()> {
    let rabbitmq_url = std::env::var("RABBITMQ_URL").context("RABBITMQ_URL is not set")?;
    let database_url = std::env::var("DATABASE_URL").context("DATABASE_URL is not set")?;

    info!("reading all type IDs from the database...");
    let pool = db::worker_pool(&database_url)?;
    let ids = type_ids(&pool).await;
    pool.close().await;
    let ids = ids?;
    info!("found {} types", ids.len());
    if ids.is_empty() {
        info!("no types in the database, nothing to queue");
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
        None,
        |batch, total, len| {
            debug!("queued batch {batch}/{total} ({len} types)");
        },
    )
    .await?;

    info!("all {queued} types queued successfully!");
    info!("now run the worker: yarn worker:type-dogma:rs");

    channel.close(200, "done").await?;
    connection.close(200, "done").await?;
    Ok(())
}
