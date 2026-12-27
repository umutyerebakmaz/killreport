//! `handle_body` against a mock ESI and a real PostgreSQL. `sqlx::test`
//! creates a throwaway database per test from `DATABASE_URL`'s server; the
//! database `DATABASE_URL` names is never touched.

use runner::Outcome;
use serde_json::{json, Value};
use sqlx::PgPool;
use worker_stars::StarWorker;

use crate::support::{deliver, execute, rows, seed_systems, Esi, Recorder};

const PATH: &str = "/universe/stars/40009076/";

fn message() -> Value {
    json!({
        "queuedAt": "2026-12-27T10:00:00.000Z",
        "source": "test",
        "starId": 40009076,
        "solarSystemId": 30000142
    })
}

/// ESI's real answer.
fn sample() -> Value {
    json!({
        "age": 689215910,
        "luminosity": 1.6920000314712524,
        "name": "Jita - Star",
        "radius": 513100000,
        "solar_system_id": 30000142,
        "spectral_class": "F1 V",
        "temperature": 7305,
        "type_id": 3796
    })
}

fn full_row() -> Value {
    json!({
        "star_id": 40009076,
        "name": "Jita - Star",
        "solar_system_id": 30000142,
        "type_id": 3796,
        "spectral_class": "F1 V",
        "temperature": 7305,
        "radius": 513100000,
        "age": 689215910,
        "luminosity": 1.6920000314712524
    })
}

/// What the message alone knows.
fn nameless_row() -> Value {
    json!({
        "star_id": 40009076,
        "name": null,
        "solar_system_id": 30000142,
        "type_id": null,
        "spectral_class": null,
        "temperature": null,
        "radius": null,
        "age": null,
        "luminosity": null
    })
}

async fn handle(pool: &PgPool, esi: Esi) -> anyhow::Result<Outcome> {
    let worker = StarWorker {
        pool: pool.clone(),
        esi: esi.client(),
    };
    deliver(&worker, &message(), &Recorder::default()).await
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn inserts_updates_and_leaves_alone(pool: PgPool) {
    seed_systems(&pool).await;

    let created = handle(&pool, Esi::finds(PATH, &sample()).await).await;
    assert_eq!(created.unwrap(), Outcome::Created);
    assert_eq!(rows(&pool, "stars").await, [full_row()]);

    let again = handle(&pool, Esi::finds(PATH, &sample()).await).await;
    assert_eq!(again.unwrap(), Outcome::Unchanged);

    // One column at a time: each has to be enough to trigger the write.
    for change in [
        "solar_system_id = 30000140",
        "name = NULL",
        "type_id = NULL",
        "spectral_class = NULL",
        "temperature = NULL",
        "radius = NULL",
        "age = NULL",
        "luminosity = NULL",
    ] {
        execute(&pool, &format!("UPDATE stars SET {change}")).await;
        let updated = handle(&pool, Esi::finds(PATH, &sample()).await).await;
        assert_eq!(updated.unwrap(), Outcome::Updated, "{change}");
        assert_eq!(rows(&pool, "stars").await, [full_row()], "{change}");
    }
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn every_column_is_refreshed(pool: PgPool) {
    seed_systems(&pool).await;
    handle(&pool, Esi::fails(PATH, 404).await).await.unwrap();

    let updated = handle(&pool, Esi::finds(PATH, &sample()).await).await;
    assert_eq!(updated.unwrap(), Outcome::Updated);
    assert_eq!(rows(&pool, "stars").await, [full_row()]);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn not_found_writes_a_nameless_row(pool: PgPool) {
    seed_systems(&pool).await;

    let created = handle(&pool, Esi::fails(PATH, 404).await).await;
    assert_eq!(created.unwrap(), Outcome::Created);
    assert_eq!(rows(&pool, "stars").await, [nameless_row()]);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn not_found_keeps_what_the_row_had(pool: PgPool) {
    seed_systems(&pool).await;
    handle(&pool, Esi::finds(PATH, &sample()).await)
        .await
        .unwrap();

    let kept = handle(&pool, Esi::fails(PATH, 404).await).await;
    assert_eq!(kept.unwrap(), Outcome::Unchanged);
    assert_eq!(rows(&pool, "stars").await, [full_row()]);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn an_error_or_a_nameless_answer_changes_nothing(pool: PgPool) {
    seed_systems(&pool).await;
    assert!(handle(&pool, Esi::fails(PATH, 500).await).await.is_err());
    assert!(rows(&pool, "stars").await.is_empty());

    handle(&pool, Esi::finds(PATH, &sample()).await)
        .await
        .unwrap();
    let nameless = handle(&pool, Esi::finds(PATH, &json!({})).await).await;
    assert!(nameless.is_err());
    assert_eq!(rows(&pool, "stars").await, [full_row()]);
}
