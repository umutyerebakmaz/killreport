//! The connection life of a worker: setup, the reconnect loop, one
//! connection's consume, the drained-queue summary and the shutdown.
//! The worker-specific parts are the [`Worker`] constants.

use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;

use anyhow::{bail, Context as _};
use futures_util::StreamExt;
use lapin::options::{
    BasicCancelOptions, BasicConsumeOptions, BasicQosOptions, ConfirmSelectOptions,
};
use lapin::types::FieldTable;
use sqlx::PgPool;
use tracing::{error, info, warn};

use esi::{EsiClient, RateLimiter};
use mq::{connect, declare_worker_queue, LapinDelivery};

use crate::prefetch::prefetch_from_env;
use crate::publisher::ChannelPublisher;
use crate::shutdown::shutdown_signal;
use crate::totals::QUIET;
use crate::{process_one, queues_to_declare, Context, Settled, Totals, Worker};

const RECONNECT_DELAY: Duration = Duration::from_secs(5);

/// What `run` hands the worker's constructor: its own pool and ESI client.
pub struct Resources {
    pub pool: PgPool,
    pub esi: EsiClient,
}

/// Load `.env` and set up logging, the way every worker and queue publisher
/// starts. The `.env` is the one in the working directory: `backend/.env`
/// when run from `backend/` as the `package.json` scripts do.
pub fn init() {
    let dotenv = dotenvy::dotenv();
    tracing_subscriber::fmt()
        .with_target(false)
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| tracing_subscriber::EnvFilter::new("info")),
        )
        .init();
    if let Some(warning) = dotenv_warning(&dotenv) {
        warn!("{warning}");
    }
}

/// What to log about loading `.env`; `None` when it loaded or there is none.
/// A broken line is never quoted: it may hold a password.
fn dotenv_warning(result: &Result<PathBuf, dotenvy::Error>) -> Option<String> {
    match result {
        Ok(_) => None,
        Err(e) if e.not_found() => None,
        Err(dotenvy::Error::LineParse(..)) => Some(
            "⚠️  .env has a line that cannot be parsed; it and every setting after it were not \
             loaded. Put values that hold a space, $ or \\ in single quotes"
                .to_owned(),
        ),
        Err(e) => Some(format!("⚠️  could not read .env: {e}")),
    }
}

/// The command-line arguments a job was given: everything after
/// `killreport-rs <command>`. Every queue and worker runs as a subcommand of
/// the one `killreport-rs` binary, so the first two arguments are the binary
/// and the subcommand.
pub fn args() -> Vec<String> {
    std::env::args().skip(2).collect()
}

/// Run one info worker until a shutdown signal: load `.env`, set up logging,
/// build the resources, then connect, consume and reconnect.
pub async fn run<W: Worker>(build: impl FnOnce(Resources) -> W) -> anyhow::Result<()> {
    init();

    let database_url = std::env::var("DATABASE_URL").context("DATABASE_URL is not set")?;
    let rabbitmq_url = std::env::var("RABBITMQ_URL").context("RABBITMQ_URL is not set")?;
    let limiter = RateLimiter::from_env().map_err(anyhow::Error::msg)?;
    let prefetch = prefetch_from_env().map_err(anyhow::Error::msg)?;

    let pool = db::worker_pool(&database_url)?;
    let worker = Arc::new(build(Resources {
        pool: pool.clone(),
        esi: EsiClient::new(limiter),
    }));
    let shutting_down = Arc::new(AtomicBool::new(false));

    info!("{}", W::STARTED);
    if W::OUTPUT_QUEUES.is_empty() {
        info!("📦 queue: {}", W::QUEUE_NAME);
    } else {
        info!("📦 input queue: {}", W::QUEUE_NAME);
        for output in W::OUTPUT_QUEUES {
            info!("📦 output queue: {output}");
        }
    }
    info!("⚡ prefetch: {prefetch} concurrent\n");

    while !shutting_down.load(Ordering::SeqCst) {
        match run_connection(&worker, &shutting_down, &rabbitmq_url, prefetch).await {
            Ok(()) if shutting_down.load(Ordering::SeqCst) => break,
            Ok(()) => error!("💥 worker error: the consumer stopped"),
            Err(e) => {
                if shutting_down.load(Ordering::SeqCst) {
                    info!("worker stopped during shutdown");
                    break;
                }
                error!("💥 worker error: {e:#}");
            }
        }
        info!("🔄 reconnecting in 5 seconds...");
        tokio::select! {
            _ = tokio::time::sleep(RECONNECT_DELAY) => {}
            _ = shutdown_signal() => {
                shutting_down.store(true, Ordering::SeqCst);
            }
        }
    }

    info!("worker stopped");
    pool.close().await;
    Ok(())
}

