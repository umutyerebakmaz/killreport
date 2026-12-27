//! The category info worker: one message, one row of `categories`.

pub mod cli;

use esi::EsiClient;
use runner::{Context, Outcome, Processed, Worker};
use serde::Deserialize;
use sqlx::PgPool;

/// `GET /universe/categories/{id}/`, the fields the table stores.
///
/// An absent `published` is `false`.
#[derive(Debug, Clone, Deserialize, PartialEq)]
pub struct CategoryInfo {
    pub name: String,
    #[serde(default)]
    pub published: bool,
}

/// Insert or update one category; `true` if it was new. `updated_at` is set
/// here because the column has no database default, in UTC whatever the
/// session's time zone. `xmax = 0` holds only for a row this statement
/// inserted.
pub async fn upsert(pool: &PgPool, id: i32, info: &CategoryInfo) -> sqlx::Result<bool> {
    sqlx::query_scalar(
        "INSERT INTO categories (
           id, name, published,
           created_at, updated_at
         ) VALUES (
           $1, $2, $3,
           now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
         )
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           published = EXCLUDED.published,
           updated_at = EXCLUDED.updated_at
         RETURNING (xmax = 0)",
    )
    .bind(id)
    .bind(&info.name)
    .bind(info.published)
    .fetch_one(pool)
    .await
}

pub struct CategoryWorker {
    pub pool: PgPool,
    pub esi: EsiClient,
}

impl Worker for CategoryWorker {
    const QUEUE_NAME: &'static str = "esi_category_info_queue";
    const CONSUMER_TAG: &'static str = "worker-info-categories-rs";
    const STARTED: &'static str = "📦 category info worker started";
    const WAITING_FOR: &'static str = "categories";
    const ENTITY: &'static str = "category";

    async fn handle(&self, id: i32, _ctx: &Context<'_>) -> anyhow::Result<Processed> {
        let info: CategoryInfo = self.esi.get(&format!("/universe/categories/{id}/")).await?;
        let inserted = upsert(&self.pool, id, &info).await?;
        Ok(Processed {
            outcome: if inserted {
                Outcome::Created
            } else {
                Outcome::Updated
            },
            detail: format!(" {} ID:{id}", info.name),
        })
    }
}
