//! The planet worker: the one link of the chain between a system and its
//! moons and belts. It writes the row from the message, publishes the
//! children, and only then asks ESI for the name, so a failed ESI call costs
//! a name and never the row or the chain.

pub mod cli;

use anyhow::bail;
use esi::EsiClient;
use runner::{Context, EntityQueueMessage, Outcome, Processed, Row, Totals, Worker};
use serde::Deserialize;
use sqlx::PgPool;
use tracing::warn;
use universe_topology::{
    bodies, chain_summary, parse, AsteroidBeltMessage, Envelope, MoonMessage, PlanetMessage,
    Position, TopologyMessage,
};

/// The `source` field of every message, the Node worker's name.
pub const SOURCE: &str = "worker-planets";

/// `GET /universe/planets/{id}/`, the fields the table stores.
#[derive(Debug, Clone, Deserialize, PartialEq)]
pub struct PlanetInfo {
    pub name: String,
    pub type_id: Option<i32>,
    pub position: Option<Position>,
}

/// Write what the message knows. `orbit_index` is the planet's place in the
/// system's `planets[]`, which the by-ID answer does not carry.
pub async fn upsert_from_message(pool: &PgPool, message: &PlanetMessage) -> sqlx::Result<Row> {
    sqlx::query_scalar(
        "INSERT INTO planets AS t (planet_id, solar_system_id, orbit_index)
         VALUES ($1, $2, $3)
         ON CONFLICT (planet_id) DO UPDATE SET
           solar_system_id = EXCLUDED.solar_system_id,
           orbit_index = EXCLUDED.orbit_index
         WHERE (t.solar_system_id, t.orbit_index)
           IS DISTINCT FROM (EXCLUDED.solar_system_id, EXCLUDED.orbit_index)
         RETURNING (xmax = 0)",
    )
    .bind(message.planet_id)
    .bind(message.solar_system_id)
    .bind(message.orbit_index)
    .fetch_optional(pool)
    .await
    .map(Row::from_upsert)
}

/// Write what ESI knows; `true` if a value differed.
pub async fn enrich(pool: &PgPool, id: i32, info: &PlanetInfo) -> sqlx::Result<bool> {
    let done = sqlx::query(
        "UPDATE planets SET
           name = $2, type_id = $3, position_x = $4, position_y = $5, position_z = $6
         WHERE planet_id = $1
           AND (name, type_id, position_x, position_y, position_z)
             IS DISTINCT FROM ($2, $3, $4, $5, $6)",
    )
    .bind(id)
    .bind(&info.name)
    .bind(info.type_id)
    .bind(info.position.map(|p| p.x))
    .bind(info.position.map(|p| p.y))
    .bind(info.position.map(|p| p.z))
    .execute(pool)
    .await?;
    Ok(done.rows_affected() > 0)
}

async fn publish<M: TopologyMessage>(ctx: &Context<'_>, messages: Vec<M>) -> anyhow::Result<u64> {
    if messages.is_empty() {
        return Ok(0);
    }
    ctx.publisher()
        .publish_bodies(M::QUEUE, &bodies(&messages))
        .await
}

/// Queue the moons and belts. The planet row exists by now, so their
/// (planet_id, solar_system_id) foreign key can be satisfied.
async fn publish_children(ctx: &Context<'_>, planet: &PlanetMessage) -> anyhow::Result<u64> {
    let envelope = Envelope::now(SOURCE);
    let moons = (1..)
        .zip(&planet.moon_ids)
        .map(|(orbit_index, &moon_id)| MoonMessage {
            envelope: envelope.clone(),
            moon_id,
            solar_system_id: planet.solar_system_id,
            planet_id: planet.planet_id,
            orbit_index,
        });
    let belts = (1..)
        .zip(&planet.asteroid_belt_ids)
        .map(|(orbit_index, &belt_id)| AsteroidBeltMessage {
            envelope: envelope.clone(),
            belt_id,
            solar_system_id: planet.solar_system_id,
            planet_id: planet.planet_id,
            orbit_index,
        });
    Ok(publish(ctx, moons.collect()).await? + publish(ctx, belts.collect()).await?)
}

pub struct PlanetWorker {
    pub pool: PgPool,
    pub esi: EsiClient,
}

impl Worker for PlanetWorker {
    const QUEUE_NAME: &'static str = PlanetMessage::QUEUE;
    const OUTPUT_QUEUES: &'static [&'static str] =
        &[MoonMessage::QUEUE, AsteroidBeltMessage::QUEUE];
    const CONSUMER_TAG: &'static str = "worker-planets-rs";
    const STARTED: &'static str = "🪐 planet worker started";
    const WAITING_FOR: &'static str = "planets";
    const ENTITY: &'static str = "planet";

    fn parse_message(body: &[u8]) -> Result<EntityQueueMessage, serde_json::Error> {
        parse::<PlanetMessage>(body)
    }

    /// A planet's ID alone does not say which system it is in;
    /// [`Worker::handle_body`] is the way in.
    async fn handle(&self, id: i32, _ctx: &Context<'_>) -> anyhow::Result<Processed> {
        bail!("planet {id}: a topology message is needed")
    }

    async fn handle_body(
        &self,
        body: &[u8],
        _message: &EntityQueueMessage,
        ctx: &Context<'_>,
    ) -> anyhow::Result<Processed> {
        let planet: PlanetMessage = serde_json::from_slice(body)?;
        let id = planet.planet_id;
        let mut row = upsert_from_message(&self.pool, &planet).await?;
        let queued = publish_children(ctx, &planet).await?;

        let path = format!("/universe/planets/{id}/");
        let name = match self.esi.get::<PlanetInfo>(&path).await {
            Ok(info) => {
                if enrich(&self.pool, id, &info).await? && row == Row::Unchanged {
                    row = Row::Updated;
                }
                info.name
            }
            Err(e) if e.status() == Some(404) => {
                warn!("  ⚠️  planet {id} not found (404), keeping the row as it is");
                "(not found at ESI)".to_owned()
            }
            Err(e) => return Err(e.into()),
        };
        Ok(Processed {
            outcome: Outcome::Chained { row, queued },
            detail: format!(
                " planet {id} - {name} ({} moons, {} belts queued)",
                planet.moon_ids.len(),
                planet.asteroid_belt_ids.len()
            ),
        })
    }

    fn summary(totals: &Totals) -> String {
        chain_summary(totals)
    }
}
