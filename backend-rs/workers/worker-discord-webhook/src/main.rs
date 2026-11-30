//! Discord webhook worker: posts each freshly saved killmail to the Discord
//! webhooks that track one of its parties. The Rust counterpart of
//! `backend/src/workers/worker-discord-webhook.ts`: same queue, same
//! messages, same card, and the same `discord:sent:*` Redis keys, so the two
//! can run side by side. See the spec,
//! `docs/superpowers/specs/2026-11-29-rust-discord-webhook-design.md`.
//!
//! Run from `backend/` so it reads the same `.env` as the Node worker:
//! `yarn worker:discord-webhook:rs`.

use worker_discord_webhook::client::DiscordClient;
use worker_discord_webhook::sent::RedisSent;
use worker_discord_webhook::DiscordWorker;

/// `FRONTEND_URL`'s default in `backend/src/config/config.ts`.
const DEFAULT_FRONTEND_URL: &str = "http://localhost:3000";

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    // `runner::run` loads `.env` too, but these are read before its
    // synchronous constructor.
    let _ = dotenvy::dotenv();
    let redis_url =
        std::env::var("REDIS_URL").unwrap_or_else(|_| esi::DEFAULT_REDIS_URL.to_string());
    let frontend_url =
        std::env::var("FRONTEND_URL").unwrap_or_else(|_| DEFAULT_FRONTEND_URL.to_string());
    let client = DiscordClient::new()?;
    runner::run(|r| DiscordWorker {
        pool: r.pool,
        sent: RedisSent::new(redis_url),
        client,
        frontend_url,
    })
    .await
}
