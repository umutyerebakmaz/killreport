//! Print the topology report. Run from `backend/` so it reads the same
//! `.env` as the Node script:
//!
//! ```text
//! yarn doctor:topology:rs
//! ```

use crate::{inspect, lines, Parking};
use anyhow::Context as _;
use lapin::options::QueueDeclareOptions;
use lapin::types::FieldTable;
use mq::retry_topology::PARKING;
use tracing::{error, info};

#[tokio::main]
pub async fn main() {
    runner::init();
    if let Err(e) = run().await {
        error!("topology doctor failed: {e:#}");
        std::process::exit(1);
    }
}

async fn run() -> anyhow::Result<()> {
    let database_url = std::env::var("DATABASE_URL").context("DATABASE_URL is not set")?;
    info!("🩺 topology doctor");

    let pool = db::worker_pool(&database_url)?;
    let report = inspect(&pool).await;
    pool.close().await;

    // The database half stands on its own: a broker that is down is a line
    // in the report, not a reason to lose it.
    let parking = parking()
        .await
        .unwrap_or_else(|e| Parking::Unreachable(format!("{e:#}")));
    for line in lines(&report?, &parking) {
        info!("{line}");
    }
    Ok(())
}

async fn parking() -> anyhow::Result<Parking> {
    let url = std::env::var("RABBITMQ_URL").context("RABBITMQ_URL is not set")?;
    let (connection, channel) = mq::connect(&url).await?;
    // Passive: asks about the queue without creating it.
    let declared = channel
        .queue_declare(
            PARKING,
            QueueDeclareOptions {
                passive: true,
                ..QueueDeclareOptions::default()
            },
            FieldTable::default(),
        )
        .await;
    let _ = connection.close(200, "done").await;
    match declared {
        Ok(queue) => Ok(Parking::Messages(queue.message_count())),
        Err(lapin::Error::ProtocolError(e)) if e.get_id() == 404 => Ok(Parking::NotDeclared),
        Err(e) => Err(e.into()),
    }
}
