//! `handle_body` against a mock ESI and a real PostgreSQL. `sqlx::test`
//! creates a throwaway database per test from `DATABASE_URL`'s server; the
//! database `DATABASE_URL` names is never touched.

use runner::Outcome;
use serde_json::{json, Value};
use sqlx::PgPool;
use worker_stations::StationWorker;

use crate::support::{deliver, execute, rows, seed_systems, Esi, Recorder};

const PATH: &str = "/universe/stations/60003760/";

fn message() -> Value {
    json!({
        "queuedAt": "2026-12-27T10:00:00.000Z",
        "source": "test",
        "stationId": 60003760,
        "solarSystemId": 30000142
    })
}

/// ESI's real answer.
fn sample() -> Value {
    json!({
        "max_dockable_ship_volume": 50000000,
        "name": "Jita IV - Moon 4 - Caldari Navy Assembly Plant",
        "office_rental_cost": 4094168803i64,
        "owner": 1000035,
        "position": {
            "x": -107303362560.0,
            "y": -18744975360.0,
            "z": 436489052160.0
        },
        "race_id": 1,
        "reprocessing_efficiency": 0.5,
        "reprocessing_stations_take": 0.05,
        "services": [
            "market",
            "cloning"
        ],
        "station_id": 60003760,
        "system_id": 30000142,
        "type_id": 52678
    })
}

fn full_row() -> Value {
    json!({
        "station_id": 60003760,
        "name": "Jita IV - Moon 4 - Caldari Navy Assembly Plant",
        "solar_system_id": 30000142,
        "type_id": 52678,
        "owner_corporation_id": 1000035,
        "race_id": 1,
        "reprocessing_efficiency": 0.5,
        "reprocessing_stations_take": 0.05,
        "office_rental_cost": 4094168803i64,
        "max_dockable_ship_volume": 50000000,
        "services": [
            "market",
            "cloning"
        ],
        "position_x": -107303362560i64,
        "position_y": -18744975360i64,
        "position_z": 436489052160i64
    })
}

/// What the message alone knows.
fn nameless_row() -> Value {
    json!({
        "station_id": 60003760,
        "name": null,
        "solar_system_id": 30000142,
        "type_id": null,
        "owner_corporation_id": null,
        "race_id": null,
        "reprocessing_efficiency": null,
        "reprocessing_stations_take": null,
        "office_rental_cost": null,
        "max_dockable_ship_volume": null,
        "services": [],
        "position_x": null,
        "position_y": null,
        "position_z": null
    })
}

async fn handle(pool: &PgPool, esi: Esi) -> anyhow::Result<Outcome> {
    let worker = StationWorker {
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
    assert_eq!(rows(&pool, "stations").await, [full_row()]);

    let again = handle(&pool, Esi::finds(PATH, &sample()).await).await;
    assert_eq!(again.unwrap(), Outcome::Unchanged);

    // One column at a time: each has to be enough to trigger the write.
    for change in [
        "solar_system_id = 30000140",
        "name = NULL",
        "type_id = NULL",
        "owner_corporation_id = NULL",
        "race_id = NULL",
        "services = NULL",
        "reprocessing_efficiency = NULL",
        "reprocessing_stations_take = NULL",
        "office_rental_cost = NULL",
        "max_dockable_ship_volume = NULL",
        "position_x = NULL",
        "position_y = NULL",
        "position_z = NULL",
    ] {
        execute(&pool, &format!("UPDATE stations SET {change}")).await;
        let updated = handle(&pool, Esi::finds(PATH, &sample()).await).await;
        assert_eq!(updated.unwrap(), Outcome::Updated, "{change}");
        assert_eq!(rows(&pool, "stations").await, [full_row()], "{change}");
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
    assert_eq!(rows(&pool, "stations").await, [full_row()]);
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
    assert_eq!(rows(&pool, "stations").await, [nameless_row()]);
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
    assert_eq!(rows(&pool, "stations").await, [full_row()]);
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
    assert!(rows(&pool, "stations").await.is_empty());

    handle(&pool, Esi::finds(PATH, &sample()).await)
        .await
        .unwrap();
    let nameless = handle(&pool, Esi::finds(PATH, &json!({})).await).await;
    assert!(nameless.is_err());
    assert_eq!(rows(&pool, "stations").await, [full_row()]);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn absent_services_are_an_empty_list(pool: PgPool) {
    seed_systems(&pool).await;
    let body = json!({ "name": "Bare" });
    handle(&pool, Esi::finds(PATH, &body).await).await.unwrap();

    let mut expected = nameless_row();
    expected["name"] = json!("Bare");
    assert_eq!(rows(&pool, "stations").await, [expected]);
}
