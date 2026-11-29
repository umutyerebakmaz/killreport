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
        self.wait_until(None).await;
    }

    /// As `wait`, but gives up rather than wait past `deadline`: `false`
    /// means no slot was taken and no request may go. A slot that is free
    /// at once is taken even when the deadline has already passed.
    pub async fn wait_until(&self, deadline: Option<Instant>) -> bool {
        if let Some(redis) = &self.redis {
            match self.wait_redis(redis.clone(), deadline).await {
                Ok(took) => return took,
                Err(err) => warn!("zKillboard spacer: Redis failed, spacing locally: {err}"),
            }
        }
        self.wait_local(deadline).await
    }

    async fn wait_redis(
        &self,
        mut conn: ConnectionManager,
        deadline: Option<Instant>,
    ) -> redis::RedisResult<bool> {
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
                return Ok(true);
            }
            let ttl: i64 = redis::cmd("PTTL")
                .arg(&self.key)
                .query_async(&mut conn)
                .await?;
            let wait = u64::try_from(ttl)
                .ok()
                .filter(|ms| *ms > 0)
                .map_or(FALLBACK_WAIT, Duration::from_millis);
            if ends_after(deadline, wait) {
                return Ok(false);
            }
            tokio::time::sleep(wait).await;
        }
    }

    async fn wait_local(&self, deadline: Option<Instant>) -> bool {
        loop {
            let wait = {
                let mut next = self.local_next.lock().expect("spacer mutex");
                let now = Instant::now();
                match *next {
                    Some(at) if at > now => at - now,
                    _ => {
                        *next = Some(now + self.gap);
                        return true;
                    }
                }
            };
            if ends_after(deadline, wait) {
                return false;
            }
            tokio::time::sleep(wait).await;
        }
    }
}

/// Whether a wait of `wait` from now would end after `deadline`.
fn ends_after(deadline: Option<Instant>, wait: Duration) -> bool {
    deadline.is_some_and(|d| Instant::now() + wait > d)
}
