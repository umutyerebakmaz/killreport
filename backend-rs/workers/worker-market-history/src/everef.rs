//! EVE Ref's daily market history files: where one lives, and the Jita
//! averages in it. Plain HTTP, not ESI, so it does not go through the ESI
//! client; the request still carries the project's `User-Agent`.

use std::collections::HashMap;
use std::io::{BufRead as _, BufReader};
use std::time::Duration;

use anyhow::{anyhow, Context as _};
use bzip2::read::MultiBzDecoder;
use chrono::NaiveDate;

pub const BASE_URL: &str = "https://data.everef.net";
/// The same string `worker-zkillboard` sends.
pub const USER_AGENT: &str = "Killreport - github.com/umutyerebakmaz/killreport";
/// The Forge, whose trade hub is Jita.
pub const JITA_REGION_ID: i32 = 10000002;
const TIMEOUT: Duration = Duration::from_secs(60);

/// The day's file under a base URL: `/market-history/2025/market-history-2025-03-10.csv.bz2`.
pub fn path(day: NaiveDate) -> String {
    format!(
        "/market-history/{}/market-history-{}.csv.bz2",
        day.format("%Y"),
        day.format("%Y-%m-%d")
    )
}

/// The day's file on EVE Ref.
pub fn url(day: NaiveDate) -> String {
    format!("{BASE_URL}{}", path(day))
}

/// An HTTP client that sends the `User-Agent`.
pub fn client() -> reqwest::Client {
    reqwest::Client::builder()
        .user_agent(USER_AGENT)
        .timeout(TIMEOUT)
        .build()
        .expect("the reqwest client builds with static settings")
}

/// `type_id → average` for every Jita row of a compressed file. Columns are
/// found by header name, not position; a row with an empty `average` is
/// skipped.
pub fn jita_averages(bz2: &[u8]) -> anyhow::Result<HashMap<i32, f64>> {
    let mut lines = BufReader::new(MultiBzDecoder::new(bz2)).lines();
    let header = lines.next().ok_or_else(|| anyhow!("empty file"))??;
    let columns: Vec<&str> = header.split(',').collect();
    let column = |name: &str| {
        columns
            .iter()
            .position(|&c| c == name)
            .ok_or_else(|| anyhow!("no `{name}` column in header: {header}"))
    };
    let (average, region, type_id) = (column("average")?, column("region_id")?, column("type_id")?);

    let mut out = HashMap::new();
    for (n, line) in lines.enumerate() {
        let line = line?;
        if line.is_empty() {
            continue;
        }
        let fields: Vec<&str> = line.split(',').collect();
        let field = |i: usize| {
            fields
                .get(i)
                .copied()
                .ok_or_else(|| anyhow!("line {}: too few columns: {line}", n + 2))
        };
        let region_id: i32 = field(region)?
            .parse()
            .with_context(|| format!("line {}: bad region_id", n + 2))?;
        if region_id != JITA_REGION_ID {
            continue;
        }
        let avg = field(average)?;
        if avg.is_empty() {
            continue;
        }
        let avg: f64 = avg
            .parse()
            .with_context(|| format!("line {}: bad average {avg}", n + 2))?;
        let id: i32 = field(type_id)?
            .parse()
            .with_context(|| format!("line {}: bad type_id", n + 2))?;
        out.insert(id, avg);
    }
    Ok(out)
}
