//! The `market_history_needs` SQL function and `needed_days` against a real
//! PostgreSQL. The function is loaded from its migration files, in the
//! order `prisma migrate deploy` applies them, so these tests exercise the
//! definition it leaves installed.
//! `sqlx::test` creates a throwaway database per test from `DATABASE_URL`'s
//! server; the database `DATABASE_URL` names is never touched.
//!
//! Unless a test says otherwise the kill is on D = 2025-03-10 and its victim
//! flies type 587. Days are given as offsets from D: `-30` is D-30.

use chrono::{Days, NaiveDate, Utc};
use queue_market_history::{day_id, needed_days, parse_day_id};
use sqlx::PgPool;

const D: &str = "2025-03-10";

/// Every migration that defines the function, oldest first.
const FUNCTION: [&str; 2] = [
    include_str!(
        "../../../../backend/prisma/migrations/20261130222802_market_history_needs/migration.sql"
    ),
    include_str!(
        "../../../../backend/prisma/migrations/20261130223243_market_history_needs_day_filter/migration.sql"
    ),
];

fn d() -> NaiveDate {
    NaiveDate::from_ymd_opt(2025, 3, 10).unwrap()
}

/// `base + offset` days.
fn day(base: NaiveDate, offset: i64) -> NaiveDate {
    if offset >= 0 {
        base.checked_add_days(Days::new(offset as u64)).unwrap()
    } else {
        base.checked_sub_days(Days::new(offset.unsigned_abs()))
            .unwrap()
    }
}

/// Every day in `[base+from, base+to]`, oldest first.
fn days(base: NaiveDate, from: i64, to: i64) -> Vec<NaiveDate> {
    (from..=to).map(|o| day(base, o)).collect()
}

async fn load_function(pool: &PgPool) {
    for sql in FUNCTION {
        sqlx::raw_sql(sql).execute(pool).await.unwrap();
    }
}

/// A kill at `time` (an SQL expression for a UTC `timestamp`).
async fn killmail_at(pool: &PgPool, id: i32, time: &str, settled: bool) {
    sqlx::query(&format!(
        "INSERT INTO killmails (killmail_id, killmail_hash, killmail_time, solar_system_id, updated_at, values_settled)
         VALUES ($1, 'hash', {time}, 30000142, CURRENT_TIMESTAMP, $2)"
    ))
    .bind(id)
    .bind(settled)
    .execute(pool)
    .await
    .unwrap();
}

/// A kill at noon on D.
async fn killmail(pool: &PgPool, id: i32, settled: bool) {
    killmail_at(pool, id, &format!("'{D} 12:00:00'::timestamp"), settled).await;
}

async fn victim(pool: &PgPool, killmail_id: i32, ship_type_id: i32) {
    sqlx::query(
        "INSERT INTO victims (killmail_id, corporation_id, ship_type_id, damage_taken)
         VALUES ($1, 98000001, $2, 100)",
    )
    .bind(killmail_id)
    .bind(ship_type_id)
    .execute(pool)
    .await
    .unwrap();
}

async fn item(pool: &PgPool, killmail_id: i32, id: i64, item_type_id: i32) {
    sqlx::query(
        "INSERT INTO killmail_items (id, killmail_id, item_type_id, flag, singleton)
         VALUES ($1, $2, $3, 5, 0)",
    )
    .bind(id)
    .bind(killmail_id)
    .bind(item_type_id)
    .execute(pool)
    .await
    .unwrap();
}

/// One `market_history` row per day in `[D+from, D+to]`, all with `average`.
async fn fill(pool: &PgPool, type_id: i32, from: i32, to: i32, average: Option<f64>) {
    sqlx::query(
        "INSERT INTO market_history (type_id, date, average)
         SELECT $1, $2::date + o, $5
         FROM generate_series($3::int, $4::int) AS o",
    )
    .bind(type_id)
    .bind(D)
    .bind(from)
    .bind(to)
    .bind(average)
    .execute(pool)
    .await
    .unwrap();
}

/// Every row `market_history_needs()` returns, ordered.
async fn needs(pool: &PgPool) -> Vec<(NaiveDate, i32)> {
    load_function(pool).await;
    sqlx::query_as("SELECT day, type_id FROM market_history_needs() ORDER BY day, type_id")
        .fetch_all(pool)
        .await
        .unwrap()
}

