//! The market history queue publisher's testable parts: which days of EVE
//! Ref market history are still needed, and how a day travels as a message
//! id. `worker-market-history` depends on this crate for `QUEUE_NAME` and
//! `parse_day_id`, so both sides agree on one encoding.

pub mod cli;

use chrono::{Datelike as _, NaiveDate};
use sqlx::PgPool;

/// The queue `worker-market-history` consumes.
pub const QUEUE_NAME: &str = "everef_market_history_queue";
/// The `source` field of every message.
pub const SOURCE: &str = "queue-market-history";

/// A day as the message id: YYYYMMDD, so 2025-03-10 is `20250310`.
pub fn day_id(d: NaiveDate) -> i32 {
    d.year() * 10_000 + d.month() as i32 * 100 + d.day() as i32
}

/// The inverse of [`day_id`]; `None` for an id that names no real day.
pub fn parse_day_id(id: i32) -> Option<NaiveDate> {
    if id <= 0 {
        return None;
    }
    let month = u32::try_from(id / 100 % 100).ok()?;
    let day = u32::try_from(id % 100).ok()?;
    NaiveDate::from_ymd_opt(id / 10_000, month, day)
}

/// Every day `market_history_needs()` names for some type, oldest first.
/// One EVE Ref file holds every type for its day, so the queue carries days,
/// not (day, type) pairs.
pub async fn needed_days(pool: &PgPool) -> sqlx::Result<Vec<NaiveDate>> {
    sqlx::query_scalar("SELECT DISTINCT day FROM market_history_needs() ORDER BY day")
        .fetch_all(pool)
        .await
}
