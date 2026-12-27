//! `handle_body` against a mock ESI and a real PostgreSQL. `sqlx::test`
//! creates a throwaway database per test from `DATABASE_URL`'s server; the
//! database `DATABASE_URL` names is never touched.

use runner::Outcome;
use serde_json::{json, Value};
use sqlx::PgPool;
use worker_asteroid_belts::AsteroidBeltWorker;

use crate::support::{deliver, execute, rows, seed_planet, Esi, Recorder};

const PATH: &str = "/universe/asteroid_belts/40009084/";

fn message() -> Value {
    json!({
        "queuedAt": "2026-12-27T10:00:00.000Z",
        "source": "test",
        "beltId": 40009084,
        "solarSystemId": 30000142,
        "planetId": 40009082,
        "orbitIndex": 2
    })
}

/// ESI's real answer.
fn sample() -> Value {
    json!({
        "name": "Jita IV - Asteroid Belt 2",
        "position": {
            "x": -107312642157.0,
            "y": -18746459635.0,
            "z": 436850790914.0
        },
        "system_id": 30000142
    })
}

fn full_row() -> Value {
    json!({
        "asteroid_belt_id": 40009084,
        "name": "Jita IV - Asteroid Belt 2",
        "solar_system_id": 30000142,
        "planet_id": 40009082,
        "orbit_index": 2,
        "position_x": -107312642157i64,
        "position_y": -18746459635i64,
        "position_z": 436850790914i64
    })
}

/// What the message alone knows.
fn nameless_row() -> Value {
    json!({
        "asteroid_belt_id": 40009084,
        "name": null,
        "solar_system_id": 30000142,
        "planet_id": 40009082,
        "orbit_index": 2,
        "position_x": null,
        "position_y": null,
        "position_z": null
    })
}

async fn handle(pool: &PgPool, esi: Esi) -> anyhow::Result<Outcome> {
    let worker = AsteroidBeltWorker {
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
    seed_planet(&pool).await;

    let created = handle(&pool, Esi::finds(PATH, &sample()).await).await;
    assert_eq!(created.unwrap(), Outcome::Created);
    assert_eq!(rows(&pool, "asteroid_belts").await, [full_row()]);

    let again = handle(&pool, Esi::finds(PATH, &sample()).await).await;
    assert_eq!(again.unwrap(), Outcome::Unchanged);

    // One column at a time: each has to be enough to trigger the write.
    for change in [
        "name = NULL",
        "orbit_index = NULL",
        "position_x = NULL",
        "position_y = NULL",
        "position_z = NULL",
    ] {
        execute(&pool, &format!("UPDATE asteroid_belts SET {change}")).await;
        let updated = handle(&pool, Esi::finds(PATH, &sample()).await).await;
        assert_eq!(updated.unwrap(), Outcome::Updated, "{change}");
        assert_eq!(
            rows(&pool, "asteroid_belts").await,
            [full_row()],
            "{change}"
        );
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
    seed_planet(&pool).await;
    handle(&pool, Esi::fails(PATH, 404).await).await.unwrap();

    let updated = handle(&pool, Esi::finds(PATH, &sample()).await).await;
    assert_eq!(updated.unwrap(), Outcome::Updated);
    assert_eq!(rows(&pool, "asteroid_belts").await, [full_row()]);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn not_found_writes_a_nameless_row(pool: PgPool) {
    seed_planet(&pool).await;

    let created = handle(&pool, Esi::fails(PATH, 404).await).await;
    assert_eq!(created.unwrap(), Outcome::Created);
    assert_eq!(rows(&pool, "asteroid_belts").await, [nameless_row()]);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn not_found_keeps_what_the_row_had(pool: PgPool) {
    seed_planet(&pool).await;
    handle(&pool, Esi::finds(PATH, &sample()).await)
        .await
        .unwrap();

    let kept = handle(&pool, Esi::fails(PATH, 404).await).await;
    assert_eq!(kept.unwrap(), Outcome::Unchanged);
    assert_eq!(rows(&pool, "asteroid_belts").await, [full_row()]);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn an_error_or_a_nameless_answer_changes_nothing(pool: PgPool) {
    seed_planet(&pool).await;
    assert!(handle(&pool, Esi::fails(PATH, 500).await).await.is_err());
    assert!(rows(&pool, "asteroid_belts").await.is_empty());

    handle(&pool, Esi::finds(PATH, &sample()).await)
        .await
        .unwrap();
    let nameless = handle(&pool, Esi::finds(PATH, &json!({})).await).await;
    assert!(nameless.is_err());
    assert_eq!(rows(&pool, "asteroid_belts").await, [full_row()]);
}
