//! zKillboard's public API: one month page of a character's killmails, and
//! the character's per-month statistics. Plain HTTP, not ESI; the spacer
//! paces it.

use std::collections::BTreeMap;
use std::time::{Duration, Instant};

use anyhow::{anyhow, Context as _};
use mq::HttpStatusError;
use reqwest::header::LOCATION;
use reqwest::{Response, StatusCode};
use serde::Deserialize;
use serde_json::Value;

use crate::spacer::Spacer;

pub const BASE_URL: &str = "https://zkillboard.com/api";
pub const USER_AGENT: &str = "Killreport - github.com/umutyerebakmaz/killreport";
const TIMEOUT: Duration = Duration::from_secs(30);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Slice {
    All,
    Kills,
    Losses,
}

impl Slice {
    fn segment(self) -> &'static str {
        match self {
            Self::All => "",
            Self::Kills => "kills/",
            Self::Losses => "losses/",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MonthStats {
    pub year: i32,
    pub month: u32,
    pub ships_destroyed: i64,
    pub ships_lost: i64,
}

pub struct ZkillClient {
    http: reqwest::Client,
    base_url: String,
    spacer: Spacer,
}

#[derive(Deserialize)]
struct Stats {
    #[serde(default)]
    months: BTreeMap<String, RawMonth>,
}

#[derive(Deserialize)]
struct RawMonth {
    year: i32,
    month: u32,
    #[serde(default, rename = "shipsDestroyed")]
    ships_destroyed: i64,
    #[serde(default, rename = "shipsLost")]
    ships_lost: i64,
}

/// What a throttle looks like to the shared failure path.
fn throttled(url: &str) -> anyhow::Error {
    HttpStatusError {
        status: 429,
        message: format!("zKillboard throttled {url}"),
    }
    .into()
}

fn location(response: &Response) -> Option<&str> {
    response.headers().get(LOCATION)?.to_str().ok()
}

impl ZkillClient {
    pub fn new(base_url: &str, spacer: Spacer) -> Self {
        let http = reqwest::Client::builder()
            .user_agent(USER_AGENT)
            .timeout(TIMEOUT)
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .expect("the reqwest client builds with static settings");
        Self {
            http,
            base_url: base_url.trim_end_matches('/').to_owned(),
            spacer,
        }
    }

    /// The character's months with kills or losses; empty when zKillboard
    /// has no `months` for it. zKillboard answers this path with a 302 to
    /// `.../kills/`, which is followed once. `None` when the spacer would
    /// wait past `deadline` for either request (`Spacer::wait_until`).
    pub async fn stats(
        &self,
        character_id: i32,
        deadline: Option<Instant>,
    ) -> anyhow::Result<Option<Vec<MonthStats>>> {
        let url = format!("{}/stats/characterID/{character_id}/", self.base_url);
        let Some(mut response) = self.send(&url, deadline).await? else {
            return Ok(None);
        };
        if response.status() == StatusCode::FOUND {
            let target = location(&response)
                .ok_or_else(|| anyhow!("{url}: 302 without Location"))
                .and_then(|l| {
                    response
                        .url()
                        .join(l)
                        .with_context(|| format!("{url}: bad Location {l}"))
                })?;
            let Some(followed) = self.send(target.as_str(), deadline).await? else {
                return Ok(None);
            };
            response = followed;
        }
        let value = Self::body(response, &url).await?;
        match &value {
            Value::Object(map) if map.contains_key("error") => {
                return Err(anyhow!("{url}: zKillboard error: {}", map["error"]));
            }
            Value::Object(_) => {}
            _ => return Err(anyhow!("{url}: body is not an object")),
        }
        let stats: Stats =
            serde_json::from_value(value).with_context(|| format!("{url}: stats shape"))?;
        Ok(Some(
            stats
                .months
                .into_values()
                .map(|m| MonthStats {
                    year: m.year,
                    month: m.month,
                    ships_destroyed: m.ships_destroyed,
                    ships_lost: m.ships_lost,
                })
                .collect(),
        ))
    }

    /// One page (up to 200 killmails) of a character's month. Redirects are
    /// never followed. `None` when the spacer would wait past `deadline`.
    pub async fn month_page(
        &self,
        character_id: i32,
        year: i32,
        month: u32,
        slice: Slice,
        page: u32,
        deadline: Option<Instant>,
    ) -> anyhow::Result<Option<Vec<Value>>> {
        let url = format!(
            "{}/characterID/{character_id}/{}year/{year}/month/{month}/page/{page}/",
            self.base_url,
            slice.segment()
        );
        let Some(response) = self.send(&url, deadline).await? else {
            return Ok(None);
        };
        match Self::body(response, &url).await? {
            Value::Array(items) => Ok(Some(items)),
            Value::Object(map) if map.contains_key("error") => {
                Err(anyhow!("{url}: zKillboard error: {}", map["error"]))
            }
            _ => Err(anyhow!("{url}: body is not an array")),
        }
    }

    /// One spaced GET, or `None` (nothing sent) when its slot would come
    /// after `deadline`. 403, 429 and a 302 to `blocked.json` are throttles.
    async fn send(&self, url: &str, deadline: Option<Instant>) -> anyhow::Result<Option<Response>> {
        if !self.spacer.wait_until(deadline).await {
            return Ok(None);
        }
        let response = self.http.get(url).send().await?;
        let status = response.status();
        let blocked = status == StatusCode::FOUND
            && location(&response).is_some_and(|l| l.contains("blocked.json"));
        if status == StatusCode::FORBIDDEN || status == StatusCode::TOO_MANY_REQUESTS || blocked {
            return Err(throttled(url));
        }
        Ok(Some(response))
    }

    async fn body(response: Response, url: &str) -> anyhow::Result<Value> {
        let status = response.status();
        if !status.is_success() {
            return Err(anyhow!("{url}: {status}"));
        }
        let bytes = response.bytes().await?;
        serde_json::from_slice(&bytes).with_context(|| format!("{url}: body is not JSON"))
    }
}
