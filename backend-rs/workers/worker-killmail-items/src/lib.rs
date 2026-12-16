//! The killmail items worker's parts, split from the binary so the tests can
//! reach them. See the spec,
//! `docs/superpowers/specs/2026-12-01-killmail-container-items-design.md`.

pub mod cli;

use chrono::Utc;
use esi::EsiClient;
use killmail_writer::{replace_items, KillmailDetail, Replaced};
use runner::{Context, Outcome, Processed, Worker};
use sqlx::PgPool;

pub struct ItemsWorker {
    pub pool: PgPool,
    pub esi: EsiClient,
}

impl Worker for ItemsWorker {
    const QUEUE_NAME: &'static str = queue_killmail_items::QUEUE_NAME;
    const CONSUMER_TAG: &'static str = "worker-killmail-items-rs";
    const STARTED: &'static str = "📦 killmail items worker started";
    const WAITING_FOR: &'static str = "killmails";
    const ENTITY: &'static str = "killmail";

    /// Fetch the stored killmail again by its hash and rewrite its items
    /// and values. An ESI error, a 404 among them, goes down the shared
    /// failure path like the detail worker's, and nothing is written.
    async fn handle(&self, id: i32, _ctx: &Context<'_>) -> anyhow::Result<Processed> {
        let hash: Option<String> =
            sqlx::query_scalar("SELECT killmail_hash FROM killmails WHERE killmail_id = $1")
                .bind(id)
                .fetch_optional(&self.pool)
                .await?;
        let Some(hash) = hash else {
            return Ok(not_stored(id));
        };

        let detail: KillmailDetail = self.esi.get(&format!("/killmails/{id}/{hash}/")).await?;
        Ok(
            match replace_items(&self.pool, &detail, Utc::now().naive_utc()).await? {
                Replaced::Written { items } => Processed {
                    outcome: Outcome::Saved { queued: 0 },
                    detail: format!(" killmail {id}: {items} items"),
                },
                Replaced::NoKillmail => not_stored(id),
            },
        )
    }
}

fn not_stored(id: i32) -> Processed {
    Processed {
        outcome: Outcome::Unchanged,
        detail: format!(" killmail {id} (not stored)"),
    }
}