/// The days type 587 needs.
async fn days_587(pool: &PgPool) -> Vec<NaiveDate> {
    let rows = needs(pool).await;
    assert!(rows.iter().all(|&(_, t)| t == 587), "{rows:?}");
    rows.into_iter().map(|(d, _)| d).collect()
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "victims", "killmail_items", "market_history")
)]
async fn unsettled_kill_needs_its_31_days(pool: PgPool) {
    killmail(&pool, 1, false).await;
    victim(&pool, 1, 587).await;
    assert_eq!(days_587(&pool).await, days(d(), -30, 0));
    assert_eq!(needed_days(&pool).await.unwrap(), days(d(), -30, 0));
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "victims", "killmail_items", "market_history")
)]
async fn settled_kill_needs_nothing(pool: PgPool) {
    killmail(&pool, 1, true).await;
    victim(&pool, 1, 587).await;
    item(&pool, 1, 1, 34).await;
    assert!(needs(&pool).await.is_empty());
    assert!(needed_days(&pool).await.unwrap().is_empty());
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "victims", "killmail_items", "market_history")
)]
async fn loaded_days_are_not_needed(pool: PgPool) {
    killmail(&pool, 1, false).await;
    victim(&pool, 1, 587).await;
    // A NULL average still means the day's file was read.
    fill(&pool, 587, -5, -5, None).await;
    let mut expected = days(d(), -30, 0);
    expected.retain(|&x| x != day(d(), -5));
    assert_eq!(expected.len(), 30);
    assert_eq!(days_587(&pool).await, expected);
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "victims", "killmail_items", "market_history")
)]
async fn all_null_window_asks_next_30_lookback_days(pool: PgPool) {
    killmail(&pool, 1, false).await;
    victim(&pool, 1, 587).await;
    fill(&pool, 587, -30, 0, None).await;
    assert_eq!(days_587(&pool).await, days(d(), -60, -31));
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "victims", "killmail_items", "market_history")
)]
async fn lookback_stops_once_a_value_is_found(pool: PgPool) {
    killmail(&pool, 1, false).await;
    victim(&pool, 1, 587).await;
    fill(&pool, 587, -35, 0, None).await;
    // D-36 is missing, D-37 has a value: only D-36 can still hold a newer
    // one, and nothing older than D-37 matters.
    fill(&pool, 587, -37, -37, Some(5.0)).await;
    assert_eq!(days_587(&pool).await, [day(d(), -36)]);
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "victims", "killmail_items", "market_history")
)]
async fn today_is_never_needed(pool: PgPool) {
    // `killmail_time` holds UTC, so "now" is the UTC wall clock.
    killmail_at(&pool, 1, "(now() AT TIME ZONE 'UTC')", false).await;
    victim(&pool, 1, 587).await;
    load_function(&pool).await;
    // A session time zone far from UTC (UTC+14) must not move "today"; one
    // connection, so the setting holds for the query.
    let mut conn = pool.acquire().await.unwrap();
    sqlx::query("SET TIME ZONE 'Pacific/Kiritimati'")
        .execute(&mut *conn)
        .await
        .unwrap();
    let rows: Vec<NaiveDate> =
        sqlx::query_scalar("SELECT day FROM market_history_needs() ORDER BY day")
            .fetch_all(&mut *conn)
            .await
            .unwrap();
    let today = Utc::now().date_naive();
    assert_eq!(rows, days(today, -30, -1));
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "victims", "killmail_items", "market_history")
)]
async fn day_filter_returns_only_that_day(pool: PgPool) {
    killmail(&pool, 1, false).await;
    victim(&pool, 1, 587).await;
    item(&pool, 1, 1, 34).await;
    item(&pool, 1, 2, 587).await;
    load_function(&pool).await;
    let rows: Vec<(NaiveDate, i32)> = sqlx::query_as(
        "SELECT day, type_id FROM market_history_needs('2025-03-01') ORDER BY type_id",
    )
    .fetch_all(&pool)
    .await
    .unwrap();
    let first = NaiveDate::from_ymd_opt(2025, 3, 1).unwrap();
    assert_eq!(rows, [(first, 34), (first, 587)]);
}

/// `p_day` narrows the kills read to D in `[p_day, p_day+365]`. The kills on
/// the first and last moment of that range still need p_day; the ones just
/// outside it never could, and do not show up.
#[sqlx::test(
    migrations = false,
    fixtures("killmails", "victims", "killmail_items", "market_history")
)]
async fn day_filter_reads_kills_up_to_365_days_later(pool: PgPool) {
    let p = day(d(), -365);
    // Last moment of p+365 = D: window and lookback all NULL except p itself,
    // the oldest lookback day.
    killmail_at(&pool, 1, &format!("'{D} 23:59:59'::timestamp"), false).await;
    victim(&pool, 1, 587).await;
    fill(&pool, 587, -364, 0, None).await;
    // First moment of p: its window needs p.
    killmail_at(&pool, 2, &format!("'{p} 00:00:00'::timestamp"), false).await;
    victim(&pool, 2, 35).await;
    // Just outside the range on both sides.
    killmail_at(&pool, 3, &format!("'{D}'::date + 1"), false).await;
    victim(&pool, 3, 34).await;
    killmail_at(
        &pool,
        4,
        &format!("'{p} 00:00:00'::timestamp - interval '1 second'"),
        false,
    )
    .await;
    victim(&pool, 4, 36).await;
    load_function(&pool).await;
    let rows: Vec<(NaiveDate, i32)> =
        sqlx::query_as("SELECT day, type_id FROM market_history_needs($1) ORDER BY type_id")
            .bind(p)
            .fetch_all(&pool)
            .await
            .unwrap();
    assert_eq!(rows, [(p, 35), (p, 587)]);
}

#[test]
fn day_id_round_trips() {
    assert_eq!(day_id(d()), 20250310);
    assert_eq!(parse_day_id(20250310), Some(d()));
    assert_eq!(parse_day_id(20251340), None);
    assert_eq!(parse_day_id(20250230), None);
    assert_eq!(parse_day_id(0), None);
}
