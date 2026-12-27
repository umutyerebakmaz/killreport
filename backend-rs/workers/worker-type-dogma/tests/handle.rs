//! `handle` against a mock ESI and a real PostgreSQL. `sqlx::test` creates a throwaway
//! database per test from `DATABASE_URL`'s server; the database
//! `DATABASE_URL` names is never touched.
//!
//! Attributes 9 and 37 and effects 11 and 12 are known; type 587 is the one
//! handled, type 588 a neighbour that must never change.

use chrono::NaiveDateTime;
use esi::{EsiClient, RateLimiter};
use futures_util::future::BoxFuture;
use mq::EntityMessage;
use runner::{Context, Outcome, Publisher, Worker};
use serde_json::{json, Value};
use sqlx::PgPool;
use wiremock::matchers::{method, path};
use wiremock::{Mock, MockServer, ResponseTemplate};
use worker_type_dogma::{sync, TypeDogma, TypeDogmaWorker};

const ID: i32 = 587;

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

async fn handle(
    pool: &PgPool,
    id: i32,
    response: ResponseTemplate,
    requests: u64,
) -> anyhow::Result<Outcome> {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path(format!("/universe/types/{id}/")))
        .respond_with(response)
        .expect(requests)
        .mount(&server)
        .await;
    let worker = TypeDogmaWorker {
        pool: pool.clone(),
        esi: EsiClient::with_base_url(RateLimiter::new(50), server.uri()),
    };
    let processed = worker.handle(id, &Context::new(&Nobody)).await?;
    Ok(processed.outcome)
}

async fn esi_says(pool: &PgPool, body: Value) -> Outcome {
    let response = ResponseTemplate::new(200).set_body_json(body);
    handle(pool, ID, response, 1).await.unwrap()
}

fn rifter() -> Value {
    json!({
        "type_id": ID, "name": "Rifter",
        "dogma_attributes": [
            { "attribute_id": 9, "value": 350.0 },
            { "attribute_id": 37, "value": 365.0 }
        ],
        "dogma_effects": [{ "effect_id": 11, "is_default": true }]
    })
}

async fn seed(pool: &PgPool) {
    for sql in [
        "INSERT INTO types (id, name, group_id, updated_at)
         VALUES (587, 'Rifter', 25, now()), (588, 'Reaper', 237, now())",
        "INSERT INTO dogma_attributes (id, name, updated_at)
         VALUES (9, 'hp', now()), (37, 'maxVelocity', now())",
        "INSERT INTO dogma_effects (id, name, updated_at)
         VALUES (11, 'loPower', now()), (12, 'hiPower', now())",
        "INSERT INTO type_dogma_attributes (type_id, attribute_id, value, updated_at)
         VALUES (588, 9, 1, now())",
        "INSERT INTO type_dogma_effects (type_id, effect_id, updated_at)
         VALUES (588, 11, now())",
    ] {
        sqlx::query(sql).execute(pool).await.unwrap();
    }
}

async fn attributes(pool: &PgPool, type_id: i32) -> Vec<(i32, f64)> {
    sqlx::query_as(
        "SELECT attribute_id, value FROM type_dogma_attributes
         WHERE type_id = $1 ORDER BY attribute_id",
    )
    .bind(type_id)
    .fetch_all(pool)
    .await
    .unwrap()
}

