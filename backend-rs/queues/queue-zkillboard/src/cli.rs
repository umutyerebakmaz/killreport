//! zKillboard queue publisher: queues every logged-in user's character for
//! `worker-zkillboard`, which imports the killmail history zKillboard has and
//! the database does not. The Rust counterpart of
//! `backend/src/queues/queue-zkillboard-sync.ts`.
//!
//! The message is the shared `{entityId, queuedAt, source}`, the shape the
//! worker republishes itself; it reads `entityId` as well as the Node
//! script's `characterId`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node script:
//!
//! ```text
//! yarn queue:zkillboard:rs
//! ```

use crate::{user_character_ids, QUEUE_NAME, SOURCE};
use anyhow::Context as _;
use mq::{connect, declare_worker_queue, publish_entities};
use tracing::{debug, error, info, warn};

/// The priority the Node script has always sent.
const PRIORITY: u8 = 5;

#[tokio::main]
pub async fn main() {
    runner::init();
    if let Err(e) = queue_zkillboard().await {
        error!("failed to queue users: {e:#}");
        std::process::exit(1);
    }
}

async fn queue_zkillboard() -> anyhow::Result<()> {
    let rabbitmq_url = std::env::var("RABBITMQ_URL").context("RABBITMQ_URL is not set")?;
    let database_url = std::env::var("DATABASE_URL").context("DATABASE_URL is not set")?;

    info!("queueing users for killmail sync...");
    let pool = db::worker_pool(&database_url)?;
    let ids = user_character_ids(&pool).await;
    pool.close().await;
    let ids = ids?;

    if ids.is_empty() {
        warn!("no users found, they need to log in via SSO first");
        return Ok(());
    }

    info!("found {} users", ids.len());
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
            debug!("queued batch {batch}/{total} ({len} characters)");
        },
    )
    .await?;

    info!("✅ all {queued} users queued successfully!");
    info!("now run the worker: yarn worker:zkillboard:rs");

    channel.close(200, "done").await?;
    connection.close(200, "done").await?;
    Ok(())
}
