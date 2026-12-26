//! `type_info` against a real PostgreSQL. `sqlx::test` creates a throwaway
//! database per test from `DATABASE_URL`'s server; the database
//! `DATABASE_URL` names is never touched. `kill_date_prices` is loaded from
//! its migration file, as in `kill_date_prices.rs`.

use chrono::NaiveDate;
use killmail_value::type_info;
use sqlx::PgPool;

const FUNCTION: &str = include_str!(
    "../../../../backend/prisma/migrations/20261226201332_kill_date_prices_history_fallback/migration.sql"
);

async fn load_function(pool: &PgPool) {
    sqlx::raw_sql(FUNCTION).execute(pool).await.unwrap();
}

fn day(s: &str) -> NaiveDate {
    s.parse().unwrap()
}

async fn category(pool: &PgPool, id: i32, name: &str) {
    sqlx::query("INSERT INTO categories (id, name, updated_at) VALUES ($1, $2, CURRENT_TIMESTAMP)")
        .bind(id)
        .bind(name)
        .execute(pool)
        .await
        .unwrap();
}

async fn group(pool: &PgPool, id: i32, category_id: i32) {
    sqlx::query(
        "INSERT INTO item_groups (id, name, category_id, updated_at)
         VALUES ($1, 'group', $2, CURRENT_TIMESTAMP)",
    )
    .bind(id)
    .bind(category_id)
    .execute(pool)
    .await
    .unwrap();
}

async fn known_type(pool: &PgPool, id: i32, group_id: i32) {
    sqlx::query(
        "INSERT INTO types (id, name, group_id, updated_at)
         VALUES ($1, 'type', $2, CURRENT_TIMESTAMP)",
    )
    .bind(id)
    .bind(group_id)
    .execute(pool)
    .await
    .unwrap();
}

/// Today's `market_prices.sell`: the fallback of an unsettled price.
async fn price(pool: &PgPool, type_id: i32, sell: f64) {
    sqlx::query(
        "INSERT INTO market_prices (type_id, buy, sell, average, volume, updated_at)
         VALUES ($1, 0, $2, $2, 1, CURRENT_TIMESTAMP)",
    )
    .bind(type_id)
    .bind(sell)
    .execute(pool)
    .await
    .unwrap();
}

/// One `market_history` row per day in `[from, to]`, all with `average`.
async fn history(pool: &PgPool, type_id: i32, from: &str, to: &str, average: f64) {
    sqlx::query(
        "INSERT INTO market_history (type_id, date, average)
         SELECT $1, d::date, $4
         FROM generate_series($2::date, $3::date, interval '1 day') AS d",
    )
    .bind(type_id)
    .bind(day(from))
    .bind(day(to))
    .bind(average)
    .execute(pool)
    .await
    .unwrap();
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "types",
        "item_groups",
        "categories",
        "market_prices",
        "market_history"
    )
)]
async fn type_info_joins_group_and_category(pool: PgPool) {
    load_function(&pool).await;
    category(&pool, 6, "Ship").await;
    category(&pool, 9, "Blueprint").await;
    group(&pool, 25, 6).await;
    group(&pool, 700, 9).await;
    known_type(&pool, 587, 25).await;
    known_type(&pool, 999, 700).await;
    price(&pool, 587, 500_000.0).await;

    let map = type_info(&pool, &[587, 999], day("2025-03-10"))
        .await
        .unwrap();
    let rifter = map[&587];
    // No history: today's sell, unsettled.
    assert_eq!(rifter.price, 500_000.0);
    assert!(!rifter.settled);
    assert_eq!(rifter.group_id, Some(25));
    assert!(!rifter.is_blueprint);
    let blueprint = map[&999];
    assert!(blueprint.is_blueprint);
    assert_eq!(blueprint.price, 0.0);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "types",
        "item_groups",
        "categories",
        "market_prices",
        "market_history"
    )
)]
async fn type_info_without_group_row(pool: PgPool) {
    load_function(&pool).await;
    known_type(&pool, 1234, 9999).await;
    price(&pool, 1234, 7.0).await;

    let map = type_info(&pool, &[1234], day("2025-03-10")).await.unwrap();
    let t = map[&1234];
    assert_eq!(t.price, 7.0);
    assert_eq!(t.group_id, Some(9999));
    assert!(!t.is_blueprint);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "types",
        "item_groups",
        "categories",
        "market_prices",
        "market_history"
    )
)]
async fn type_info_prices_at_the_kill_date(pool: PgPool) {
    load_function(&pool).await;
    known_type(&pool, 587, 25).await;
    price(&pool, 587, 999_999.0).await;
    history(&pool, 587, "2025-02-08", "2025-03-10", 500_000.0).await;
    history(&pool, 587, "2025-05-11", "2025-06-10", 400_000.0).await;

    let march = type_info(&pool, &[587], day("2025-03-10")).await.unwrap()[&587];
    assert_eq!((march.price, march.settled), (500_000.0, true));
    let june = type_info(&pool, &[587], day("2025-06-10")).await.unwrap()[&587];
    assert_eq!((june.price, june.settled), (400_000.0, true));
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "types",
        "item_groups",
        "categories",
        "market_prices",
        "market_history"
    )
)]
async fn type_missing_from_types_is_still_priced(pool: PgPool) {
    load_function(&pool).await;
    history(&pool, 42, "2025-02-08", "2025-03-10", 3.5).await;

    let map = type_info(&pool, &[42, 43], day("2025-03-10"))
        .await
        .unwrap();
    let priced = map[&42];
    assert_eq!((priced.price, priced.settled), (3.5, true));
    assert_eq!(priced.group_id, None);
    assert!(!priced.is_blueprint);
    // Neither a type nor a price: still a row, worth 0, unsettled.
    let unknown = map[&43];
    assert_eq!((unknown.price, unknown.settled), (0.0, false));
    assert_eq!(unknown.group_id, None);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "types",
        "item_groups",
        "categories",
        "market_prices",
        "market_history"
    )
)]
async fn type_info_empty_input(pool: PgPool) {
    load_function(&pool).await;
    assert!(type_info(&pool, &[], day("2025-03-10"))
        .await
        .unwrap()
        .is_empty());
}