async fn effects(pool: &PgPool, type_id: i32) -> Vec<(i32, bool)> {
    sqlx::query_as(
        "SELECT effect_id, is_default FROM type_dogma_effects
         WHERE type_id = $1 ORDER BY effect_id",
    )
    .bind(type_id)
    .fetch_all(pool)
    .await
    .unwrap()
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "types",
        "dogma_attributes",
        "dogma_effects",
        "type_dogma_attributes",
        "type_dogma_effects"
    )
)]
async fn writes_attributes_and_effects(pool: PgPool) {
    seed(&pool).await;
    assert_eq!(esi_says(&pool, rifter()).await, Outcome::Updated);

    assert_eq!(attributes(&pool, ID).await, [(9, 350.0), (37, 365.0)]);
    assert_eq!(effects(&pool, ID).await, [(11, true)]);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "types",
        "dogma_attributes",
        "dogma_effects",
        "type_dogma_attributes",
        "type_dogma_effects"
    )
)]
async fn a_second_run_changes_nothing(pool: PgPool) {
    seed(&pool).await;
    esi_says(&pool, rifter()).await;
    sqlx::query("UPDATE type_dogma_attributes SET updated_at = '2020-01-01'")
        .execute(&pool)
        .await
        .unwrap();

    assert_eq!(esi_says(&pool, rifter()).await, Outcome::Unchanged);

    let newest: NaiveDateTime =
        sqlx::query_scalar("SELECT max(updated_at) FROM type_dogma_attributes")
            .fetch_one(&pool)
            .await
            .unwrap();
    assert_eq!(newest, "2020-01-01T00:00:00".parse().unwrap());
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "types",
        "dogma_attributes",
        "dogma_effects",
        "type_dogma_attributes",
        "type_dogma_effects"
    )
)]
async fn changed_values_are_updated(pool: PgPool) {
    seed(&pool).await;
    esi_says(&pool, rifter()).await;
    let mut patched = rifter();
    patched["dogma_attributes"][1]["value"] = json!(400.0);
    patched["dogma_effects"][0]["is_default"] = json!(false);

    assert_eq!(esi_says(&pool, patched).await, Outcome::Updated);

    assert_eq!(attributes(&pool, ID).await, [(9, 350.0), (37, 400.0)]);
    assert_eq!(effects(&pool, ID).await, [(11, false)]);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "types",
        "dogma_attributes",
        "dogma_effects",
        "type_dogma_attributes",
        "type_dogma_effects"
    )
)]
async fn what_esi_drops_is_deleted_for_this_type_only(pool: PgPool) {
    seed(&pool).await;
    esi_says(&pool, rifter()).await;
    let patched = json!({
        "type_id": ID, "name": "Rifter",
        "dogma_attributes": [{ "attribute_id": 37, "value": 365.0 }],
        "dogma_effects": [{ "effect_id": 12, "is_default": false }]
    });

    assert_eq!(esi_says(&pool, patched).await, Outcome::Updated);

    assert_eq!(attributes(&pool, ID).await, [(37, 365.0)]);
    assert_eq!(effects(&pool, ID).await, [(12, false)]);
    assert_eq!(attributes(&pool, 588).await, [(9, 1.0)]);
    assert_eq!(effects(&pool, 588).await, [(11, false)]);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "types",
        "dogma_attributes",
        "dogma_effects",
        "type_dogma_attributes",
        "type_dogma_effects"
    )
)]
async fn a_type_esi_lists_no_dogma_for_loses_its_rows(pool: PgPool) {
    seed(&pool).await;
    esi_says(&pool, rifter()).await;

    assert_eq!(
        esi_says(&pool, json!({ "type_id": ID, "name": "Rifter" })).await,
        Outcome::Updated
    );

    assert!(attributes(&pool, ID).await.is_empty());
    assert!(effects(&pool, ID).await.is_empty());
    assert_eq!(attributes(&pool, 588).await, [(9, 1.0)]);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "types",
        "dogma_attributes",
        "dogma_effects",
        "type_dogma_attributes",
        "type_dogma_effects"
    )
)]
async fn unknown_ids_are_skipped_and_reported(pool: PgPool) {
    seed(&pool).await;
    let dogma: TypeDogma = serde_json::from_value(json!({
        "type_id": ID,
        "dogma_attributes": [
            { "attribute_id": 9999, "value": 1.0 },
            { "attribute_id": 9, "value": 350.0 }
        ],
        "dogma_effects": [{ "effect_id": 8888, "is_default": false }]
    }))
    .unwrap();

    let synced = sync(&pool, ID, &dogma).await.unwrap();

    assert_eq!(synced.changed, 1);
    assert_eq!(synced.unknown_attributes, [9999]);
    assert_eq!(synced.unknown_effects, [8888]);
    assert_eq!(attributes(&pool, ID).await, [(9, 350.0)]);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "types",
        "dogma_attributes",
        "dogma_effects",
        "type_dogma_attributes",
        "type_dogma_effects"
    )
)]
async fn a_repeated_id_is_written_once(pool: PgPool) {
    seed(&pool).await;
    let body = json!({
        "type_id": ID, "name": "Rifter",
        "dogma_attributes": [
            { "attribute_id": 9, "value": 350.0 },
            { "attribute_id": 9, "value": 350.0 }
        ]
    });

    assert_eq!(esi_says(&pool, body).await, Outcome::Updated);

    assert_eq!(attributes(&pool, ID).await, [(9, 350.0)]);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "types",
        "dogma_attributes",
        "dogma_effects",
        "type_dogma_attributes",
        "type_dogma_effects"
    )
)]
async fn an_unknown_type_makes_no_request(pool: PgPool) {
    seed(&pool).await;
    let response = ResponseTemplate::new(200).set_body_json(rifter());

    let outcome = handle(&pool, 999, response, 0).await.unwrap();

    assert_eq!(outcome, Outcome::Unchanged);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "types",
        "dogma_attributes",
        "dogma_effects",
        "type_dogma_attributes",
        "type_dogma_effects"
    )
)]
async fn an_esi_error_keeps_the_rows(pool: PgPool) {
    seed(&pool).await;
    esi_says(&pool, rifter()).await;

    assert!(handle(&pool, ID, ResponseTemplate::new(500), 1)
        .await
        .is_err());

    assert_eq!(attributes(&pool, ID).await, [(9, 350.0), (37, 365.0)]);
    assert_eq!(effects(&pool, ID).await, [(11, true)]);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        "types",
        "dogma_attributes",
        "dogma_effects",
        "type_dogma_attributes",
        "type_dogma_effects"
    )
)]
async fn an_answer_that_is_not_a_type_keeps_the_rows(pool: PgPool) {
    seed(&pool).await;
    esi_says(&pool, rifter()).await;

    let response = ResponseTemplate::new(200).set_body_json(json!({}));
    assert!(handle(&pool, ID, response, 1).await.is_err());

    assert_eq!(attributes(&pool, ID).await, [(9, 350.0), (37, 365.0)]);
}

/// Deliveries that disagree would each delete the row the other one writes.
#[sqlx::test(
    migrations = false,
    fixtures(
        "types",
        "dogma_attributes",
        "dogma_effects",
        "type_dogma_attributes",
        "type_dogma_effects"
    )
)]
async fn concurrent_deliveries_do_not_deadlock(pool: PgPool) {
    seed(&pool).await;
    let only = |id: i32| -> TypeDogma {
        serde_json::from_value(json!({
            "type_id": ID,
            "dogma_attributes": [{ "attribute_id": id, "value": 1.0 }]
        }))
        .unwrap()
    };
    let both: TypeDogma = serde_json::from_value(rifter()).unwrap();
    let (nine, thirty_seven) = (only(9), only(37));

    for _ in 0..50 {
        sync(&pool, ID, &both).await.unwrap();
        let (a, b) = futures_util::join!(sync(&pool, ID, &nine), sync(&pool, ID, &thirty_seven));
        a.unwrap();
        b.unwrap();
        assert_eq!(attributes(&pool, ID).await.len(), 1);
    }
}
