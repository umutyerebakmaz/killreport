//! The solar system worker: one message, one row of `solar_systems`, then a
//! message for every star, stargate, station and planet the system holds.

pub mod cli;

use esi::EsiClient;
use runner::{Context, EntityQueueMessage, Outcome, Processed, Row, Totals, Worker};
use serde::Deserialize;
use sqlx::PgPool;
use universe_topology::{
    bodies, chain_summary, Envelope, PlanetMessage, Position, StarMessage, StargateMessage,
    StationMessage, TopologyMessage,
};

/// The `source` field of every message, the Node worker's name.
pub const SOURCE: &str = "worker-solar-systems";

/// `GET /universe/systems/{id}/`. Every key but the name can be absent, not
/// merely empty: Thera has no `stargates` and no `security_class`, and Jita
/// has planets without `moons`.
#[derive(Debug, Clone, Deserialize, PartialEq)]
pub struct SystemInfo {
    pub name: String,
    pub constellation_id: Option<i32>,
    pub security_status: Option<f64>,
    pub security_class: Option<String>,
    pub star_id: Option<i32>,
    pub position: Option<Position>,
    #[serde(default)]
    pub stargates: Vec<i32>,
    #[serde(default)]
    pub stations: Vec<i32>,
    #[serde(default)]
    pub planets: Vec<SystemPlanet>,
}

/// One planet of the system. This nesting is the only place ESI says which
/// planet a moon or belt belongs to.
#[derive(Debug, Clone, Deserialize, PartialEq)]
pub struct SystemPlanet {
    pub planet_id: i32,
    #[serde(default)]
    pub moons: Vec<i32>,
    #[serde(default)]
    pub asteroid_belts: Vec<i32>,
}

/// Insert the system, or update it if a value differs. `position_2d_x` and
/// `position_2d_y` are not ESI's: `sde:map-2d` fills them, so they are left
/// alone.
pub async fn upsert(pool: &PgPool, id: i32, info: &SystemInfo) -> sqlx::Result<Row> {
    sqlx::query_scalar(
        "INSERT INTO solar_systems AS t (
           system_id, name, constellation_id, security_status, security_class,
           star_id, position_x, position_y, position_z
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (system_id) DO UPDATE SET
           name = EXCLUDED.name,
           constellation_id = EXCLUDED.constellation_id,
           security_status = EXCLUDED.security_status,
           security_class = EXCLUDED.security_class,
           star_id = EXCLUDED.star_id,
           position_x = EXCLUDED.position_x,
           position_y = EXCLUDED.position_y,
           position_z = EXCLUDED.position_z
         WHERE (t.name, t.constellation_id, t.security_status, t.security_class,
             t.star_id, t.position_x, t.position_y, t.position_z)
           IS DISTINCT FROM (EXCLUDED.name, EXCLUDED.constellation_id,
             EXCLUDED.security_status, EXCLUDED.security_class, EXCLUDED.star_id,
             EXCLUDED.position_x, EXCLUDED.position_y, EXCLUDED.position_z)
         RETURNING (xmax = 0)",
    )
    .bind(id)
    .bind(&info.name)
    .bind(info.constellation_id)
    .bind(info.security_status)
    .bind(&info.security_class)
    .bind(info.star_id)
    .bind(info.position.map(|p| p.x))
    .bind(info.position.map(|p| p.y))
    .bind(info.position.map(|p| p.z))
    .fetch_optional(pool)
    .await
    .map(Row::from_upsert)
}

async fn publish<M: TopologyMessage>(ctx: &Context<'_>, messages: Vec<M>) -> anyhow::Result<u64> {
    if messages.is_empty() {
        return Ok(0);
    }
    ctx.publisher()
        .publish_bodies(M::QUEUE, &bodies(&messages))
        .await
}

/// Queue everything under the system. Each publish waits for the broker, so
/// the system's own message is acked only once all of them are safe.
async fn publish_children(ctx: &Context<'_>, id: i32, info: &SystemInfo) -> anyhow::Result<u64> {
    let envelope = Envelope::now(SOURCE);
    let stars = info.star_id.iter().map(|&star_id| StarMessage {
        envelope: envelope.clone(),
        star_id,
        solar_system_id: id,
    });
    let stargates = info.stargates.iter().map(|&stargate_id| StargateMessage {
        envelope: envelope.clone(),
        stargate_id,
        solar_system_id: id,
    });
    let stations = info.stations.iter().map(|&station_id| StationMessage {
        envelope: envelope.clone(),
        station_id,
        solar_system_id: id,
    });
    let planets = (1..)
        .zip(&info.planets)
        .map(|(orbit_index, planet)| PlanetMessage {
            envelope: envelope.clone(),
            planet_id: planet.planet_id,
            solar_system_id: id,
            orbit_index,
            moon_ids: planet.moons.clone(),
            asteroid_belt_ids: planet.asteroid_belts.clone(),
        });
    Ok(publish(ctx, stars.collect()).await?
        + publish(ctx, stargates.collect()).await?
        + publish(ctx, stations.collect()).await?
        + publish(ctx, planets.collect()).await?)
}

pub struct SolarSystemWorker {
    pub pool: PgPool,
    pub esi: EsiClient,
}

impl Worker for SolarSystemWorker {
    const QUEUE_NAME: &'static str = "esi_solar_systems_queue";
    const OUTPUT_QUEUES: &'static [&'static str] = &[
        StarMessage::QUEUE,
        StargateMessage::QUEUE,
        StationMessage::QUEUE,
        PlanetMessage::QUEUE,
    ];
    const CONSUMER_TAG: &'static str = "worker-solar-systems-rs";
    const STARTED: &'static str = "🌞 solar system worker started";
    const WAITING_FOR: &'static str = "solar systems";
    const ENTITY: &'static str = "solar system";

    fn parse_message(body: &[u8]) -> Result<EntityQueueMessage, serde_json::Error> {
        EntityQueueMessage::parse_plain_id(body)
    }

    async fn handle(&self, id: i32, ctx: &Context<'_>) -> anyhow::Result<Processed> {
        let info: SystemInfo = self.esi.get(&format!("/universe/systems/{id}/")).await?;
        let row = upsert(&self.pool, id, &info).await?;
        let queued = publish_children(ctx, id, &info).await?;
        Ok(Processed {
            outcome: Outcome::Chained { row, queued },
            detail: format!(
                " solar system {id} - {} ({} gates, {} stations, {} planets queued)",
                info.name,
                info.stargates.len(),
                info.stations.len(),
                info.planets.len()
            ),
        })
    }

    fn summary(totals: &Totals) -> String {
        chain_summary(totals)
    }
}
