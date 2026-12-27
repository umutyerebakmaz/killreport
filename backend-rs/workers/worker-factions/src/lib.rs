//! The faction job's testable part: ESI's one list, stored in one statement.

pub mod cli;

use anyhow::ensure;
use esi::EsiClient;
use serde::Deserialize;
use sqlx::PgPool;

/// One entry of `GET /universe/factions/`, the fields the table stores.
#[derive(Debug, Clone, Deserialize)]
struct Faction {
    faction_id: i32,
    name: String,
    #[serde(default)]
    description: Option<String>,
    #[serde(default)]
    corporation_id: Option<i32>,
    #[serde(default)]
    militia_corporation_id: Option<i32>,
    #[serde(default)]
    solar_system_id: Option<i32>,
    #[serde(default)]
    station_count: Option<i32>,
    #[serde(default)]
    station_system_count: Option<i32>,
}

/// Fetch every faction and insert or update its row; how many there were.
///
/// One statement, so a failure leaves the table as it was. An empty list is
/// an error, never a reason to write nothing quietly. A row ESI no longer
/// lists stays.
pub async fn sync(esi: &EsiClient, pool: &PgPool) -> anyhow::Result<usize> {
    let factions: Vec<Faction> = esi.get("/universe/factions/").await?;
    ensure!(!factions.is_empty(), "ESI returned no factions");

    sqlx::query(
        "INSERT INTO factions (
           id, name, description, corporation_id, militia_corporation_id, solar_system_id, station_count, station_system_count, created_at, updated_at
         )
         SELECT u.*, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
         FROM unnest(
           $1::int4[], $2::text[], $3::text[], $4::int4[], $5::int4[], $6::int4[], $7::int4[], $8::int4[]
         ) AS u
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           description = EXCLUDED.description,
           corporation_id = EXCLUDED.corporation_id,
           militia_corporation_id = EXCLUDED.militia_corporation_id,
           solar_system_id = EXCLUDED.solar_system_id,
           station_count = EXCLUDED.station_count,
           station_system_count = EXCLUDED.station_system_count,
           updated_at = EXCLUDED.updated_at",
    )
    .bind(column(&factions, |x| x.faction_id))
    .bind(column(&factions, |x| x.name.clone()))
    .bind(column(&factions, |x| x.description.clone()))
    .bind(column(&factions, |x| x.corporation_id))
    .bind(column(&factions, |x| x.militia_corporation_id))
    .bind(column(&factions, |x| x.solar_system_id))
    .bind(column(&factions, |x| x.station_count))
    .bind(column(&factions, |x| x.station_system_count))
    .execute(pool)
    .await?;
    Ok(factions.len())
}

/// One field of every row, as the array a column of `unnest` takes.
fn column<T>(rows: &[Faction], field: impl Fn(&Faction) -> T) -> Vec<T> {
    rows.iter().map(field).collect()
}
