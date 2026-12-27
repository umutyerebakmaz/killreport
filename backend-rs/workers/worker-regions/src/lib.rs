//! The region worker: one message, one row of `regions`.

pub mod cli;

use esi::EsiClient;
use runner::{Context, EntityQueueMessage, Processed, Row, Worker};
use serde::Deserialize;
use sqlx::PgPool;

/// `GET /universe/regions/{id}/`, the fields the table stores.
#[derive(Debug, Clone, Deserialize, PartialEq)]
pub struct RegionInfo {
    pub name: String,
    pub description: Option<String>,
}

/// Insert the region, or update it if a value differs. An empty description
/// is stored as NULL.
pub async fn upsert(pool: &PgPool, id: i32, info: &RegionInfo) -> sqlx::Result<Row> {
    sqlx::query_scalar(
        "INSERT INTO regions AS t (region_id, name, description)
         VALUES ($1, $2, NULLIF($3, ''))
         ON CONFLICT (region_id) DO UPDATE SET
           name = EXCLUDED.name,
           description = EXCLUDED.description
         WHERE (t.name, t.description)
           IS DISTINCT FROM (EXCLUDED.name, EXCLUDED.description)
         RETURNING (xmax = 0)",
    )
    .bind(id)
    .bind(&info.name)
    .bind(&info.description)
    .fetch_optional(pool)
    .await
    .map(Row::from_upsert)
}

pub struct RegionWorker {
    pub pool: PgPool,
    pub esi: EsiClient,
}

impl Worker for RegionWorker {
    const QUEUE_NAME: &'static str = "esi_regions_queue";
    const CONSUMER_TAG: &'static str = "worker-regions-rs";
    const STARTED: &'static str = "🌌 region worker started";
    const WAITING_FOR: &'static str = "regions";
    const ENTITY: &'static str = "region";

    fn parse_message(body: &[u8]) -> Result<EntityQueueMessage, serde_json::Error> {
        EntityQueueMessage::parse_plain_id(body)
    }

    async fn handle(&self, id: i32, _ctx: &Context<'_>) -> anyhow::Result<Processed> {
        let info: RegionInfo = self.esi.get(&format!("/universe/regions/{id}/")).await?;
        let row = upsert(&self.pool, id, &info).await?;
        Ok(Processed {
            outcome: row.into(),
            detail: format!(" region {id} - {}", info.name),
        })
    }
}
