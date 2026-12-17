//! Character killmail queue publisher: queues the characters named on the
//! command line for `worker-zkillboard`, which imports their killmail history
//! from zKillboard. Any character, not only logged-in users; no token is
//! needed. The Rust counterpart of both
//! `backend/src/queues/queue-character-killmails.ts` and
//! `backend/src/queues/queue-character-zkillboard.ts`, which queue the same
//! message onto the same queue; the worker reads only the character ID, so
//! the second one's name argument is not needed.
//!
//! Run from `backend/` so it reads the same `.env` as the Node script:
//!
//! ```text
//! yarn queue:character:rs 95465499
//! yarn queue:character:rs 95465499 123456789 987654321
//! ```

use crate::{parse_ids, QUEUE_NAME, SOURCE};
use anyhow::Context as _;
use mq::{connect, declare_worker_queue, publish_entities};
use tracing::{debug, error, info, warn};

#[tokio::main]
pub async fn main() {
    runner::init();
    if let Err(e) = queue_character_killmails().await {
        error!("failed to queue characters: {e:#}");
        std::process::exit(1);
    }
}

async fn queue_character_killmails() -> anyhow::Result<()> {
    let args = runner::args();
    let (ids, invalid) = parse_ids(&args);
    for arg in &invalid {
        warn!("skipping invalid ID: {arg}");
    }
    if ids.is_empty() {
        error!("usage: yarn queue:character:rs <characterId1> <characterId2> ...");
        std::process::exit(1);
    }

    let rabbitmq_url = std::env::var("RABBITMQ_URL").context("RABBITMQ_URL is not set")?;
    info!("queueing {} character(s) for killmail sync...", ids.len());

    let (connection, channel) = connect(&rabbitmq_url).await?;
    declare_worker_queue(&channel, QUEUE_NAME).await?;
    let queued = publish_entities(
        &channel,
        QUEUE_NAME,
        SOURCE,
        &ids,
        None,
        |batch, total, len| {
            debug!("queued batch {batch}/{total} ({len} characters)");
        },
    )
    .await?;

    info!("✅ successfully queued {queued} character(s)");
    info!("now run the worker: yarn worker:zkillboard:rs");

    channel.close(200, "done").await?;
    connection.close(200, "done").await?;
    Ok(())
}
