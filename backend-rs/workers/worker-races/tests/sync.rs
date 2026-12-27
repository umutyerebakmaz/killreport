//! `sync` against a mock ESI and a real PostgreSQL. `sqlx::test` creates a throwaway
//! database per test from `DATABASE_URL`'s server; the database
//! `DATABASE_URL` names is never touched.

use chrono::NaiveDateTime;
use esi::{EsiClient, RateLimiter};
use serde_json::{json, Value};
use sqlx::PgPool;
use wiremock::matchers::{method, path};
use wiremock::{Mock, MockServer, ResponseTemplate};
use worker_races::sync;

async fn run(pool: &PgPool, response: ResponseTemplate) -> anyhow::Result<usize> {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/universe/races/"))
        .respond_with(response)
        .mount(&server)
        .await;
    let esi = EsiClient::with_base_url(RateLimiter::new(50), server.uri());
    sync(&esi, pool).await
}

fn found(body: Value) -> ResponseTemplate {
    ResponseTemplate::new(200).set_body_json(body)
}

/// The row without its timestamps.
async fn row(pool: &PgPool, id: i32) -> Value {
    let text: String = sqlx::query_scalar(
        "SELECT (to_jsonb(t) - 'created_at' - 'updated_at')::text FROM races t WHERE id = $1",
    )
    .bind(id)
    .fetch_one(pool)
    .await
    .unwrap();
    serde_json::from_str(&text).unwrap()
}

/// Row 1 under an old name, and a row ESI does not list.
async fn seed(pool: &PgPool) {
    sqlx::query(
        "INSERT INTO races (id, name, created_at, updated_at)
         VALUES (1, 'Old name', '2020-01-01', '2020-01-01'),
                (999999, 'Not listed', '2020-01-01', '2020-01-01')",
    )
    .execute(pool)
    .await
    .unwrap();
}

#[sqlx::test(migrations = false, fixtures("races"))]
async fn inserts_and_updates(pool: PgPool) {
    seed(&pool).await;
    let body = json!([
        {"race_id":1,"name":"Caldari","description":"The State.","alliance_id":500001},
        {"race_id":77,"name":"New one","description":"The State.","alliance_id":500001}
    ]);

    assert_eq!(run(&pool, found(body)).await.unwrap(), 2);

    assert_eq!(
        row(&pool, 1).await,
        json!({"id":1,"name":"Caldari","description":"The State."})
    );
    assert_eq!(row(&pool, 77).await["name"], "New one");
    assert_eq!(row(&pool, 999999).await["name"], "Not listed");
    let (created_at, updated_at): (NaiveDateTime, NaiveDateTime) =
        sqlx::query_as("SELECT created_at, updated_at FROM races WHERE id = 1")
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(created_at, "2020-01-01T00:00:00".parse().unwrap());
    let age = chrono::Utc::now().naive_utc() - updated_at;
    assert!(
        age.num_minutes().abs() < 5,
        "updated_at is not UTC now: {age}"
    );
}

#[sqlx::test(migrations = false, fixtures("races"))]
async fn absent_fields_are_null(pool: PgPool) {
    let body = json!([{"race_id":1,"name":"Caldari"}]);
    run(&pool, found(body)).await.unwrap();

    assert_eq!(
        row(&pool, 1).await,
        json!({"id":1,"name":"Caldari","description":null})
    );
}

#[sqlx::test(migrations = false, fixtures("races"))]
async fn an_empty_list_is_an_error(pool: PgPool) {
    seed(&pool).await;
    assert!(run(&pool, found(json!([]))).await.is_err());
    assert_eq!(row(&pool, 1).await["name"], "Old name");
}
