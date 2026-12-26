//! The `kill_date_prices` SQL function against a real PostgreSQL. The
//! function is loaded from its migration file, so these tests exercise the
//! exact SQL `prisma migrate deploy` installs. `sqlx::test` creates a
//! throwaway database per test from `DATABASE_URL`'s server; the database
//! `DATABASE_URL` names is never touched.
//!
//! Every test values type 34 on D = 2025-03-10. Days are given as offsets
//! from D: `-30` is D-30.

use sqlx::PgPool;

const D: &str = "2025-03-10";

const FUNCTION: &str = include_str!(
    "../../../../backend/prisma/migrations/20261226201332_kill_date_prices_history_fallback/migration.sql"
);

async fn load_function(pool: &PgPool) {
    sqlx::raw_sql(FUNCTION).execute(pool).await.unwrap();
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

/// Today's `market_prices.sell` for `type_id` (and the `types` row its
/// foreign key needs). Upserts, so a test can change it.
async fn sell(pool: &PgPool, type_id: i32, sell: f64) {
    sqlx::query(
        "INSERT INTO types (id, name, group_id, updated_at)
         VALUES ($1, 'type', 1, CURRENT_TIMESTAMP)
         ON CONFLICT (id) DO NOTHING",
    )
    .bind(type_id)
    .execute(pool)
    .await
    .unwrap();
    sqlx::query(
        "INSERT INTO market_prices (type_id, buy, sell, average, volume, updated_at)
         VALUES ($1, 0, $2, $2, 1, CURRENT_TIMESTAMP)
         ON CONFLICT (type_id) DO UPDATE SET sell = EXCLUDED.sell",
    )
    .bind(type_id)
    .bind(sell)
    .execute(pool)
    .await
    .unwrap();
}

async fn prices(pool: &PgPool, type_ids: &[i32]) -> Vec<(i32, f64, bool)> {
    load_function(pool).await;
    sqlx::query_as(
        "SELECT type_id, price, settled FROM kill_date_prices($1, $2::date) ORDER BY type_id",
    )
    .bind(type_ids)
    .bind(D)
    .fetch_all(pool)
    .await
    .unwrap()
}

async fn price_34(pool: &PgPool) -> (f64, bool) {
    let rows = prices(pool, &[34]).await;
    assert_eq!(rows.len(), 1);
    (rows[0].1, rows[0].2)
}

#[sqlx::test(
    migrations = false,
    fixtures("market_history", "types", "market_prices")
)]
async fn window_complete_uses_min_of_last_and_median(pool: PgPool) {
    fill(&pool, 34, -30, -1, Some(10.0)).await;
    fill(&pool, 34, 0, 0, Some(4.0)).await;
    assert_eq!(price_34(&pool).await, (4.0, true));
}

#[sqlx::test(
    migrations = false,
    fixtures("market_history", "types", "market_prices")
)]
async fn median_beats_a_spiked_last_day(pool: PgPool) {
    fill(&pool, 34, -30, -1, Some(10.0)).await;
    fill(&pool, 34, 0, 0, Some(50.0)).await;
    assert_eq!(price_34(&pool).await, (10.0, true));
}

#[sqlx::test(
    migrations = false,
    fixtures("market_history", "types", "market_prices")
)]
async fn last_is_the_newest_non_null_on_or_before(pool: PgPool) {
    fill(&pool, 34, -30, -2, Some(10.0)).await;
    fill(&pool, 34, -1, -1, Some(7.0)).await;
    fill(&pool, 34, 0, 0, None).await;
    assert_eq!(price_34(&pool).await, (7.0, true));
}

#[sqlx::test(
    migrations = false,
    fixtures("market_history", "types", "market_prices")
)]
async fn all_null_window_looks_back(pool: PgPool) {
    fill(&pool, 34, -365, -41, None).await;
    fill(&pool, 34, -40, -40, Some(3.0)).await;
    fill(&pool, 34, -39, 0, None).await;
    assert_eq!(price_34(&pool).await, (3.0, true));
}

