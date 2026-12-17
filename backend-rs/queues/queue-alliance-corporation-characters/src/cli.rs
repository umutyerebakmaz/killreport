//! Alliance and corporation character queue publisher: queues every alliance
//! creator, corporation CEO and corporation creator the database does not
//! have a character row for, for `worker-info-characters`. The Rust
//! counterpart of `backend/src/queues/queue-alliance-corporation-characters.ts`:
//! same queue, same messages.
//!
//! Run from `backend/` so it reads the same `.env` as the Node script:
//!
//! ```text
//! yarn queue:alliance-corp-characters:rs
//! ```

use crate::{missing_character_ids, QUEUE_NAME, SOURCE};
use anyhow::Context as _;
use mq::{connect, declare_worker_queue, publish_entities};
use tracing::{error, info};

/// The priority the Node script has always sent.
const PRIORITY: u8 = 5;

#[tokio::main]
pub async fn main() {
    runner::init();
    if let Err(e) = queue_alliance_corporation_characters().await {
        error!("failed to queue characters: {e:#}");
        std::process::exit(1);
    }
}

async fn queue_alliance_corporation_characters() -> anyhow::Result<()> {
    let rabbitmq_url = std::env::var("RABBITMQ_URL").context("RABBITMQ_URL is not set")?;
    let database_url = std::env::var("DATABASE_URL").context("DATABASE_URL is not set")?;

    info!("collecting alliance and corporation characters missing from the database...");
    let pool = db::worker_pool(&database_url)?;
    let ids = missing_character_ids(&pool).await;
    pool.close().await;
    let ids = ids?;
    info!("{} characters need enrichment", ids.len());

    if ids.is_empty() {
        info!("✅ all characters already exist in database, nothing to queue");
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
            info!("batch {batch}/{total}: {len} characters queued");
        },
    )
    .await?;

    info!("✅ successfully queued {queued} characters!");
    info!("next step: yarn worker:info:characters:rs");

    channel.close(200, "done").await?;
    connection.close(200, "done").await?;
    Ok(())
}
