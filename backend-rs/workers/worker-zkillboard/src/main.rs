//! zKillboard history import: for each character a login queues, walks the
//! months of its zKillboard history the database is missing and saves them
//! through the shared killmail writer. The Rust counterpart of
//! `backend/src/workers/worker-zkillboard-sync.ts`: same queue, same
//! messages. See the spec,
//! `docs/superpowers/specs/2026-11-29-zkillboard-history-import-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node worker:
//! `yarn worker:zkillboard:rs`.

use std::time::Duration;

use redis::aio::{ConnectionManager, ConnectionManagerConfig};
use tracing::warn;
use worker_zkillboard::import::{ZkillboardWorker, HARD_CEILING};
use worker_zkillboard::{Spacer, ZkillClient, BASE_URL};

/// zKillboard's spacing, shared by every process (root `CLAUDE.md`).
const GAP: Duration = Duration::from_secs(10);
const BUDGET: Duration = Duration::from_secs(20 * 60);
const REDIS_TIMEOUT: Duration = Duration::from_secs(2);

async fn connect_redis() -> Result<ConnectionManager, String> {
    let url = std::env::var("REDIS_URL").map_err(|_| "REDIS_URL is not set".to_owned())?;
    let client = redis::Client::open(url).map_err(|e| e.to_string())?;
    ConnectionManager::new_with_config(
        client,
        ConnectionManagerConfig::new()
            .set_connection_timeout(Some(REDIS_TIMEOUT))
            .set_response_timeout(Some(REDIS_TIMEOUT))
            .set_number_of_retries(1),
    )
    .await
    .map_err(|e| e.to_string())
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    // `runner::run` loads `.env` too, but Redis is connected first, outside
    // its synchronous constructor; the warning waits until logging is set up.
    let _ = dotenvy::dotenv();
    let redis = connect_redis().await;
    runner::run(|r| {
        let redis = match redis {
            Ok(conn) => Some(conn),
            Err(err) => {
                warn!("⚠️  no Redis ({err}): spacing locally, importing without locks or walked markers");
                None
            }
        };
        ZkillboardWorker {
            pool: r.pool,
            client: ZkillClient::new(BASE_URL, Spacer::new(redis.clone(), GAP)),
            redis,
            budget: BUDGET,
            ceiling: HARD_CEILING,
        }
    })
    .await
}
