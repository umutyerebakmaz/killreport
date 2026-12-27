//! The bloodline job's testable part: ESI's one list, stored in one statement.

pub mod cli;

use anyhow::ensure;
use esi::EsiClient;
use serde::Deserialize;
use sqlx::PgPool;

/// One entry of `GET /universe/bloodlines/`, the fields the table stores.
#[derive(Debug, Clone, Deserialize)]
struct Bloodline {
    bloodline_id: i32,
    name: String,
    #[serde(default)]
    description: Option<String>,
    race_id: i32,
}

/// Fetch every bloodline and insert or update its row; how many there were.
///
/// One statement, so a failure leaves the table as it was. An empty list is
/// an error, never a reason to write nothing quietly. A row ESI no longer
/// lists stays.
pub async fn sync(esi: &EsiClient, pool: &PgPool) -> anyhow::Result<usize> {
    let bloodlines: Vec<Bloodline> = esi.get("/universe/bloodlines/").await?;
    ensure!(!bloodlines.is_empty(), "ESI returned no bloodlines");

    sqlx::query(
        "INSERT INTO bloodlines (
           id, name, description, race_id, created_at, updated_at
         )
         SELECT u.*, now() AT TIME ZONE 'UTC', now() AT TIME ZONE 'UTC'
         FROM unnest(
           $1::int4[], $2::text[], $3::text[], $4::int4[]
         ) AS u
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           description = EXCLUDED.description,
           race_id = EXCLUDED.race_id,
           updated_at = EXCLUDED.updated_at",
    )
    .bind(column(&bloodlines, |x| x.bloodline_id))
    .bind(column(&bloodlines, |x| x.name.clone()))
    .bind(column(&bloodlines, |x| x.description.clone()))
    .bind(column(&bloodlines, |x| x.race_id))
    .execute(pool)
    .await?;
    Ok(bloodlines.len())
}

/// One field of every row, as the array a column of `unnest` takes.
fn column<T>(rows: &[Bloodline], field: impl Fn(&Bloodline) -> T) -> Vec<T> {
    rows.iter().map(field).collect()
}
