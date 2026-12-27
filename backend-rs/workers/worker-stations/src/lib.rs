//! The station worker: one message, one row of `stations`. The parent ID comes
//! from the message, everything else from ESI.

pub mod cli;

use anyhow::bail;
use esi::EsiClient;
use runner::{Context, EntityQueueMessage, Processed, Row, Worker};
use serde::Deserialize;
use sqlx::PgPool;
use tracing::warn;
use universe_topology::{parse, Position, StationMessage, TopologyMessage};

/// `GET /universe/stations/{id}/`, the fields the table stores.
#[derive(Debug, Clone, Deserialize, PartialEq)]
pub struct StationInfo {
    pub name: String,
    pub type_id: Option<i32>,
    /// The owning corporation.
    pub owner: Option<i32>,
    pub race_id: Option<i32>,
    #[serde(default)]
    pub services: Vec<String>,
    pub reprocessing_efficiency: Option<f64>,
    pub reprocessing_stations_take: Option<f64>,
    pub office_rental_cost: Option<f64>,
    pub max_dockable_ship_volume: Option<f64>,
    pub position: Option<Position>,
}

/// Insert the station, or update it if a value differs.
pub async fn upsert(
    pool: &PgPool,
    message: &StationMessage,
    info: &StationInfo,
) -> sqlx::Result<Row> {
    sqlx::query_scalar(
        "INSERT INTO stations AS t (
           station_id, solar_system_id, name, type_id, owner_corporation_id,
           race_id, services, reprocessing_efficiency,
           reprocessing_stations_take, office_rental_cost,
           max_dockable_ship_volume, position_x, position_y, position_z
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
         ON CONFLICT (station_id) DO UPDATE SET
           solar_system_id = EXCLUDED.solar_system_id,
           name = EXCLUDED.name,
           type_id = EXCLUDED.type_id,
           owner_corporation_id = EXCLUDED.owner_corporation_id,
           race_id = EXCLUDED.race_id,
           services = EXCLUDED.services,
           reprocessing_efficiency = EXCLUDED.reprocessing_efficiency,
           reprocessing_stations_take = EXCLUDED.reprocessing_stations_take,
           office_rental_cost = EXCLUDED.office_rental_cost,
           max_dockable_ship_volume = EXCLUDED.max_dockable_ship_volume,
           position_x = EXCLUDED.position_x,
           position_y = EXCLUDED.position_y,
           position_z = EXCLUDED.position_z
         WHERE (t.solar_system_id, t.name, t.type_id, t.owner_corporation_id,
             t.race_id, t.services, t.reprocessing_efficiency,
             t.reprocessing_stations_take, t.office_rental_cost,
             t.max_dockable_ship_volume, t.position_x, t.position_y,
             t.position_z)
           IS DISTINCT FROM (EXCLUDED.solar_system_id, EXCLUDED.name, EXCLUDED.type_id,
             EXCLUDED.owner_corporation_id, EXCLUDED.race_id,
             EXCLUDED.services, EXCLUDED.reprocessing_efficiency,
             EXCLUDED.reprocessing_stations_take,
             EXCLUDED.office_rental_cost, EXCLUDED.max_dockable_ship_volume,
             EXCLUDED.position_x, EXCLUDED.position_y, EXCLUDED.position_z)
         RETURNING (xmax = 0)",
    )
    .bind(message.station_id)
    .bind(message.solar_system_id)
    .bind(&info.name)
    .bind(info.type_id)
    .bind(info.owner)
    .bind(info.race_id)
    .bind(&info.services)
    .bind(info.reprocessing_efficiency)
    .bind(info.reprocessing_stations_take)
    .bind(info.office_rental_cost)
    .bind(info.max_dockable_ship_volume)
    .bind(info.position.map(|p| p.x))
    .bind(info.position.map(|p| p.y))
    .bind(info.position.map(|p| p.z))
    .fetch_optional(pool)
    .await
    .map(Row::from_upsert)
}

/// Write only what the message knows, for an ID ESI does not have. A new row
/// has no name; one that exists keeps what it has.
pub async fn upsert_from_message(pool: &PgPool, message: &StationMessage) -> sqlx::Result<Row> {
    sqlx::query_scalar(
        "INSERT INTO stations AS t (
           station_id, solar_system_id, services
         ) VALUES ($1, $2, '{}')
         ON CONFLICT (station_id) DO UPDATE SET
           solar_system_id = EXCLUDED.solar_system_id
         WHERE (t.solar_system_id)
           IS DISTINCT FROM (EXCLUDED.solar_system_id)
         RETURNING (xmax = 0)",
    )
    .bind(message.station_id)
    .bind(message.solar_system_id)
    .fetch_optional(pool)
    .await
    .map(Row::from_upsert)
}

pub struct StationWorker {
    pub pool: PgPool,
    pub esi: EsiClient,
}

impl Worker for StationWorker {
    const QUEUE_NAME: &'static str = StationMessage::QUEUE;
    const CONSUMER_TAG: &'static str = "worker-stations-rs";
    const STARTED: &'static str = "🛰️  station worker started";
    const WAITING_FOR: &'static str = "stations";
    const ENTITY: &'static str = "station";

    fn parse_message(body: &[u8]) -> Result<EntityQueueMessage, serde_json::Error> {
        parse::<StationMessage>(body)
    }

    /// The ID alone does not say where the station is;
    /// [`Worker::handle_body`] is the way in.
    async fn handle(&self, id: i32, _ctx: &Context<'_>) -> anyhow::Result<Processed> {
        bail!("station {id}: a topology message is needed")
    }

    async fn handle_body(
        &self,
        body: &[u8],
        _message: &EntityQueueMessage,
        _ctx: &Context<'_>,
    ) -> anyhow::Result<Processed> {
        let message: StationMessage = serde_json::from_slice(body)?;
        let id = message.id();
        let path = format!("/universe/stations/{id}/");
        let (row, name) = match self.esi.get::<StationInfo>(&path).await {
            Ok(info) => (upsert(&self.pool, &message, &info).await?, info.name),
            Err(e) if e.status() == Some(404) => {
                warn!("  ⚠️  station {id} not found (404), writing only what the message knows");
                let row = upsert_from_message(&self.pool, &message).await?;
                (row, "(not found at ESI)".to_owned())
            }
            Err(e) => return Err(e.into()),
        };
        Ok(Processed {
            outcome: row.into(),
            detail: format!(" station {id} - {name}"),
        })
    }
}
