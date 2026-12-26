//! `handle` against a mock ESI and a real PostgreSQL.

use chrono::{NaiveDate, NaiveDateTime};
use esi::{EsiClient, EsiError, RateLimiter};
use futures_util::future::BoxFuture;
use killmail_writer::{save, KillmailDetail};
use mq::EntityMessage;
use runner::{Context, Outcome, Publisher, Worker};
use serde_json::json;
use sqlx::PgPool;
use wiremock::matchers::{method, path};
use wiremock::{Mock, MockServer, ResponseTemplate};
use worker_killmail_items::ItemsWorker;

const ID: i32 = 133900250;
const HASH: &str = "8a1b2c";

/// The items worker publishes nothing.
struct Nobody;

impl Publisher for Nobody {
    fn publish<'a>(
        &'a self,
        _queue: &'a str,
        _messages: &'a [EntityMessage],
        _priority: Option<u8>,
    ) -> BoxFuture<'a, anyhow::Result<u64>> {
        panic!("the items worker publishes nothing")
    }

    fn publish_killmails<'a>(
        &'a self,
        _queue: &'a str,
        _source: &'static str,
        _ids: &'a [i32],
    ) -> BoxFuture<'a, anyhow::Result<u64>> {
        panic!("the items worker publishes nothing")
    }
}

fn now() -> NaiveDateTime {
    NaiveDate::from_ymd_opt(2026, 12, 1)
        .unwrap()
        .and_hms_opt(10, 0, 0)
        .unwrap()
}

fn worker(pool: PgPool, server: &MockServer) -> ItemsWorker {
    ItemsWorker {
        pool,
        esi: EsiClient::with_base_url(RateLimiter::new(50), server.uri()),
    }
}

/// A Rifter with a destroyed container in cargo; `contents` inside it.
fn detail_json(contents: serde_json::Value) -> serde_json::Value {
    json!({
        "killmail_id": ID,
        "killmail_time": "2026-11-27T12:00:00Z",
        "solar_system_id": 30000142,
        "victim": {
            "character_id": 2001,
            "corporation_id": 98000002,
            "damage_taken": 200,
            "ship_type_id": 587,
            "items": [{
                "flag": 5, "item_type_id": 3293, "quantity_destroyed": 1, "singleton": 0,
                "items": contents
            }]
        },
        "attackers": [{
            "character_id": 1001,
            "corporation_id": 98000001,
            "damage_done": 200,
            "final_blow": true,
            "security_status": 0.5,
            "ship_type_id": 587
        }]
    })
}

async fn exec(pool: &PgPool, sql: &str) {
    sqlx::query(sql).execute(pool).await.unwrap();
}

/// `kill_date_prices`, the types and today's prices: Rifter 500,000,
/// container 1,000, booster 200.
async fn seed(pool: &PgPool) {
    sqlx::raw_sql(include_str!(
        "../../../../backend/prisma/migrations/20261226201332_kill_date_prices_history_fallback/migration.sql"
    ))
    .execute(pool)
    .await
    .unwrap();
    exec(pool, "INSERT INTO categories (id, name, updated_at) VALUES (6, 'Ship', now()), (2, 'Celestial', now()), (8, 'Charge', now())").await;
    exec(pool, "INSERT INTO item_groups (id, name, category_id, updated_at) VALUES (25, 'Frigate', 6, now()), (12, 'Cargo Container', 2, now()), (83, 'Ammo', 8, now())").await;
    exec(pool, "INSERT INTO types (id, name, group_id, updated_at) VALUES (587, 'Rifter', 25, now()), (3293, 'Medium Standard Container', 12, now()), (32014, 'Navy Cap Booster 800', 83, now())").await;
    exec(pool, "INSERT INTO market_prices (type_id, sell, updated_at) VALUES (587, 500000, now()), (3293, 1000, now()), (32014, 200, now())").await;
}

/// The killmail as it was stored before contents were: container, no contents.
async fn stored_without_contents(pool: &PgPool) {
    let detail: KillmailDetail = serde_json::from_value(detail_json(json!([]))).unwrap();
    save(pool, &detail, HASH, now()).await.unwrap();
}

async fn mock_detail(server: &MockServer, response: ResponseTemplate) {
    Mock::given(method("GET"))
        .and(path(format!("/killmails/{ID}/{HASH}/")))
        .respond_with(response)
        .mount(server)
        .await;
}

