//! The asteroid belt worker: one message, one row of `asteroid_belts`. The parent IDs come
//! from the message, everything else from ESI.

pub mod cli;

use anyhow::bail;
use esi::EsiClient;
use runner::{Context, EntityQueueMessage, Processed, Row, Worker};
use serde::Deserialize;
use sqlx::PgPool;
use tracing::warn;
use universe_topology::{parse, AsteroidBeltMessage, Position, TopologyMessage};

/// `GET /universe/asteroid_belts/{id}/`, the fields the table stores.
#[derive(Debug, Clone, Deserialize, PartialEq)]
pub struct AsteroidBeltInfo {
    pub name: String,
    pub position: Option<Position>,
}

/// Insert the asteroid belt, or update it if a value differs.
pub async fn upsert(
    pool: &PgPool,
    message: &AsteroidBeltMessage,
    info: &AsteroidBeltInfo,
) -> sqlx::Result<Row> {
    sqlx::query_scalar(
        "INSERT INTO asteroid_belts AS t (
           asteroid_belt_id, solar_system_id, planet_id, orbit_index, name,
           position_x, position_y, position_z
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (asteroid_belt_id) DO UPDATE SET
           solar_system_id = EXCLUDED.solar_system_id,
           planet_id = EXCLUDED.planet_id,
           orbit_index = EXCLUDED.orbit_index,
           name = EXCLUDED.name,
           position_x = EXCLUDED.position_x,
           position_y = EXCLUDED.position_y,
           position_z = EXCLUDED.position_z
         WHERE (t.solar_system_id, t.planet_id, t.orbit_index, t.name,
             t.position_x, t.position_y, t.position_z)
           IS DISTINCT FROM (EXCLUDED.solar_system_id, EXCLUDED.planet_id,
             EXCLUDED.orbit_index, EXCLUDED.name, EXCLUDED.position_x,
             EXCLUDED.position_y, EXCLUDED.position_z)
         RETURNING (xmax = 0)",
    )
    .bind(message.belt_id)
    .bind(message.solar_system_id)
    .bind(message.planet_id)
    .bind(message.orbit_index)
    .bind(&info.name)
    .bind(info.position.map(|p| p.x))
    .bind(info.position.map(|p| p.y))
    .bind(info.position.map(|p| p.z))
    .fetch_optional(pool)
    .await
    .map(Row::from_upsert)
}

/// Write only what the message knows, for an ID ESI does not have. A new row
/// has no name; one that exists keeps what it has.
pub async fn upsert_from_message(
    pool: &PgPool,
    message: &AsteroidBeltMessage,
) -> sqlx::Result<Row> {
    sqlx::query_scalar(
        "INSERT INTO asteroid_belts AS t (
           asteroid_belt_id, solar_system_id, planet_id, orbit_index
         ) VALUES ($1, $2, $3, $4)
         ON CONFLICT (asteroid_belt_id) DO UPDATE SET
           solar_system_id = EXCLUDED.solar_system_id,
           planet_id = EXCLUDED.planet_id,
           orbit_index = EXCLUDED.orbit_index
         WHERE (t.solar_system_id, t.planet_id, t.orbit_index)
           IS DISTINCT FROM (EXCLUDED.solar_system_id, EXCLUDED.planet_id,
             EXCLUDED.orbit_index)
         RETURNING (xmax = 0)",
    )
    .bind(message.belt_id)
    .bind(message.solar_system_id)
    .bind(message.planet_id)
    .bind(message.orbit_index)
    .fetch_optional(pool)
    .await
    .map(Row::from_upsert)
}

pub struct AsteroidBeltWorker {
    pub pool: PgPool,
    pub esi: EsiClient,
}

impl Worker for AsteroidBeltWorker {
    const QUEUE_NAME: &'static str = AsteroidBeltMessage::QUEUE;
    const CONSUMER_TAG: &'static str = "worker-asteroid-belts-rs";
    const STARTED: &'static str = "🪨 asteroid belt worker started";
    const WAITING_FOR: &'static str = "asteroid belts";
    const ENTITY: &'static str = "asteroid belt";

    fn parse_message(body: &[u8]) -> Result<EntityQueueMessage, serde_json::Error> {
        parse::<AsteroidBeltMessage>(body)
    }

    /// The ID alone does not say where the asteroid belt is;
    /// [`Worker::handle_body`] is the way in.
    async fn handle(&self, id: i32, _ctx: &Context<'_>) -> anyhow::Result<Processed> {
        bail!("asteroid belt {id}: a topology message is needed")
    }

    async fn handle_body(
        &self,
        body: &[u8],
        _message: &EntityQueueMessage,
        _ctx: &Context<'_>,
    ) -> anyhow::Result<Processed> {
        let message: AsteroidBeltMessage = serde_json::from_slice(body)?;
        let id = message.id();
        let path = format!("/universe/asteroid_belts/{id}/");
        let (row, name) = match self.esi.get::<AsteroidBeltInfo>(&path).await {
            Ok(info) => (upsert(&self.pool, &message, &info).await?, info.name),
            Err(e) if e.status() == Some(404) => {
                warn!(
                    "  ⚠️  asteroid belt {id} not found (404), writing only what the message knows"
                );
                let row = upsert_from_message(&self.pool, &message).await?;
                (row, "(not found at ESI)".to_owned())
            }
            Err(e) => return Err(e.into()),
        };
        Ok(Processed {
            outcome: row.into(),
            detail: format!(" asteroid belt {id} - {name}"),
        })
    }
}
