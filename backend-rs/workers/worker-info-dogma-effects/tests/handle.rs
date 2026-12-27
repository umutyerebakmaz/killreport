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
use worker_info_dogma_effects::EffectWorker;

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
        .and(path(format!("/dogma/effects/{id}/")))
        .respond_with(response)
        .mount(&server)
        .await;
    let worker = EffectWorker {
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
    json!({ "description": "Requires a low power slot", "display_name": "Low power", "effect_category": 0, "effect_id": 11, "icon_id": 295, "name": "loPower", "published": true, "pre_expression": 131, "post_expression": 132, "is_assistance": true })
}

#[sqlx::test(migrations = false, fixtures("dogma_effects"))]
async fn handle_inserts_then_updates(pool: PgPool) {
    sqlx::query(
        "INSERT INTO dogma_effects (id, name, published, created_at, updated_at)
         VALUES (11, 'Old name', false, '2020-01-01', '2020-01-01')",
    )
    .execute(&pool)
    .await
    .unwrap();

    assert_eq!(
        handle(&pool, 11, found(sample())).await.unwrap(),
        Outcome::Updated
    );
    let (name, published, created_at, updated_at): (String, bool, NaiveDateTime, NaiveDateTime) =
        sqlx::query_as(
            "SELECT name, published, created_at, updated_at FROM dogma_effects WHERE id = 11",
        )
        .fetch_one(&pool)
        .await
        .unwrap();
    let seeded: NaiveDateTime = "2020-01-01T00:00:00".parse().unwrap();
    assert_eq!(name, "loPower");
    assert!(published);
    assert_eq!(created_at, seeded);
    let age = chrono::Utc::now().naive_utc() - updated_at;
    assert!(
        age.num_minutes().abs() < 5,
        "updated_at is not UTC now: {age}"
    );

    sqlx::query("DELETE FROM dogma_effects")
        .execute(&pool)
        .await
        .unwrap();
    assert_eq!(
        handle(&pool, 11, found(sample())).await.unwrap(),
        Outcome::Created
    );
}

/// The row without its timestamps.
async fn row(pool: &PgPool) -> Value {
    let text: String = sqlx::query_scalar(
        "SELECT (to_jsonb(t) - 'created_at' - 'updated_at')::text FROM dogma_effects t",
    )
    .fetch_one(pool)
    .await
    .unwrap();
    serde_json::from_str(&text).unwrap()
}

#[sqlx::test(migrations = false, fixtures("dogma_effects"))]
async fn every_column_is_stored_on_insert_and_update(pool: PgPool) {
    let expected = json!({ "id": 11, "name": "loPower", "display_name": "Low power", "description": "Requires a low power slot", "effect_category": 0, "pre_expression": 131, "post_expression": 132, "icon_id": 295, "published": true, "is_offensive": false, "is_assistance": true, "disallow_auto_repeat": false });
    handle(&pool, 11, found(sample())).await.unwrap();
    assert_eq!(row(&pool).await, expected);

    sqlx::query(
        "UPDATE dogma_effects SET name = 'x', display_name = NULL, description = NULL, effect_category = NULL,
             pre_expression = NULL, post_expression = NULL, icon_id = NULL, published = false,
             is_offensive = false, is_assistance = false, disallow_auto_repeat = false",
    )
    .execute(&pool)
    .await
    .unwrap();
    handle(&pool, 11, found(sample())).await.unwrap();
    assert_eq!(row(&pool).await, expected);
}

#[sqlx::test(migrations = false, fixtures("dogma_effects"))]
async fn absent_booleans_are_false(pool: PgPool) {
    let body = json!({ "description": "", "display_name": "", "effect_category": 0, "effect_id": 13085, "name": "someEffect" });
    handle(&pool, 13085, found(body)).await.unwrap();

    let any: bool = sqlx::query_scalar("SELECT published OR is_offensive OR is_assistance OR disallow_auto_repeat FROM dogma_effects")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert!(!any);
}

#[sqlx::test(migrations = false, fixtures("dogma_effects"))]
async fn zero_stays_zero_and_an_empty_text_is_null(pool: PgPool) {
    let body = json!({ "description": "", "display_name": "", "effect_category": 0, "effect_id": 13085, "name": "someEffect" });
    handle(&pool, 13085, found(body)).await.unwrap();

    let (zero, display_name): (Option<i32>, Option<String>) =
        sqlx::query_as("SELECT effect_category, display_name FROM dogma_effects")
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(zero, Some(0));
    assert_eq!(display_name, None);
}

#[sqlx::test(migrations = false, fixtures("dogma_effects"))]
async fn an_esi_error_writes_nothing(pool: PgPool) {
    assert!(handle(&pool, 11, ResponseTemplate::new(500)).await.is_err());

    let rows: i64 = sqlx::query_scalar("SELECT count(*) FROM dogma_effects")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(rows, 0);
}
