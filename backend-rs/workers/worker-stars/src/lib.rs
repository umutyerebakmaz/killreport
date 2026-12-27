//! The star worker: one message, one row of `stars`. The parent ID comes
//! from the message, everything else from ESI.

pub mod cli;

use anyhow::bail;
use esi::EsiClient;
use runner::{Context, EntityQueueMessage, Processed, Row, Worker};
use serde::Deserialize;
use sqlx::PgPool;
use tracing::warn;
use universe_topology::{parse, StarMessage, TopologyMessage};

/// `GET /universe/stars/{id}/`, the fields the table stores.
#[derive(Debug, Clone, Deserialize, PartialEq)]
pub struct StarInfo {
    pub name: String,
    pub type_id: Option<i32>,
    pub spectral_class: Option<String>,
    pub temperature: Option<i32>,
    pub radius: Option<f64>,
    /// In years; past what an `i32` holds.
    pub age: Option<f64>,
    pub luminosity: Option<f64>,
}

/// Insert the star, or update it if a value differs.
pub async fn upsert(pool: &PgPool, message: &StarMessage, info: &StarInfo) -> sqlx::Result<Row> {
    sqlx::query_scalar(
        "INSERT INTO stars AS t (
           star_id, solar_system_id, name, type_id, spectral_class,
           temperature, radius, age, luminosity
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (star_id) DO UPDATE SET
           solar_system_id = EXCLUDED.solar_system_id,
           name = EXCLUDED.name,
           type_id = EXCLUDED.type_id,
           spectral_class = EXCLUDED.spectral_class,
           temperature = EXCLUDED.temperature,
           radius = EXCLUDED.radius,
           age = EXCLUDED.age,
           luminosity = EXCLUDED.luminosity
         WHERE (t.solar_system_id, t.name, t.type_id, t.spectral_class,
             t.temperature, t.radius, t.age, t.luminosity)
           IS DISTINCT FROM (EXCLUDED.solar_system_id, EXCLUDED.name, EXCLUDED.type_id,
             EXCLUDED.spectral_class, EXCLUDED.temperature, EXCLUDED.radius,
             EXCLUDED.age, EXCLUDED.luminosity)
         RETURNING (xmax = 0)",
    )
    .bind(message.star_id)
    .bind(message.solar_system_id)
    .bind(&info.name)
    .bind(info.type_id)
    .bind(&info.spectral_class)
    .bind(info.temperature)
    .bind(info.radius)
    .bind(info.age)
    .bind(info.luminosity)
    .fetch_optional(pool)
    .await
    .map(Row::from_upsert)
}

/// Write only what the message knows, for an ID ESI does not have. A new row
/// has no name; one that exists keeps what it has.
pub async fn upsert_from_message(pool: &PgPool, message: &StarMessage) -> sqlx::Result<Row> {
    sqlx::query_scalar(
        "INSERT INTO stars AS t (
           star_id, solar_system_id
         ) VALUES ($1, $2)
         ON CONFLICT (star_id) DO UPDATE SET
           solar_system_id = EXCLUDED.solar_system_id
         WHERE (t.solar_system_id)
           IS DISTINCT FROM (EXCLUDED.solar_system_id)
         RETURNING (xmax = 0)",
    )
    .bind(message.star_id)
    .bind(message.solar_system_id)
    .fetch_optional(pool)
    .await
    .map(Row::from_upsert)
}

pub struct StarWorker {
    pub pool: PgPool,
    pub esi: EsiClient,
}

impl Worker for StarWorker {
    const QUEUE_NAME: &'static str = StarMessage::QUEUE;
    const CONSUMER_TAG: &'static str = "worker-stars-rs";
    const STARTED: &'static str = "⭐ star worker started";
    const WAITING_FOR: &'static str = "stars";
    const ENTITY: &'static str = "star";

    fn parse_message(body: &[u8]) -> Result<EntityQueueMessage, serde_json::Error> {
        parse::<StarMessage>(body)
    }

    /// The ID alone does not say where the star is;
    /// [`Worker::handle_body`] is the way in.
    async fn handle(&self, id: i32, _ctx: &Context<'_>) -> anyhow::Result<Processed> {
        bail!("star {id}: a topology message is needed")
    }

    async fn handle_body(
        &self,
        body: &[u8],
        _message: &EntityQueueMessage,
        _ctx: &Context<'_>,
    ) -> anyhow::Result<Processed> {
        let message: StarMessage = serde_json::from_slice(body)?;
        let id = message.id();
        let path = format!("/universe/stars/{id}/");
        let (row, name) = match self.esi.get::<StarInfo>(&path).await {
            Ok(info) => (upsert(&self.pool, &message, &info).await?, info.name),
            Err(e) if e.status() == Some(404) => {
                warn!("  ⚠️  star {id} not found (404), writing only what the message knows");
                let row = upsert_from_message(&self.pool, &message).await?;
                (row, "(not found at ESI)".to_owned())
            }
            Err(e) => return Err(e.into()),
        };
        Ok(Processed {
            outcome: row.into(),
            detail: format!(" star {id} - {name}"),
        })
    }
}
