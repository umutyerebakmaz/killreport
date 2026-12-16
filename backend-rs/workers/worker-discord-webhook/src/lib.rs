//! The Discord webhook worker's parts, split from the binary so the tests can
//! reach them: which webhooks get a killmail (`plan`), the card (`embed`),
//! the Discord HTTP call (`client`) and the delivery flow (`deliver`).

pub mod cli;
pub mod client;
pub mod deliver;
pub mod embed;
pub mod plan;
pub mod sent;

use chrono::Utc;
use client::DiscordClient;
use deliver::{deliver_killmail, Delivered};
use runner::{Context, Outcome, Processed, Worker};
use sent::SentStore;
use sqlx::PgPool;

pub const DISCORD_WEBHOOK_QUEUE: &str = "discord_webhook_queue";

pub struct DiscordWorker<S> {
    pub pool: PgPool,
    pub sent: S,
    pub client: DiscordClient,
    pub frontend_url: String,
}

impl<S: SentStore + 'static> Worker for DiscordWorker<S> {
    const QUEUE_NAME: &'static str = DISCORD_WEBHOOK_QUEUE;
    const CONSUMER_TAG: &'static str = "worker-discord-webhook-rs";
    const STARTED: &'static str = "🔔 discord webhook worker started";
    const WAITING_FOR: &'static str = "killmails";
    const ENTITY: &'static str = "killmail";

    async fn handle(&self, id: i32, _ctx: &Context<'_>) -> anyhow::Result<Processed> {
        let delivered = deliver_killmail(
            &self.pool,
            &self.sent,
            &self.client,
            &self.frontend_url,
            id,
            Utc::now().naive_utc(),
        )
        .await?;
        let (outcome, detail) = match delivered {
            Delivered::NotFound => (Outcome::Unchanged, format!(" {id} (not found)")),
            Delivered::TooOld => (Outcome::Unchanged, format!(" {id} (older than an hour)")),
            Delivered::NoVictim => (Outcome::Unchanged, format!(" {id} (no victim)")),
            Delivered::NoMatch => (Outcome::Unchanged, format!(" {id} (no webhook)")),
            Delivered::Done {
                sent,
                skipped,
                disabled,
                dropped,
            } => (
                if sent > 0 {
                    Outcome::Updated
                } else {
                    Outcome::Unchanged
                },
                format!(
                    " {id}: sent {sent}, already sent {skipped}, disabled {disabled}, dropped {dropped}"
                ),
            ),
        };
        Ok(Processed { outcome, detail })
    }
}
