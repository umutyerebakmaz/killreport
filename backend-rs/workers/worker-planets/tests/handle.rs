//! `handle_body` against a mock ESI, a recording publisher and a real
//! PostgreSQL. `sqlx::test` creates a throwaway database per test from
//! `DATABASE_URL`'s server; the database `DATABASE_URL` names is never
//! touched.

use runner::{Outcome, PublisherLost, Row};
use serde_json::{json, Value};
use sqlx::PgPool;
use worker_planets::PlanetWorker;

use crate::support::{deliver, execute, rows, seed_systems, Esi, Recorder};

const PATH: &str = "/universe/planets/40009082/";

fn message() -> Value {
    json!({
        "queuedAt": "2026-12-27T10:00:00.000Z", "source": "worker-solar-systems",
        "planetId": 40009082, "solarSystemId": 30000142, "orbitIndex": 4,
        "moonIds": [40009083, 40009084], "asteroidBeltIds": [40009085]
    })
}

fn sample() -> Value {
    json!({
        "name": "Jita IV", "planet_id": 40009082, "system_id": 30000142, "type_id": 13,
        "position": { "x": -107354576606.0, "y": -18753785170.0, "z": 436797007078.0 }
    })
}

fn full_row() -> Value {
    json!({
        "planet_id": 40009082, "name": "Jita IV", "solar_system_id": 30000142, "type_id": 13,
        "orbit_index": 4, "position_x": -107354576606i64, "position_y": -18753785170i64,
        "position_z": 436797007078i64
    })
}

fn nameless_row() -> Value {
    json!({
        "planet_id": 40009082, "name": null, "solar_system_id": 30000142, "type_id": null,
        "orbit_index": 4, "position_x": null, "position_y": null, "position_z": null
    })
}

async fn handle(pool: &PgPool, esi: &Esi, publisher: &Recorder) -> anyhow::Result<Outcome> {
    let worker = PlanetWorker {
        pool: pool.clone(),
        esi: esi.client(),
    };
    deliver(&worker, &message(), publisher).await
}

fn chained(row: Row) -> Outcome {
    Outcome::Chained { row, queued: 3 }
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn writes_publishes_and_enriches(pool: PgPool) {
    seed_systems(&pool).await;
    let publisher = Recorder::default();
    let esi = Esi::finds(PATH, &sample()).await;
    assert_eq!(
        handle(&pool, &esi, &publisher).await.unwrap(),
        chained(Row::Created)
    );
    assert_eq!(rows(&pool, "planets").await, [full_row()]);
    let source = "worker-planets";
    assert_eq!(
        publisher.sent("esi_moons_queue"),
        [
            json!({ "source": source, "moonId": 40009083, "solarSystemId": 30000142,
                    "planetId": 40009082, "orbitIndex": 1 }),
            json!({ "source": source, "moonId": 40009084, "solarSystemId": 30000142,
                    "planetId": 40009082, "orbitIndex": 2 }),
        ]
    );
    assert_eq!(
        publisher.sent("esi_asteroid_belts_queue"),
        [
            json!({ "source": source, "beltId": 40009085, "solarSystemId": 30000142,
                 "planetId": 40009082, "orbitIndex": 1 })
        ]
    );

    assert_eq!(
        handle(&pool, &esi, &publisher).await.unwrap(),
        chained(Row::Unchanged)
    );
    // One column at a time: each has to be enough to trigger the write.
    for change in [
        "solar_system_id = 30000140",
        "orbit_index = 9",
        "name = NULL",
        "type_id = NULL",
        "position_x = NULL",
        "position_y = NULL",
        "position_z = NULL",
    ] {
        execute(&pool, &format!("UPDATE planets SET {change}")).await;
        assert_eq!(
            handle(&pool, &esi, &publisher).await.unwrap(),
            chained(Row::Updated),
            "{change}"
        );
        assert_eq!(rows(&pool, "planets").await, [full_row()]);
    }
}

/// Anything that fails at ESI costs a name, never the row or the chain.
#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn an_esi_failure_keeps_the_row_and_the_children(pool: PgPool) {
    seed_systems(&pool).await;
    let publisher = Recorder::default();
    let failed = handle(&pool, &Esi::fails(PATH, 500).await, &publisher).await;
    assert!(failed.is_err());
    assert_eq!(rows(&pool, "planets").await, [nameless_row()]);
    assert_eq!(publisher.count(), 3);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn not_found_is_done_and_keeps_the_name(pool: PgPool) {
    seed_systems(&pool).await;
    let publisher = Recorder::default();
    let missing = Esi::fails(PATH, 404).await;
    assert_eq!(
        handle(&pool, &missing, &publisher).await.unwrap(),
        chained(Row::Created)
    );
    assert_eq!(rows(&pool, "planets").await, [nameless_row()]);

    let found = Esi::finds(PATH, &sample()).await;
    handle(&pool, &found, &publisher).await.unwrap();
    assert_eq!(
        handle(&pool, &missing, &publisher).await.unwrap(),
        chained(Row::Unchanged)
    );
    assert_eq!(rows(&pool, "planets").await, [full_row()]);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn a_nameless_answer_keeps_the_name(pool: PgPool) {
    seed_systems(&pool).await;
    let publisher = Recorder::default();
    let found = Esi::finds(PATH, &sample()).await;
    handle(&pool, &found, &publisher).await.unwrap();
    let nameless = Esi::finds(PATH, &json!({})).await;
    assert!(handle(&pool, &nameless, &publisher).await.is_err());
    assert_eq!(rows(&pool, "planets").await, [full_row()]);
}

/// `PublisherLost` is what leaves the message unacked for redelivery.
#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn a_lost_publisher_stops_before_esi(pool: PgPool) {
    seed_systems(&pool).await;
    let esi = Esi::finds(PATH, &sample()).await;
    let publisher = Recorder::losing("esi_asteroid_belts_queue");
    let error = handle(&pool, &esi, &publisher).await.unwrap_err();
    assert!(error.downcast_ref::<PublisherLost>().is_some(), "{error:#}");
    assert_eq!(esi.requests().await, 0);
}
