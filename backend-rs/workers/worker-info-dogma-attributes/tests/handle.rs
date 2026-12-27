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
use worker_info_dogma_attributes::AttributeWorker;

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
        .and(path(format!("/dogma/attributes/{id}/")))
        .respond_with(response)
        .mount(&server)
        .await;
    let worker = AttributeWorker {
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
    json!({ "attribute_id": 37, "default_value": 0.0, "description": "Maximum velocity of ship", "display_name": "Maximum Velocity", "high_is_good": true, "icon_id": 1389, "name": "maxVelocity", "published": true, "unit_id": 11 })
}

#[sqlx::test(migrations = false, fixtures("dogma_attributes"))]
async fn handle_inserts_then_updates(pool: PgPool) {
    sqlx::query(
        "INSERT INTO dogma_attributes (id, name, published, created_at, updated_at)
         VALUES (37, 'Old name', false, '2020-01-01', '2020-01-01')",
    )
    .execute(&pool)
    .await
    .unwrap();

    assert_eq!(
        handle(&pool, 37, found(sample())).await.unwrap(),
        Outcome::Updated
    );
    let (name, published, created_at, updated_at): (String, bool, NaiveDateTime, NaiveDateTime) =
        sqlx::query_as(
            "SELECT name, published, created_at, updated_at FROM dogma_attributes WHERE id = 37",
        )
        .fetch_one(&pool)
        .await
        .unwrap();
    let seeded: NaiveDateTime = "2020-01-01T00:00:00".parse().unwrap();
    assert_eq!(name, "maxVelocity");
    assert!(published);
    assert_eq!(created_at, seeded);
    let age = chrono::Utc::now().naive_utc() - updated_at;
    assert!(
        age.num_minutes().abs() < 5,
        "updated_at is not UTC now: {age}"
    );

    sqlx::query("DELETE FROM dogma_attributes")
        .execute(&pool)
        .await
        .unwrap();
    assert_eq!(
        handle(&pool, 37, found(sample())).await.unwrap(),
        Outcome::Created
    );
}

/// The row without its timestamps.
async fn row(pool: &PgPool) -> Value {
    let text: String = sqlx::query_scalar(
        "SELECT (to_jsonb(t) - 'created_at' - 'updated_at')::text FROM dogma_attributes t",
    )
    .fetch_one(pool)
    .await
    .unwrap();
    serde_json::from_str(&text).unwrap()
}

#[sqlx::test(migrations = false, fixtures("dogma_attributes"))]
async fn every_column_is_stored_on_insert_and_update(pool: PgPool) {
    let expected = json!({ "id": 37, "name": "maxVelocity", "display_name": "Maximum Velocity", "description": "Maximum velocity of ship", "unit_id": 11, "icon_id": 1389, "default_value": 0, "published": true, "stackable": false, "high_is_good": true });
    handle(&pool, 37, found(sample())).await.unwrap();
    assert_eq!(row(&pool).await, expected);

    sqlx::query(
        "UPDATE dogma_attributes SET name = 'x', display_name = NULL, description = NULL, unit_id = NULL, icon_id = NULL,
             default_value = NULL, published = false, stackable = false, high_is_good = false",
    )
    .execute(&pool)
    .await
    .unwrap();
    handle(&pool, 37, found(sample())).await.unwrap();
    assert_eq!(row(&pool).await, expected);
}

#[sqlx::test(migrations = false, fixtures("dogma_attributes"))]
async fn absent_booleans_are_false(pool: PgPool) {
    let body = json!({ "attribute_id": 6312, "default_value": 0.0, "display_name": "", "high_is_good": true, "name": "rigSetAmarrNavyModule", "stackable": true, "unit_id": 138 });
    handle(&pool, 6312, found(body)).await.unwrap();

    let any: bool = sqlx::query_scalar("SELECT published FROM dogma_attributes")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert!(!any);
}

#[sqlx::test(migrations = false, fixtures("dogma_attributes"))]
async fn zero_stays_zero_and_an_empty_text_is_null(pool: PgPool) {
    let body = json!({ "attribute_id": 6312, "default_value": 0.0, "display_name": "", "high_is_good": true, "name": "rigSetAmarrNavyModule", "stackable": true, "unit_id": 138 });
    handle(&pool, 6312, found(body)).await.unwrap();

    let (zero, display_name): (Option<f64>, Option<String>) =
        sqlx::query_as("SELECT default_value, display_name FROM dogma_attributes")
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(zero, Some(0.0));
    assert_eq!(display_name, None);
}

#[sqlx::test(migrations = false, fixtures("dogma_attributes"))]
async fn an_esi_error_writes_nothing(pool: PgPool) {
    assert!(handle(&pool, 37, ResponseTemplate::new(500)).await.is_err());

    let rows: i64 = sqlx::query_scalar("SELECT count(*) FROM dogma_attributes")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(rows, 0);
}
