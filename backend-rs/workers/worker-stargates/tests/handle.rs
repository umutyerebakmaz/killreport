//! `handle_body` against a mock ESI and a real PostgreSQL. `sqlx::test`
//! creates a throwaway database per test from `DATABASE_URL`'s server; the
//! database `DATABASE_URL` names is never touched.

use runner::Outcome;
use serde_json::{json, Value};
use sqlx::PgPool;
use worker_stargates::StargateWorker;

use crate::support::{deliver, execute, rows, seed_systems, Esi, Recorder};

const PATH: &str = "/universe/stargates/50001248/";

fn message() -> Value {
    json!({
        "queuedAt": "2026-12-27T10:00:00.000Z",
        "source": "test",
        "stargateId": 50001248,
        "solarSystemId": 30000142
    })
}

/// ESI's real answer.
fn sample() -> Value {
    json!({
        "destination": {
            "stargate_id": 50000802,
            "system_id": 30000140
        },
        "name": "Stargate (Maurasi)",
        "position": {
            "x": -4067658424320.0,
            "y": -710585180160.0,
            "z": -3956625039360.0
        },
        "stargate_id": 50001248,
        "system_id": 30000142,
        "type_id": 16
    })
}

fn full_row() -> Value {
    json!({
        "stargate_id": 50001248,
        "name": "Stargate (Maurasi)",
        "solar_system_id": 30000142,
        "destination_system_id": 30000140,
        "destination_stargate_id": 50000802,
        "type_id": 16,
        "position_x": -4067658424320i64,
        "position_y": -710585180160i64,
        "position_z": -3956625039360i64
    })
}

/// What the message alone knows.
fn nameless_row() -> Value {
    json!({
        "stargate_id": 50001248,
        "name": null,
        "solar_system_id": 30000142,
        "destination_system_id": null,
        "destination_stargate_id": null,
        "type_id": null,
        "position_x": null,
        "position_y": null,
        "position_z": null
    })
}

async fn handle(pool: &PgPool, esi: Esi) -> anyhow::Result<Outcome> {
    let worker = StargateWorker {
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
    assert_eq!(rows(&pool, "stargates").await, [full_row()]);

    let again = handle(&pool, Esi::finds(PATH, &sample()).await).await;
    assert_eq!(again.unwrap(), Outcome::Unchanged);

    // One column at a time: each has to be enough to trigger the write.
    for change in [
        "solar_system_id = 30000140",
        "name = NULL",
        "destination_system_id = NULL",
        "destination_stargate_id = NULL",
        "type_id = NULL",
        "position_x = NULL",
        "position_y = NULL",
        "position_z = NULL",
    ] {
        execute(&pool, &format!("UPDATE stargates SET {change}")).await;
        let updated = handle(&pool, Esi::finds(PATH, &sample()).await).await;
        assert_eq!(updated.unwrap(), Outcome::Updated, "{change}");
        assert_eq!(rows(&pool, "stargates").await, [full_row()], "{change}");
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
    assert_eq!(rows(&pool, "stargates").await, [full_row()]);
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
    assert_eq!(rows(&pool, "stargates").await, [nameless_row()]);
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
    assert_eq!(rows(&pool, "stargates").await, [full_row()]);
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
    assert!(rows(&pool, "stargates").await.is_empty());

    handle(&pool, Esi::finds(PATH, &sample()).await)
        .await
        .unwrap();
    let nameless = handle(&pool, Esi::finds(PATH, &json!({})).await).await;
    assert!(nameless.is_err());
    assert_eq!(rows(&pool, "stargates").await, [full_row()]);
}
