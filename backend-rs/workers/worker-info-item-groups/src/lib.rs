//! The item group info worker: one message, one row of `item_groups`.

pub mod cli;

use esi::EsiClient;
use runner::{Context, Outcome, Processed, Worker};
use serde::Deserialize;
use sqlx::PgPool;

/// `GET /universe/groups/{id}/`, the fields the table stores.
///
/// An absent `published` is `false`.
#[derive(Debug, Clone, Deserialize, PartialEq)]
pub struct ItemGroupInfo {
    pub name: String,
    pub category_id: i32,
    #[serde(default)]
    pub published: bool,
}

/// Insert or update one item group; `true` if it was new. `updated_at` is set
/// here because the column has no database default, in UTC whatever the
/// session's time zone. `xmax = 0` holds only for a row this statement
/// inserted.
pub async fn upsert(pool: &PgPool, id: i32, info: &ItemGroupInfo) -> sqlx::Result<bool> {
    sqlx::query_scalar(
        "INSERT INTO item_groups (
           id, name, category_id, published,
           created_at, updated_at
         ) VALUES (
           $1, $2, $3, $4,
           now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
         )
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           category_id = EXCLUDED.category_id,
           published = EXCLUDED.published,
           updated_at = EXCLUDED.updated_at
         RETURNING (xmax = 0)",
    )
    .bind(id)
    .bind(&info.name)
    .bind(info.category_id)
    .bind(info.published)
    .fetch_one(pool)
    .await
}

pub struct ItemGroupWorker {
    pub pool: PgPool,
    pub esi: EsiClient,
}

impl Worker for ItemGroupWorker {
    const QUEUE_NAME: &'static str = "esi_item_group_info_queue";
    const CONSUMER_TAG: &'static str = "worker-info-item-groups-rs";
    const STARTED: &'static str = "📦 item group info worker started";
    const WAITING_FOR: &'static str = "item groups";
    const ENTITY: &'static str = "item group";

    async fn handle(&self, id: i32, _ctx: &Context<'_>) -> anyhow::Result<Processed> {
        let info: ItemGroupInfo = self.esi.get(&format!("/universe/groups/{id}/")).await?;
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
