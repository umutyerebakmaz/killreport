//! The dogma effect info worker: one message, one row of `dogma_effects`.

pub mod cli;

use esi::EsiClient;
use runner::{Context, Outcome, Processed, Worker};
use serde::Deserialize;
use sqlx::PgPool;

/// `GET /dogma/effects/{id}/`, the fields the table stores.
///
/// ESI's dogma routes send a boolean only when it is `true`, so an absent one
/// is `false`. The Node worker once read an absent `published` as `true`.
#[derive(Debug, Clone, Deserialize, PartialEq)]
pub struct EffectInfo {
    pub name: String,
    #[serde(default)]
    pub display_name: Option<String>,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub effect_category: Option<i32>,
    #[serde(default)]
    pub pre_expression: Option<i32>,
    #[serde(default)]
    pub post_expression: Option<i32>,
    #[serde(default)]
    pub icon_id: Option<i32>,
    #[serde(default)]
    pub published: bool,
    #[serde(default)]
    pub is_offensive: bool,
    #[serde(default)]
    pub is_assistance: bool,
    #[serde(default)]
    pub disallow_auto_repeat: bool,
}

/// ESI sends `""` for a text it does not have; the column is NULL then.
fn text(value: &Option<String>) -> Option<&str> {
    value.as_deref().filter(|v| !v.is_empty())
}

/// Insert or update one dogma effect; `true` if it was new. `updated_at` is set
/// here because the column has no database default, in UTC whatever the
/// session's time zone. `xmax = 0` holds only for a row this statement
/// inserted.
pub async fn upsert(pool: &PgPool, id: i32, info: &EffectInfo) -> sqlx::Result<bool> {
    sqlx::query_scalar(
        "INSERT INTO dogma_effects (
           id, name, display_name, description, effect_category, pre_expression, post_expression, icon_id, published, is_offensive, is_assistance, disallow_auto_repeat,
           created_at, updated_at
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
           now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
         )
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           display_name = EXCLUDED.display_name,
           description = EXCLUDED.description,
           effect_category = EXCLUDED.effect_category,
           pre_expression = EXCLUDED.pre_expression,
           post_expression = EXCLUDED.post_expression,
           icon_id = EXCLUDED.icon_id,
           published = EXCLUDED.published,
           is_offensive = EXCLUDED.is_offensive,
           is_assistance = EXCLUDED.is_assistance,
           disallow_auto_repeat = EXCLUDED.disallow_auto_repeat,
           updated_at = EXCLUDED.updated_at
         RETURNING (xmax = 0)",
    )
    .bind(id)
    .bind(&info.name)
    .bind(text(&info.display_name))
    .bind(text(&info.description))
    .bind(info.effect_category)
    .bind(info.pre_expression)
    .bind(info.post_expression)
    .bind(info.icon_id)
    .bind(info.published)
    .bind(info.is_offensive)
    .bind(info.is_assistance)
    .bind(info.disallow_auto_repeat)
    .fetch_one(pool)
    .await
}

pub struct EffectWorker {
    pub pool: PgPool,
    pub esi: EsiClient,
}

impl Worker for EffectWorker {
    const QUEUE_NAME: &'static str = "esi_dogma_effect_info_queue";
    const CONSUMER_TAG: &'static str = "worker-info-dogma-effects-rs";
    const STARTED: &'static str = "📦 dogma effect info worker started";
    const WAITING_FOR: &'static str = "dogma effects";
    const ENTITY: &'static str = "dogma effect";

    async fn handle(&self, id: i32, _ctx: &Context<'_>) -> anyhow::Result<Processed> {
        let info: EffectInfo = self.esi.get(&format!("/dogma/effects/{id}/")).await?;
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
