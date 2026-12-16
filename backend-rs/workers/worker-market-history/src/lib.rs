//! The market history worker's parts, split from the binary so the tests can
//! reach them: the EVE Ref download and parse (`everef`), `load_day` and
//! `handle`.

pub mod cli;
pub mod everef;

use anyhow::{anyhow, Context as _};
use chrono::{Days, NaiveDate};
use reqwest::StatusCode;
use runner::{Context, Outcome, Processed, Totals, Worker};
use sqlx::PgPool;

/// EVE Ref publishes a day's file a little after it ends and keeps rewriting
/// it while the day's history comes in: on 2026-12-01 the file for the day
/// before held 970 Jita rows, a finished day about 10,500. A day this recent
/// is not downloaded at all, whatever the server would answer, because a
/// partial file would store NULL for every type it does not list yet and
/// `market_history_needs` would never name that day again. Past the delay a
/// 404 means the file will never exist.
const PUBLISH_DELAY_DAYS: u64 = 3;

pub struct MarketHistoryWorker {
    pub pool: PgPool,
    pub http: reqwest::Client,
    pub base_url: String,
    /// The UTC date; a parameter so the tests can fix it.
    pub today: fn() -> NaiveDate,
}

/// What one day's load came to.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Loaded {
    /// The file was read: `priced` types got their Jita average, `empty`
    /// got NULL because the file had no Jita row for them.
    Written { priced: u64, empty: u64 },
    /// A day within the publish delay: not downloaded, nothing written, a
    /// later scan asks again.
    NotYetPublished,
    /// A 404 for a day past the delay: the file will never exist, so every
    /// needed type gets NULL and the day is not asked for again.
    Missing { empty: u64 },
}

/// Writes `market_history` for every type `market_history_needs(day)` names:
/// its Jita average from the day's EVE Ref file, or NULL. Nothing needed
/// means nothing downloaded, and so does a day within the publish delay. A
/// status other than 200 and 404 is an error.
pub async fn load_day(
    pool: &PgPool,
    http: &reqwest::Client,
    base_url: &str,
    day: NaiveDate,
    today: NaiveDate,
) -> anyhow::Result<Loaded> {
    let types: Vec<i32> = sqlx::query_scalar("SELECT type_id FROM market_history_needs($1)")
        .bind(day)
        .fetch_all(pool)
        .await?;
    if types.is_empty() {
        return Ok(Loaded::Written {
            priced: 0,
            empty: 0,
        });
    }

    let recent = today
        .checked_sub_days(Days::new(PUBLISH_DELAY_DAYS))
        .is_none_or(|limit| day >= limit);
    if recent {
        return Ok(Loaded::NotYetPublished);
    }

    let url = format!("{}{}", base_url.trim_end_matches('/'), everef::path(day));
    let response = http.get(&url).send().await?;
    match response.status() {
        StatusCode::OK => {}
        StatusCode::NOT_FOUND => {
            let empty = write(pool, day, &types, &vec![None; types.len()]).await?;
            return Ok(Loaded::Missing { empty });
        }
        status => return Err(anyhow!("{url}: HTTP {status}")),
    }
    let body = response.bytes().await?;
    let averages = everef::jita_averages(&body).with_context(|| url.clone())?;

    let values: Vec<Option<f64>> = types.iter().map(|t| averages.get(t).copied()).collect();
    let priced = values.iter().filter(|v| v.is_some()).count() as u64;
    write(pool, day, &types, &values).await?;
    Ok(Loaded::Written {
        priced,
        empty: types.len() as u64 - priced,
    })
}

/// One row per type; a row already there is left alone. Returns how many
/// were asked for.
async fn write(
    pool: &PgPool,
    day: NaiveDate,
    types: &[i32],
    averages: &[Option<f64>],
) -> sqlx::Result<u64> {
    sqlx::query(
        "INSERT INTO market_history (type_id, date, average)
         SELECT unnest($1::int[]), $2::date, unnest($3::float8[])
         ON CONFLICT DO NOTHING",
    )
    .bind(types)
    .bind(day)
    .bind(averages)
    .execute(pool)
    .await?;
    Ok(types.len() as u64)
}

impl Worker for MarketHistoryWorker {
    const QUEUE_NAME: &'static str = queue_market_history::QUEUE_NAME;
    const CONSUMER_TAG: &'static str = "worker-market-history-rs";
    const STARTED: &'static str = "📈 Market history worker started";
    const WAITING_FOR: &'static str = "days";
    const ENTITY: &'static str = "day";

    /// The message id is the day as YYYYMMDD. An id that names no day, a
    /// download or a database error goes down the shared failure path.
    async fn handle(&self, id: i32, _ctx: &Context<'_>) -> anyhow::Result<Processed> {
        let day = queue_market_history::parse_day_id(id)
            .ok_or_else(|| anyhow!("{id} is not a YYYYMMDD day"))?;
        let loaded = load_day(&self.pool, &self.http, &self.base_url, day, (self.today)()).await?;
        Ok(match loaded {
            Loaded::Written { priced, empty } => Processed {
                outcome: Outcome::Saved { queued: 0 },
                detail: format!(" {day}: {priced} priced, {empty} empty"),
            },
            Loaded::Missing { empty } => Processed {
                outcome: Outcome::Saved { queued: 0 },
                detail: format!(" {day}: no file, {empty} empty"),
            },
            Loaded::NotYetPublished => Processed {
                outcome: Outcome::Unchanged,
                detail: format!(" {day} (not published yet)"),
            },
        })
    }

    fn summary(totals: &Totals) -> String {
        format!(
            "📊 final: {} days processed ({} not published yet, {} errors)",
            totals.processed(),
            totals.unchanged(),
            totals.errors()
        )
    }
}