async fn state(pool: &PgPool) -> (i64, i64, Option<f64>) {
    sqlx::query_as(
        "SELECT (SELECT count(*) FROM killmail_items),
                (SELECT count(*) FROM killmail_items WHERE parent_item_id IS NOT NULL),
                (SELECT total_value FROM killmails WHERE killmail_id = $1)",
    )
    .bind(ID)
    .fetch_one(pool)
    .await
    .unwrap()
}

fn booster() -> serde_json::Value {
    json!([{ "flag": 0, "item_type_id": 32014, "quantity_destroyed": 16, "singleton": 0 }])
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "killmails",
        "victims",
        "attackers",
        "killmail_items",
        "killmail_filters",
        "character_kill_stats",
        "corporation_kill_stats",
        "alliance_kill_stats",
        "regions",
        "constellations",
        "solar_systems",
        "types",
        "item_groups",
        "categories",
        "market_prices",
        "market_history"
    )
)]
async fn refetches_and_writes_contents(pool: PgPool) {
    seed(&pool).await;
    stored_without_contents(&pool).await;
    assert_eq!(state(&pool).await, (1, 0, Some(501_000.0)));
    let server = MockServer::start().await;
    mock_detail(
        &server,
        ResponseTemplate::new(200).set_body_json(detail_json(booster())),
    )
    .await;

    let processed = worker(pool.clone(), &server)
        .handle(ID, &Context::new(&Nobody))
        .await
        .unwrap();

    assert_eq!(processed.outcome, Outcome::Saved { queued: 0 });
    // 500,000 hull + 1,000 container + 16 × 200.
    assert_eq!(state(&pool).await, (2, 1, Some(504_200.0)));
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "killmails",
        "victims",
        "attackers",
        "killmail_items",
        "killmail_filters",
        "character_kill_stats",
        "corporation_kill_stats",
        "alliance_kill_stats",
        "regions",
        "constellations",
        "solar_systems",
        "types",
        "item_groups",
        "categories",
        "market_prices",
        "market_history"
    )
)]
async fn rerun_is_stable(pool: PgPool) {
    seed(&pool).await;
    stored_without_contents(&pool).await;
    let server = MockServer::start().await;
    mock_detail(
        &server,
        ResponseTemplate::new(200).set_body_json(detail_json(booster())),
    )
    .await;
    let w = worker(pool.clone(), &server);
    w.handle(ID, &Context::new(&Nobody)).await.unwrap();
    let first = state(&pool).await;
    w.handle(ID, &Context::new(&Nobody)).await.unwrap();
    assert_eq!(state(&pool).await, first);
}

async fn esi_error_leaves_rows_untouched(pool: PgPool, status: u16) {
    seed(&pool).await;
    stored_without_contents(&pool).await;
    let before = state(&pool).await;
    let server = MockServer::start().await;
    mock_detail(
        &server,
        ResponseTemplate::new(status).set_body_json(json!({ "error": "no" })),
    )
    .await;

    let error = worker(pool.clone(), &server)
        .handle(ID, &Context::new(&Nobody))
        .await
        .unwrap_err();

    let esi = error.downcast_ref::<EsiError>().expect("an ESI error");
    assert_eq!(esi.status(), Some(status));
    assert_eq!(state(&pool).await, before);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "killmails",
        "victims",
        "attackers",
        "killmail_items",
        "killmail_filters",
        "character_kill_stats",
        "corporation_kill_stats",
        "alliance_kill_stats",
        "regions",
        "constellations",
        "solar_systems",
        "types",
        "item_groups",
        "categories",
        "market_prices",
        "market_history"
    )
)]
async fn esi_404_leaves_rows_untouched(pool: PgPool) {
    esi_error_leaves_rows_untouched(pool, 404).await;
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "killmails",
        "victims",
        "attackers",
        "killmail_items",
        "killmail_filters",
        "character_kill_stats",
        "corporation_kill_stats",
        "alliance_kill_stats",
        "regions",
        "constellations",
        "solar_systems",
        "types",
        "item_groups",
        "categories",
        "market_prices",
        "market_history"
    )
)]
async fn esi_422_leaves_rows_untouched(pool: PgPool) {
    esi_error_leaves_rows_untouched(pool, 422).await;
}

#[sqlx::test(migrations = false, fixtures("killmails"))]
async fn unknown_killmail_is_skipped(pool: PgPool) {
    let server = MockServer::start().await;
    let processed = worker(pool, &server)
        .handle(ID, &Context::new(&Nobody))
        .await
        .unwrap();
    assert_eq!(processed.outcome, Outcome::Unchanged);
    assert!(server.received_requests().await.unwrap().is_empty());
}