#[sqlx::test(
    migrations = false,
    fixtures("market_history", "types", "market_prices")
)]
async fn all_null_window_and_year_is_zero(pool: PgPool) {
    fill(&pool, 34, -365, 0, None).await;
    sell(&pool, 34, 99.0).await;
    assert_eq!(price_34(&pool).await, (0.0, true));
}

#[sqlx::test(
    migrations = false,
    fixtures("market_history", "types", "market_prices")
)]
async fn lookback_gap_is_unsettled(pool: PgPool) {
    fill(&pool, 34, -40, -40, Some(3.0)).await;
    fill(&pool, 34, -39, -36, None).await;
    // D-35 has no row: the day the file is still to be loaded.
    fill(&pool, 34, -34, 0, None).await;
    sell(&pool, 34, 42.0).await;
    assert_eq!(price_34(&pool).await, (3.0, false));
}

#[sqlx::test(
    migrations = false,
    fixtures("market_history", "types", "market_prices")
)]
async fn incomplete_window_uses_loaded_history(pool: PgPool) {
    fill(&pool, 34, -30, -1, Some(10.0)).await;
    sell(&pool, 34, 99.0).await;
    assert_eq!(price_34(&pool).await, (10.0, false));
}

#[sqlx::test(
    migrations = false,
    fixtures("market_history", "types", "market_prices")
)]
async fn incomplete_window_median_cuts_a_spiked_last_day(pool: PgPool) {
    fill(&pool, 34, -30, -5, Some(10.0)).await;
    fill(&pool, 34, -4, -4, Some(500.0)).await;
    sell(&pool, 34, 99.0).await;
    assert_eq!(price_34(&pool).await, (10.0, false));
}

#[sqlx::test(
    migrations = false,
    fixtures("market_history", "types", "market_prices")
)]
async fn incomplete_null_window_uses_the_lookback(pool: PgPool) {
    fill(&pool, 34, -40, -40, Some(3.0)).await;
    fill(&pool, 34, -30, -4, None).await;
    sell(&pool, 34, 99.0).await;
    assert_eq!(price_34(&pool).await, (3.0, false));
}

#[sqlx::test(
    migrations = false,
    fixtures("market_history", "types", "market_prices")
)]
async fn no_history_falls_back_to_sell(pool: PgPool) {
    sell(&pool, 34, 99.0).await;
    assert_eq!(price_34(&pool).await, (99.0, false));
}

#[sqlx::test(
    migrations = false,
    fixtures("market_history", "types", "market_prices")
)]
async fn fallback_ignores_days_outside_the_year(pool: PgPool) {
    fill(&pool, 34, -366, -366, Some(3.0)).await;
    fill(&pool, 34, 1, 1, Some(7.0)).await;
    sell(&pool, 34, 99.0).await;
    assert_eq!(price_34(&pool).await, (99.0, false));
}

#[sqlx::test(
    migrations = false,
    fixtures("market_history", "types", "market_prices")
)]
async fn no_row_and_no_sell_is_zero_unsettled(pool: PgPool) {
    assert_eq!(price_34(&pool).await, (0.0, false));
}

#[sqlx::test(
    migrations = false,
    fixtures("market_history", "types", "market_prices")
)]
async fn settled_price_ignores_market_prices(pool: PgPool) {
    fill(&pool, 34, -30, 0, Some(10.0)).await;
    sell(&pool, 34, 5.0).await;
    assert_eq!(price_34(&pool).await, (10.0, true));
    sell(&pool, 34, 500.0).await;
    assert_eq!(price_34(&pool).await, (10.0, true));
}

#[sqlx::test(
    migrations = false,
    fixtures("market_history", "types", "market_prices")
)]
async fn one_row_per_distinct_input_id(pool: PgPool) {
    fill(&pool, 34, -30, 0, Some(10.0)).await;
    let rows = prices(&pool, &[34, 34, 35]).await;
    assert_eq!(rows, vec![(34, 10.0, true), (35, 0.0, false)]);
}
