//! The race job's testable part: ESI's one list, stored in one statement.

pub mod cli;

use anyhow::ensure;
use esi::EsiClient;
use serde::Deserialize;
use sqlx::PgPool;

/// One entry of `GET /universe/races/`, the fields the table stores.
#[derive(Debug, Clone, Deserialize)]
struct Race {
    race_id: i32,
    name: String,
    #[serde(default)]
    description: Option<String>,
}

/// Fetch every race and insert or update its row; how many there were.
///
/// One statement, so a failure leaves the table as it was. An empty list is
/// an error, never a reason to write nothing quietly. A row ESI no longer
/// lists stays.
pub async fn sync(esi: &EsiClient, pool: &PgPool) -> anyhow::Result<usize> {
    let races: Vec<Race> = esi.get("/universe/races/").await?;
    ensure!(!races.is_empty(), "ESI returned no races");

    sqlx::query(
        "INSERT INTO races (
           id, name, description, created_at, updated_at
         )
         SELECT u.*, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
         FROM unnest(
           $1::int4[], $2::text[], $3::text[]
         ) AS u
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           description = EXCLUDED.description,
           updated_at = EXCLUDED.updated_at",
    )
    .bind(column(&races, |x| x.race_id))
    .bind(column(&races, |x| x.name.clone()))
    .bind(column(&races, |x| x.description.clone()))
    .execute(pool)
    .await?;
    Ok(races.len())
}

/// One field of every row, as the array a column of `unnest` takes.
fn column<T>(rows: &[Race], field: impl Fn(&Race) -> T) -> Vec<T> {
    rows.iter().map(field).collect()
}
