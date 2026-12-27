//! Dogma effect queue publisher: fetches every dogma effect ID from ESI and queues it
//! for `worker-info-dogma-effects`. The Rust counterpart of
//! `backend/src/queues/queue-dogma-effects.ts`: same queue, same messages. See the
//! spec, `docs/superpowers/specs/2026-12-27-rust-static-reference-data-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node script:
//! `yarn queue:dogma-effects:rs`.

use crate::{fetch_effect_ids, QUEUE_NAME, SOURCE};
use anyhow::Context as _;
use esi::{EsiClient, RateLimiter};
use mq::{connect, declare_worker_queue, publish_entities};
use tracing::{debug, error, info};

#[tokio::main]
pub async fn main() {
    runner::init();
    if let Err(e) = queue_ids().await {
        error!("failed to queue dogma effects: {e:#}");
        std::process::exit(1);
    }
}

async fn queue_ids() -> anyhow::Result<()> {
    info!("fetching all dogma effect IDs from ESI...");

    let rabbitmq_url = std::env::var("RABBITMQ_URL").context("RABBITMQ_URL is not set")?;
    let limiter = RateLimiter::from_env().map_err(anyhow::Error::msg)?;
    let ids = fetch_effect_ids(&EsiClient::new(limiter)).await?;
    info!("found {} dogma effects", ids.len());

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
            debug!("queued batch {batch}/{total} ({len} dogma effects)");
        },
    )
    .await?;

    info!("all {queued} dogma effects queued successfully!");
    info!("now run the worker: yarn worker:info:dogma-effects:rs");

    channel.close(200, "done").await?;
    connection.close(200, "done").await?;
    Ok(())
}
