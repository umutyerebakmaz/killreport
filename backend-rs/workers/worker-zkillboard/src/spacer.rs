//! The pause between two zKillboard requests, shared by every process that
//! talks to it: one Redis key holds the next allowed moment.

use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use redis::aio::ConnectionManager;
use tracing::warn;

/// The key every process contends on.
pub const KEY: &str = "zkillboard:api:next";
/// Wait when the key has no usable TTL left (expired or gone between calls).
const FALLBACK_WAIT: Duration = Duration::from_millis(50);

/// `gap` is 10 seconds in production; tests pass a short one.
pub struct Spacer {
    redis: Option<ConnectionManager>,
    gap: Duration,
    key: String,
    token: String,
    /// The earliest the next request may go, for a run with no Redis (or
    /// one whose Redis just failed).
    local_next: Mutex<Option<Instant>>,
}

impl Spacer {
    pub fn new(redis: Option<ConnectionManager>, gap: Duration) -> Self {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(0, |d| d.as_nanos());
        Self {
            redis,
            gap,
            key: KEY.to_owned(),
            token: format!("{}-{nanos}", std::process::id()),
            local_next: Mutex::new(None),
        }
    }

    /// Use another key, so tests never contend with a real run.
    pub fn with_key(mut self, key: impl Into<String>) -> Self {
        self.key = key.into();
        self
    }

    /// Returns when this caller may send its request, and books the next
    /// slot `gap` later.
    pub async fn wait(&self) {
        if let Some(redis) = &self.redis {
            match self.wait_redis(redis.clone()).await {
                Ok(()) => return,
                Err(err) => warn!("zKillboard spacer: Redis failed, spacing locally: {err}"),
            }
        }
        self.wait_local().await;
    }

    async fn wait_redis(&self, mut conn: ConnectionManager) -> redis::RedisResult<()> {
        let gap_ms = u64::try_from(self.gap.as_millis()).unwrap_or(u64::MAX);
        loop {
            let set: Option<String> = redis::cmd("SET")
                .arg(&self.key)
                .arg(&self.token)
                .arg("NX")
                .arg("PX")
                .arg(gap_ms)
                .query_async(&mut conn)
                .await?;
            if set.is_some() {
                return Ok(());
            }
            let ttl: i64 = redis::cmd("PTTL")
                .arg(&self.key)
                .query_async(&mut conn)
                .await?;
            let wait = u64::try_from(ttl)
                .ok()
                .filter(|ms| *ms > 0)
                .map_or(FALLBACK_WAIT, Duration::from_millis);
            tokio::time::sleep(wait).await;
        }
    }

    async fn wait_local(&self) {
        loop {
            let wait = {
                let mut next = self.local_next.lock().expect("spacer mutex");
                let now = Instant::now();
                match *next {
                    Some(at) if at > now => at - now,
                    _ => {
                        *next = Some(now + self.gap);
                        return;
                    }
                }
            };
            tokio::time::sleep(wait).await;
        }
    }
}
