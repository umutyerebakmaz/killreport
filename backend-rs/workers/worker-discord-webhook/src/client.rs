//! Minimal Discord webhook HTTP client, the Rust counterpart of `postWebhook`
//! in `backend/src/services/discord-webhook/discord-client.ts`. Not an ESI
//! call, so it has its own `reqwest::Client` and no limiter. It never fails,
//! and never puts the webhook URL (which carries the token) in a return
//! value, an error or a log line: a `reqwest::Error` names the URL, so none
//! is ever formatted.

use crate::embed::cap;
use serde_json::Value;
use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::Duration;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PostOutcome {
    Ok,
    /// The webhook is gone: 401, 403, 404.
    Disable,
    /// Discord refused this payload: any other 4xx. Never retried.
    Drop,
    /// Worth retrying: 5xx, network failure, or 429 past the budget.
    Transient,
}

#[derive(Clone, Debug)]
pub struct PostResult {
    pub outcome: PostOutcome,
    pub status: Option<u16>,
    /// The first 500 characters of the body, for `Drop`.
    pub body: Option<String>,
}

pub const RATE_LIMIT_BUDGET: Duration = Duration::from_secs(60);
pub const DISCORD_TIMEOUT: Duration = Duration::from_secs(10);

/// The form Discord asks HTTP clients to send; reqwest sends none by default.
const USER_AGENT: &str = concat!(
    "DiscordBot (https://github.com/umutyerebakmaz/killreport, ",
    env!("CARGO_PKG_VERSION"),
    ")"
);

pub struct DiscordClient {
    http: reqwest::Client,
    budget: Duration,
    locks: Mutex<HashMap<String, Arc<tokio::sync::Mutex<()>>>>,
}

impl DiscordClient {
    pub fn new() -> anyhow::Result<Self> {
        Self::with_budget(RATE_LIMIT_BUDGET)
    }

    /// A client whose 429 waits stop after `budget` in total.
    pub fn with_budget(budget: Duration) -> anyhow::Result<Self> {
        let http = reqwest::Client::builder()
            .timeout(DISCORD_TIMEOUT)
            .user_agent(USER_AGENT)
            .build()
            .map_err(|_| anyhow::anyhow!("could not build the Discord HTTP client"))?;
        Ok(Self {
            http,
            budget,
            locks: Mutex::new(HashMap::new()),
        })
    }

    /// The lock that serializes posts to one webhook URL. Keyed by the URL in
    /// memory only. The map keeps one entry per webhook posted to since the
    /// worker started; there are as many as `discord_webhooks` has rows.
    fn lock_for(&self, url: &str) -> Arc<tokio::sync::Mutex<()>> {
        let mut locks = self.locks.lock().unwrap_or_else(|e| e.into_inner());
        locks.entry(url.to_string()).or_default().clone()
    }

    /// POST the payload to `{url}?wait=false`. A 429 is waited out and
    /// retried while the waits stay within the budget.
    pub async fn post(&self, url: &str, payload: &Value) -> PostResult {
        // One post at a time per webhook, 429 waits included: Discord has no
        // shared limiter, and concurrent messages hitting one webhook would
        // otherwise multiply its 429s.
        let lock = self.lock_for(url);
        let _turn = lock.lock().await;
        let mut waited = Duration::ZERO;
        loop {
            let response = match self
                .http
                .post(format!("{url}?wait=false"))
                .json(payload)
                .send()
                .await
            {
                Ok(response) => response,
                Err(_) => return result(PostOutcome::Transient, None, None),
            };
            let status = response.status().as_u16();
            match status {
                200 | 204 => return result(PostOutcome::Ok, Some(status), None),
                401 | 403 | 404 => return result(PostOutcome::Disable, Some(status), None),
                429 => {
                    let delay =
                        retry_after(response.text().await.ok().as_deref()).max(MIN_RETRY_AFTER);
                    if waited + delay > self.budget {
                        return result(PostOutcome::Transient, Some(status), None);
                    }
                    waited += delay;
                    tokio::time::sleep(delay).await;
                }
                400..=499 => {
                    let body = response.text().await.unwrap_or_default();
                    return result(
                        PostOutcome::Drop,
                        Some(status),
                        Some(cap(&body, BODY_LIMIT)),
                    );
                }
                _ => return result(PostOutcome::Transient, Some(status), None),
            }
        }
    }
}

const BODY_LIMIT: usize = 500;
const DEFAULT_RETRY_AFTER: Duration = Duration::from_millis(1_000);
const MIN_RETRY_AFTER: Duration = Duration::from_millis(250);

fn result(outcome: PostOutcome, status: Option<u16>, body: Option<String>) -> PostResult {
    PostResult {
        outcome,
        status,
        body,
    }
}

/// Discord's `retry_after`, in seconds, from a 429 body; one second when
/// the body does not carry a usable one.
fn retry_after(body: Option<&str>) -> Duration {
    body.and_then(|b| serde_json::from_str::<Value>(b).ok())
        .and_then(|v| v.get("retry_after").and_then(Value::as_f64))
        .filter(|s| s.is_finite() && *s >= 0.0)
        .map_or(DEFAULT_RETRY_AFTER, |s| {
            Duration::from_millis((s * 1000.0).ceil() as u64)
        })
}