/// One connection's life: declare, consume until the channel closes or a
/// shutdown signal cancels the consumer, then let the in-flight messages
/// finish.
async fn run_connection<W: Worker>(
    worker: &Arc<W>,
    shutting_down: &Arc<AtomicBool>,
    url: &str,
    prefetch: u16,
) -> anyhow::Result<()> {
    let (connection, channel) = connect(url).await?;
    for queue in queues_to_declare::<W>() {
        declare_worker_queue(&channel, queue).await?;
    }
    channel
        .basic_qos(prefetch, BasicQosOptions::default())
        .await?;

    // Publishing gets its own channel on the same connection, in confirm
    // mode, so its confirms never mix with the consumer's deliveries.
    let publisher_channel = connection.create_channel().await?;
    publisher_channel
        .confirm_select(ConfirmSelectOptions::default())
        .await?;
    let publisher = ChannelPublisher {
        channel: publisher_channel.clone(),
    };
    let ctx = Context::new(&publisher);

    info!("✅ connected to RabbitMQ");
    info!("⏳ waiting for {}...\n", W::WAITING_FOR);

    let consumer = channel
        .basic_consume(
            W::QUEUE_NAME,
            W::CONSUMER_TAG,
            BasicConsumeOptions::default(),
            FieldTable::default(),
        )
        .await?;

    let totals = Arc::new(Totals::new());
    let summary = tokio::spawn(report_when_drained::<W>(Arc::clone(&totals)));

    // On Ctrl+C or SIGTERM, stop taking new messages; the stream then ends
    // once the broker confirms, and the ones in hand still finish.
    let cancel = {
        let shutting_down = Arc::clone(shutting_down);
        let channel = channel.clone();
        tokio::spawn(async move {
            shutdown_signal().await;
            warn!("\n\n⚠️  shutting down...");
            shutting_down.store(true, Ordering::SeqCst);
            let _ = channel
                .basic_cancel(W::CONSUMER_TAG, BasicCancelOptions::default())
                .await;
        })
    };

    // A lost publisher channel ends the connection the same way: the first
    // delivery to hit it cancels the consumer, the in-flight ones finish,
    // and the error below sends `run` round its reconnect loop. The message
    // that hit it was never settled, so closing the channel hands it back to
    // the broker.
    let publisher_lost = AtomicBool::new(false);
    let (ctx, publisher_lost_ref) = (&ctx, &publisher_lost);

    consumer
        .for_each_concurrent(usize::from(prefetch), |delivery| {
            let worker = Arc::clone(worker);
            let totals = Arc::clone(&totals);
            let channel = channel.clone();
            async move {
                match delivery {
                    Ok(delivery) => {
                        // Already buffered when the publisher was lost: leave
                        // it unsettled for the broker to redeliver; this saves
                        // an ESI request and a DB read per buffered delivery.
                        if publisher_lost_ref.load(Ordering::SeqCst) {
                            return;
                        }
                        let settle = LapinDelivery {
                            channel: &channel,
                            delivery: &delivery,
                        };
                        let settled = process_one(&*worker, &settle, &totals, ctx).await;
                        if settled == Settled::PublisherLost
                            && !publisher_lost_ref.swap(true, Ordering::SeqCst)
                        {
                            let _ = channel
                                .basic_cancel(W::CONSUMER_TAG, BasicCancelOptions::default())
                                .await;
                        }
                    }
                    Err(e) => error!("❌ channel error: {e}"),
                }
            }
        })
        .await;

    summary.abort();
    cancel.abort();
    let _ = publisher_channel.close(200, "worker stopping").await;
    let _ = channel.close(200, "worker stopping").await;
    let _ = connection.close(200, "worker stopping").await;
    if publisher_lost.load(Ordering::SeqCst) {
        bail!("publisher channel lost");
    }
    Ok(())
}

/// Every 5 s, once 5 s have passed since the last message and at least one
/// was processed, print the summary.
async fn report_when_drained<W: Worker>(totals: Arc<Totals>) {
    let mut tick = tokio::time::interval(QUIET);
    tick.tick().await;
    loop {
        tick.tick().await;
        if totals.summary_due() {
            let line = "━".repeat(60);
            info!("\n{line}");
            info!("✅ queue completed!");
            info!("{}", W::summary(&totals));
            info!("{line}\n");
            info!("⏳ waiting for new messages...\n");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::dotenv_warning;

    #[test]
    fn a_broken_env_line_warns_without_its_content() {
        let error = dotenvy::from_read("DATABASE_URL=hunter2 secret\n".as_bytes()).unwrap_err();
        let warning = dotenv_warning(&Err(error)).expect("a warning");
        assert!(warning.contains(".env"));
        assert!(!warning.contains("hunter2") && !warning.contains("secret"));
    }

    #[test]
    fn a_missing_or_good_env_file_is_silent() {
        let missing = dotenvy::Error::Io(std::io::ErrorKind::NotFound.into());
        assert_eq!(dotenv_warning(&Err(missing)), None);
        assert_eq!(dotenv_warning(&Ok(".env".into())), None);
    }

    #[test]
    fn an_unreadable_env_file_warns() {
        let denied = dotenvy::Error::Io(std::io::ErrorKind::PermissionDenied.into());
        assert!(dotenv_warning(&Err(denied)).is_some());
    }
}
