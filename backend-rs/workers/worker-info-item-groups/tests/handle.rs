//! `handle` against a mock ESI and a real PostgreSQL. `sqlx::test` creates a throwaway
//! database per test from `DATABASE_URL`'s server; the database
//! `DATABASE_URL` names is never touched.
//! The worker publishes nothing, so the publisher it is handed fails the test
//! if it is used.

use chrono::NaiveDateTime;
use esi::{EsiClient, RateLimiter};
use futures_util::future::BoxFuture;
use mq::EntityMessage;
use runner::{Context, Outcome, Publisher, Worker};
use serde_json::{json, Value};
use sqlx::PgPool;
use wiremock::matchers::{method, path};
use wiremock::{Mock, MockServer, ResponseTemplate};
use worker_info_item_groups::ItemGroupWorker;

struct Nobody;

impl Publisher for Nobody {
    fn publish<'a>(
        &'a self,
        _queue: &'a str,
        _messages: &'a [EntityMessage],
        _priority: Option<u8>,
    ) -> BoxFuture<'a, anyhow::Result<u64>> {
        panic!("this worker publishes nothing")
    }
    fn publish_killmails<'a>(
        &'a self,
        _queue: &'a str,
        _source: &'static str,
        _ids: &'a [i32],
    ) -> BoxFuture<'a, anyhow::Result<u64>> {
        panic!("this worker publishes no killmails")
    }
}

async fn handle(pool: &PgPool, id: i32, response: ResponseTemplate) -> anyhow::Result<Outcome> {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path(format!("/universe/groups/{id}/")))
        .respond_with(response)
        .mount(&server)
        .await;
    let worker = ItemGroupWorker {
        pool: pool.clone(),
        esi: EsiClient::with_base_url(RateLimiter::new(50), server.uri()),
    };
    let processed = worker.handle(id, &Context::new(&Nobody)).await?;
    Ok(processed.outcome)
}

fn found(body: Value) -> ResponseTemplate {
    ResponseTemplate::new(200).set_body_json(body)
}

fn sample() -> Value {
    json!({ "category_id": 6, "group_id": 25, "name": "Frigate", "published": true, "types": [587] })
}

#[sqlx::test(migrations = false, fixtures("item_groups"))]
async fn handle_inserts_then_updates(pool: PgPool) {
    sqlx::query(
        "INSERT INTO item_groups (id, name, category_id, published, created_at, updated_at)
         VALUES (25, 'Old name', 1, false, '2020-01-01', '2020-01-01')",
    )
    .execute(&pool)
    .await
    .unwrap();

    assert_eq!(
        handle(&pool, 25, found(sample())).await.unwrap(),
        Outcome::Updated
    );
    let (name, published, created_at, updated_at): (String, bool, NaiveDateTime, NaiveDateTime) =
        sqlx::query_as(
            "SELECT name, published, created_at, updated_at FROM item_groups WHERE id = 25",
        )
        .fetch_one(&pool)
        .await
        .unwrap();
    let seeded: NaiveDateTime = "2020-01-01T00:00:00".parse().unwrap();
    assert_eq!(name, "Frigate");
    assert!(published);
    assert_eq!(created_at, seeded);
    let age = chrono::Utc::now().naive_utc() - updated_at;
    assert!(
        age.num_minutes().abs() < 5,
        "updated_at is not UTC now: {age}"
    );

    sqlx::query("DELETE FROM item_groups")
        .execute(&pool)
        .await
        .unwrap();
    assert_eq!(
        handle(&pool, 25, found(sample())).await.unwrap(),
        Outcome::Created
    );
}

/// The row without its timestamps.
async fn row(pool: &PgPool) -> Value {
    let text: String = sqlx::query_scalar(
        "SELECT (to_jsonb(t) - 'created_at' - 'updated_at')::text FROM item_groups t",
    )
    .fetch_one(pool)
    .await
    .unwrap();
    serde_json::from_str(&text).unwrap()
}

#[sqlx::test(migrations = false, fixtures("item_groups"))]
async fn every_column_is_stored_on_insert_and_update(pool: PgPool) {
    let expected = json!({ "id": 25, "name": "Frigate", "category_id": 6, "published": true });
    handle(&pool, 25, found(sample())).await.unwrap();
    assert_eq!(row(&pool).await, expected);

    sqlx::query("UPDATE item_groups SET name = 'x', category_id = 1, published = false")
        .execute(&pool)
        .await
        .unwrap();
    handle(&pool, 25, found(sample())).await.unwrap();
    assert_eq!(row(&pool).await, expected);
}

#[sqlx::test(migrations = false, fixtures("item_groups"))]
async fn absent_booleans_are_false(pool: PgPool) {
    let body = json!({ "category_id": 6, "group_id": 25, "name": "Frigate", "types": [] });
    handle(&pool, 25, found(body)).await.unwrap();

    let any: bool = sqlx::query_scalar("SELECT published FROM item_groups")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert!(!any);
}

#[sqlx::test(migrations = false, fixtures("item_groups"))]
async fn an_esi_error_writes_nothing(pool: PgPool) {
    assert!(handle(&pool, 25, ResponseTemplate::new(500)).await.is_err());

    let rows: i64 = sqlx::query_scalar("SELECT count(*) FROM item_groups")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(rows, 0);
}
