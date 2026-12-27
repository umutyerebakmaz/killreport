//! The stargate worker: one message, one row of `stargates`. The parent ID comes
//! from the message, everything else from ESI.

pub mod cli;

use anyhow::bail;
use esi::EsiClient;
use runner::{Context, EntityQueueMessage, Processed, Row, Worker};
use serde::Deserialize;
use sqlx::PgPool;
use tracing::warn;
use universe_topology::{parse, Position, StargateMessage, TopologyMessage};

/// `GET /universe/stargates/{id}/`, the fields the table stores.
#[derive(Debug, Clone, Deserialize, PartialEq)]
pub struct StargateInfo {
    pub name: String,
    pub destination: Option<Destination>,
    pub type_id: Option<i32>,
    pub position: Option<Position>,
}

/// Where a stargate leads.
#[derive(Debug, Clone, Copy, Deserialize, PartialEq)]
pub struct Destination {
    pub system_id: i32,
    pub stargate_id: i32,
}

/// Insert the stargate, or update it if a value differs.
///
/// `destination_system_id` has a foreign key: run before the solar system
/// queue is drained, a gate can fail here and is retried until its
/// destination system exists. `destination_stargate_id` has none.
pub async fn upsert(
    pool: &PgPool,
    message: &StargateMessage,
    info: &StargateInfo,
) -> sqlx::Result<Row> {
    sqlx::query_scalar(
        "INSERT INTO stargates AS t (
           stargate_id, solar_system_id, name, destination_system_id,
           destination_stargate_id, type_id, position_x, position_y,
           position_z
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (stargate_id) DO UPDATE SET
           solar_system_id = EXCLUDED.solar_system_id,
           name = EXCLUDED.name,
           destination_system_id = EXCLUDED.destination_system_id,
           destination_stargate_id = EXCLUDED.destination_stargate_id,
           type_id = EXCLUDED.type_id,
           position_x = EXCLUDED.position_x,
           position_y = EXCLUDED.position_y,
           position_z = EXCLUDED.position_z
         WHERE (t.solar_system_id, t.name, t.destination_system_id,
             t.destination_stargate_id, t.type_id, t.position_x,
             t.position_y, t.position_z)
           IS DISTINCT FROM (EXCLUDED.solar_system_id, EXCLUDED.name,
             EXCLUDED.destination_system_id,
             EXCLUDED.destination_stargate_id, EXCLUDED.type_id,
             EXCLUDED.position_x, EXCLUDED.position_y, EXCLUDED.position_z)
         RETURNING (xmax = 0)",
    )
    .bind(message.stargate_id)
    .bind(message.solar_system_id)
    .bind(&info.name)
    .bind(info.destination.map(|d| d.system_id))
    .bind(info.destination.map(|d| d.stargate_id))
    .bind(info.type_id)
    .bind(info.position.map(|p| p.x))
    .bind(info.position.map(|p| p.y))
    .bind(info.position.map(|p| p.z))
    .fetch_optional(pool)
    .await
    .map(Row::from_upsert)
}

/// Write only what the message knows, for an ID ESI does not have. A new row
/// has no name; one that exists keeps what it has.
pub async fn upsert_from_message(pool: &PgPool, message: &StargateMessage) -> sqlx::Result<Row> {
    sqlx::query_scalar(
        "INSERT INTO stargates AS t (
           stargate_id, solar_system_id
         ) VALUES ($1, $2)
         ON CONFLICT (stargate_id) DO UPDATE SET
           solar_system_id = EXCLUDED.solar_system_id
         WHERE (t.solar_system_id)
           IS DISTINCT FROM (EXCLUDED.solar_system_id)
         RETURNING (xmax = 0)",
    )
    .bind(message.stargate_id)
    .bind(message.solar_system_id)
    .fetch_optional(pool)
    .await
    .map(Row::from_upsert)
}

pub struct StargateWorker {
    pub pool: PgPool,
    pub esi: EsiClient,
}

impl Worker for StargateWorker {
    const QUEUE_NAME: &'static str = StargateMessage::QUEUE;
    const CONSUMER_TAG: &'static str = "worker-stargates-rs";
    const STARTED: &'static str = "🚪 stargate worker started";
    const WAITING_FOR: &'static str = "stargates";
    const ENTITY: &'static str = "stargate";

    fn parse_message(body: &[u8]) -> Result<EntityQueueMessage, serde_json::Error> {
        parse::<StargateMessage>(body)
    }

    /// The ID alone does not say where the stargate is;
    /// [`Worker::handle_body`] is the way in.
    async fn handle(&self, id: i32, _ctx: &Context<'_>) -> anyhow::Result<Processed> {
        bail!("stargate {id}: a topology message is needed")
    }

    async fn handle_body(
        &self,
        body: &[u8],
        _message: &EntityQueueMessage,
        _ctx: &Context<'_>,
    ) -> anyhow::Result<Processed> {
        let message: StargateMessage = serde_json::from_slice(body)?;
        let id = message.id();
        let path = format!("/universe/stargates/{id}/");
        let (row, name) = match self.esi.get::<StargateInfo>(&path).await {
            Ok(info) => (upsert(&self.pool, &message, &info).await?, info.name),
            Err(e) if e.status() == Some(404) => {
                warn!("  ⚠️  stargate {id} not found (404), writing only what the message knows");
                let row = upsert_from_message(&self.pool, &message).await?;
                (row, "(not found at ESI)".to_owned())
            }
            Err(e) => return Err(e.into()),
        };
        Ok(Processed {
            outcome: row.into(),
            detail: format!(" stargate {id} - {name}"),
        })
    }
}
