//! The constellation worker: one message, one row of `constellations`.

pub mod cli;

use esi::EsiClient;
use runner::{Context, EntityQueueMessage, Processed, Row, Worker};
use serde::Deserialize;
use sqlx::PgPool;
use universe_topology::Position;

/// `GET /universe/constellations/{id}/`, the fields the table stores.
#[derive(Debug, Clone, Deserialize, PartialEq)]
pub struct ConstellationInfo {
    pub name: String,
    pub region_id: Option<i32>,
    pub position: Option<Position>,
}

/// Insert the constellation, or update it if a value differs.
pub async fn upsert(pool: &PgPool, id: i32, info: &ConstellationInfo) -> sqlx::Result<Row> {
    sqlx::query_scalar(
        "INSERT INTO constellations AS t (
           constellation_id, name, region_id, position_x, position_y, position_z
         ) VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (constellation_id) DO UPDATE SET
           name = EXCLUDED.name,
           region_id = EXCLUDED.region_id,
           position_x = EXCLUDED.position_x,
           position_y = EXCLUDED.position_y,
           position_z = EXCLUDED.position_z
         WHERE (t.name, t.region_id, t.position_x, t.position_y, t.position_z)
           IS DISTINCT FROM (EXCLUDED.name, EXCLUDED.region_id,
             EXCLUDED.position_x, EXCLUDED.position_y, EXCLUDED.position_z)
         RETURNING (xmax = 0)",
    )
    .bind(id)
    .bind(&info.name)
    .bind(info.region_id)
    .bind(info.position.map(|p| p.x))
    .bind(info.position.map(|p| p.y))
    .bind(info.position.map(|p| p.z))
    .fetch_optional(pool)
    .await
    .map(Row::from_upsert)
}

pub struct ConstellationWorker {
    pub pool: PgPool,
    pub esi: EsiClient,
}

impl Worker for ConstellationWorker {
    const QUEUE_NAME: &'static str = "esi_constellations_queue";
    const CONSUMER_TAG: &'static str = "worker-constellations-rs";
    const STARTED: &'static str = "✨ constellation worker started";
    const WAITING_FOR: &'static str = "constellations";
    const ENTITY: &'static str = "constellation";

    fn parse_message(body: &[u8]) -> Result<EntityQueueMessage, serde_json::Error> {
        EntityQueueMessage::parse_plain_id(body)
    }

    async fn handle(&self, id: i32, _ctx: &Context<'_>) -> anyhow::Result<Processed> {
        let info: ConstellationInfo = self
            .esi
            .get(&format!("/universe/constellations/{id}/"))
            .await?;
        let row = upsert(&self.pool, id, &info).await?;
        Ok(Processed {
            outcome: row.into(),
            detail: format!(" constellation {id} - {}", info.name),
        })
    }
}
