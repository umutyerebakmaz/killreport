//! The dogma attribute info worker: one message, one row of `dogma_attributes`.

pub mod cli;

use esi::EsiClient;
use runner::{Context, Outcome, Processed, Worker};
use serde::Deserialize;
use sqlx::PgPool;

/// `GET /dogma/attributes/{id}/`, the fields the table stores.
///
/// ESI's dogma routes send a boolean only when it is `true`, so an absent one
/// is `false`. The Node worker once read an absent `published` as `true`.
#[derive(Debug, Clone, Deserialize, PartialEq)]
pub struct AttributeInfo {
    pub name: String,
    #[serde(default)]
    pub display_name: Option<String>,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub unit_id: Option<i32>,
    #[serde(default)]
    pub icon_id: Option<i32>,
    #[serde(default)]
    pub default_value: Option<f64>,
    #[serde(default)]
    pub published: bool,
    #[serde(default)]
    pub stackable: bool,
    #[serde(default)]
    pub high_is_good: bool,
}

/// ESI sends `""` for a text it does not have; the column is NULL then.
fn text(value: &Option<String>) -> Option<&str> {
    value.as_deref().filter(|v| !v.is_empty())
}

/// Insert or update one dogma attribute; `true` if it was new. `updated_at` is set
/// here because the column has no database default, in UTC whatever the
/// session's time zone. `xmax = 0` holds only for a row this statement
/// inserted.
pub async fn upsert(pool: &PgPool, id: i32, info: &AttributeInfo) -> sqlx::Result<bool> {
    sqlx::query_scalar(
        "INSERT INTO dogma_attributes (
           id, name, display_name, description, unit_id, icon_id, default_value, published, stackable, high_is_good,
           created_at, updated_at
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
           now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
         )
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           display_name = EXCLUDED.display_name,
           description = EXCLUDED.description,
           unit_id = EXCLUDED.unit_id,
           icon_id = EXCLUDED.icon_id,
           default_value = EXCLUDED.default_value,
           published = EXCLUDED.published,
           stackable = EXCLUDED.stackable,
           high_is_good = EXCLUDED.high_is_good,
           updated_at = EXCLUDED.updated_at
         RETURNING (xmax = 0)",
    )
    .bind(id)
    .bind(&info.name)
    .bind(text(&info.display_name))
    .bind(text(&info.description))
    .bind(info.unit_id)
    .bind(info.icon_id)
    .bind(info.default_value)
    .bind(info.published)
    .bind(info.stackable)
    .bind(info.high_is_good)
    .fetch_one(pool)
    .await
}

pub struct AttributeWorker {
    pub pool: PgPool,
    pub esi: EsiClient,
}

impl Worker for AttributeWorker {
    const QUEUE_NAME: &'static str = "esi_dogma_attribute_info_queue";
    const CONSUMER_TAG: &'static str = "worker-info-dogma-attributes-rs";
    const STARTED: &'static str = "📦 dogma attribute info worker started";
    const WAITING_FOR: &'static str = "dogma attributes";
    const ENTITY: &'static str = "dogma attribute";

    async fn handle(&self, id: i32, _ctx: &Context<'_>) -> anyhow::Result<Processed> {
        let info: AttributeInfo = self.esi.get(&format!("/dogma/attributes/{id}/")).await?;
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
