//! Which killmail went to which webhook URL already. Shared with the Node
//! worker through the same Redis key, so the two can run side by side
//! without either posting a card the other sent.

use redis::aio::{ConnectionManager, ConnectionManagerConfig};
use sha2::{Digest, Sha256};
use std::future::Future;
use std::time::Duration;
use tokio::sync::OnceCell;

/// How long a sent mark lives: a killmail older than an hour is never sent
/// anyway, so a day is plenty.
pub const SENT_TTL_SECONDS: u64 = 86_400;

/// `discord:sent:{killmailId}:{first 16 hex chars of sha256(url)}`, the key
/// `discord-delivery.ts` uses. The hash keeps the token out of Redis.
pub fn sent_key(killmail_id: i32, url: &str) -> String {
    let digest = Sha256::digest(url.as_bytes());
    let hex: String = digest[..8].iter().map(|b| format!("{b:02x}")).collect();
    format!("discord:sent:{killmail_id}:{hex}")
}

pub trait SentStore: Send + Sync {
    fn is_sent(&self, key: &str) -> impl Future<Output = anyhow::Result<bool>> + Send;
    /// `SET key 1 EX 86400 NX`.
    fn mark_sent(&self, key: &str) -> impl Future<Output = anyhow::Result<()>> + Send;
}

/// The Redis store. It connects on first use, so the worker starts while
/// Redis is down and the first delivery fails down the retry path instead.
pub struct RedisSent {
    url: String,
    connection: OnceCell<ConnectionManager>,
}

/// Bounds every connect and reply, so a hung Redis fails the message
/// instead of holding it.
const TIMEOUT: Duration = Duration::from_secs(2);

impl RedisSent {
    pub fn new(url: impl Into<String>) -> Self {
        Self {
            url: url.into(),
            connection: OnceCell::new(),
        }
    }

    async fn connection(&self) -> anyhow::Result<ConnectionManager> {
        let connection = self
            .connection
            .get_or_try_init(|| async {
                ConnectionManager::new_with_config(
                    redis::Client::open(self.url.as_str())?,
                    ConnectionManagerConfig::new()
                        .set_connection_timeout(Some(TIMEOUT))
                        .set_response_timeout(Some(TIMEOUT))
                        .set_number_of_retries(1),
                )
                .await
            })
            .await?;
        Ok(connection.clone())
    }
}

impl SentStore for RedisSent {
    async fn is_sent(&self, key: &str) -> anyhow::Result<bool> {
        let mut connection = self.connection().await?;
        let value: Option<String> = redis::cmd("GET")
            .arg(key)
            .query_async(&mut connection)
            .await?;
        Ok(value.is_some())
    }

    async fn mark_sent(&self, key: &str) -> anyhow::Result<()> {
        let mut connection = self.connection().await?;
        let _: Option<String> = redis::cmd("SET")
            .arg(key)
            .arg("1")
            .arg("EX")
            .arg(SENT_TTL_SECONDS)
            .arg("NX")
            .query_async(&mut connection)
            .await?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sent_key_matches_node() {
        // webhookUrlHash('https://discord.com/api/webhooks/1/SECRETTOKENA')
        assert_eq!(
            sent_key(123, "https://discord.com/api/webhooks/1/SECRETTOKENA"),
            "discord:sent:123:9a68a2307d3637d6"
        );
    }
}
