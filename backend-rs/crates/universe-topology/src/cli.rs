//! The half of a universe queue publisher that is the same in all nine: the
//! environment, the connection, the confirmed publish and the log lines.

use std::future::Future;

use anyhow::Context as _;
use esi::{EsiClient, EsiError, RateLimiter};
use lapin::options::ConfirmSelectOptions;
use mq::{connect, declare_worker_queue, publish_bodies};
use sqlx::PgPool;
use tracing::{error, info};

use crate::{bodies, TopologyMessage};

/// How a publisher names itself in the log.
pub struct Script {
    /// The plural it queues, such as `solar systems`.
    pub noun: &'static str,
    /// The `package.json` script to run next.
    pub worker: &'static str,
}

/// Log a failure and exit 1, the way the Node scripts do.
pub fn exit_on_error(script: &Script, result: anyhow::Result<()>) {
    if let Err(e) = result {
        error!("failed to queue {}: {e:#}", script.noun);
        std::process::exit(1);
    }
}

/// A root scan: every ID an ESI list endpoint returns, unfiltered, each as a
/// plain integer. Nothing is queued unless the whole list came back.
pub async fn root_scan<F>(
    script: &Script,
    queue: &str,
    fetch: impl FnOnce(EsiClient) -> F,
) -> anyhow::Result<()>
where
    F: Future<Output = Result<Vec<i32>, EsiError>>,
{
    info!("fetching all {} from ESI...", script.noun);
    let limiter = RateLimiter::from_env().map_err(anyhow::Error::msg)?;
    let ids = fetch(EsiClient::new(limiter)).await?;
    info!("found {} {}", ids.len(), script.noun);
    let plain: Vec<Vec<u8>> = ids.iter().map(|id| id.to_string().into_bytes()).collect();
    send(script, queue, &plain).await
}

/// A repair: the rows `find` returns, queued again for their worker. The
/// broker is not contacted when there are none.
pub async fn repair<M, F>(script: &Script, find: impl FnOnce(PgPool) -> F) -> anyhow::Result<()>
where
    M: TopologyMessage,
    F: Future<Output = sqlx::Result<Vec<M>>>,
{
    let database_url = std::env::var("DATABASE_URL").context("DATABASE_URL is not set")?;
    let pool = db::worker_pool(&database_url)?;
    let messages = find(pool.clone()).await;
    pool.close().await;
    let messages = messages?;
    if messages.is_empty() {
        info!("nothing to do: all {} already have a name.", script.noun);
        return Ok(());
    }
    info!("found {} {} with no name", messages.len(), script.noun);
    send(script, M::QUEUE, &bodies(&messages)).await
}

async fn send(script: &Script, queue: &str, bodies: &[Vec<u8>]) -> anyhow::Result<()> {
    let rabbitmq_url = std::env::var("RABBITMQ_URL").context("RABBITMQ_URL is not set")?;
    info!("adding to queue: {queue}");
    let (connection, channel) = connect(&rabbitmq_url).await?;
    declare_worker_queue(&channel, queue).await?;
    channel
        .confirm_select(ConfirmSelectOptions::default())
        .await?;
    let queued = publish_bodies(&channel, queue, bodies, None).await?;
    info!("all {queued} {} queued successfully!", script.noun);
    info!("now run the worker: yarn {}", script.worker);
    channel.close(200, "done").await?;
    connection.close(200, "done").await?;
    Ok(())
}
