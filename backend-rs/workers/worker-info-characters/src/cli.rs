//! Character info worker: fetches character information from ESI and saves
//! it to the database. The Rust counterpart of
//! `backend/src/workers/worker-info-characters.ts`: same queue, same
//! messages, same rows. Its log lines follow the shared runner rather than
//! Node's (no `↻` for an update, no every-50 summary); see the spec,
//! `docs/superpowers/specs/2026-11-15-rust-character-info-worker-design.md`,
//! "Log satırları".
//!
//! Run from `backend/` so it reads the same `.env` as the Node worker:
//! `yarn worker:info:characters:rs`.

use entity_info::character;
use esi::EsiClient;
use runner::{Context, Outcome, Processed, Worker};
use sqlx::PgPool;

struct CharacterWorker {
    pool: PgPool,
    esi: EsiClient,
}

impl Worker for CharacterWorker {
    const QUEUE_NAME: &'static str = "esi_character_info_queue";
    const CONSUMER_TAG: &'static str = "worker-info-characters-rs";
    const STARTED: &'static str = "👤 character info worker started";
    const WAITING_FOR: &'static str = "characters";
    const ENTITY: &'static str = "character";

    async fn handle(&self, id: i32, _ctx: &Context<'_>) -> anyhow::Result<Processed> {
        // Always take the latest info from ESI, at the date that carries the
        // achievement fields (`entity_info::character::fetch_and_upsert`).
        let fetched = character::fetch_and_upsert(&self.pool, &self.esi, id).await?;
        Ok(Processed {
            outcome: if fetched.inserted {
                Outcome::Created
            } else {
                Outcome::Updated
            },
            detail: format!(" {}", fetched.name),
        })
    }
}

#[tokio::main]
pub async fn main() -> anyhow::Result<()> {
    runner::run(|r| CharacterWorker {
        pool: r.pool,
        esi: r.esi,
    })
    .await
}
