//! `handle` against a mock ESI, a recording publisher and a real PostgreSQL.
//! `sqlx::test` creates a throwaway database per test from `DATABASE_URL`'s
//! server; the database `DATABASE_URL` names is never touched.

use runner::{Outcome, PublisherLost, Row, Totals, Worker};
use serde_json::{json, Value};
use sqlx::PgPool;
use worker_solar_systems::SolarSystemWorker;

use crate::support::{deliver, execute, rows, Esi, Recorder};

const PATH: &str = "/universe/systems/30000142/";
const SEED: &str = "INSERT INTO constellations (constellation_id, name)
                    VALUES (20000020, 'Kimotoro'), (21000324, 'Wormholes')";

/// Jita, with fewer children than it has and one belt it does not have.
fn jita() -> Value {
    json!({
        "constellation_id": 20000020,
        "name": "Jita",
        "planets": [
            { "planet_id": 40009077 },
            { "moons": [40009083, 40009084], "asteroid_belts": [40009085], "planet_id": 40009082 }
        ],
        "position": { "x": -129064861735000000.0, "y": 60755306910000000.0, "z": 117469227060000000.0 },
        "security_class": "B",
        "security_status": 0.9459131360054016,
        "star_id": 40009076,
        "stargates": [50001248, 50001249],
        "stations": [60003760],
        "system_id": 30000142
    })
}

fn jita_row() -> Value {
    json!({
        "system_id": 30000142,
        "name": "Jita",
        "constellation_id": 20000020,
        "security_status": 0.9459131360054016,
        "security_class": "B",
        "star_id": 40009076,
        "position_x": -129064861735000000i64,
        "position_y": 60755306910000000i64,
        "position_z": 117469227060000000i64,
        "position_2d_x": null,
        "position_2d_y": null
    })
}

async fn handle(pool: &PgPool, esi: Esi, publisher: &Recorder) -> anyhow::Result<Outcome> {
    let worker = SolarSystemWorker {
        pool: pool.clone(),
        esi: esi.client(),
    };
    deliver(&worker, &json!(30000142), publisher).await
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn publishes_to_four_queues(pool: PgPool) {
    execute(&pool, SEED).await;
    let publisher = Recorder::default();
    let outcome = handle(&pool, Esi::finds(PATH, &jita()).await, &publisher).await;
    assert_eq!(
        outcome.unwrap(),
        Outcome::Chained {
            row: Row::Created,
            queued: 6
        }
    );
    assert_eq!(rows(&pool, "solar_systems").await, [jita_row()]);

    let source = "worker-solar-systems";
    assert_eq!(
        publisher.sent("esi_stars_queue"),
        [json!({ "source": source, "starId": 40009076, "solarSystemId": 30000142 })]
    );
    assert_eq!(
        publisher.sent("esi_stargates_queue"),
        [
            json!({ "source": source, "stargateId": 50001248, "solarSystemId": 30000142 }),
            json!({ "source": source, "stargateId": 50001249, "solarSystemId": 30000142 }),
        ]
    );
    assert_eq!(
        publisher.sent("esi_stations_queue"),
        [json!({ "source": source, "stationId": 60003760, "solarSystemId": 30000142 })]
    );
    assert_eq!(
        publisher.sent("esi_planets_queue"),
        [
            json!({
                "source": source, "planetId": 40009077, "solarSystemId": 30000142,
                "orbitIndex": 1, "moonIds": [], "asteroidBeltIds": []
            }),
            json!({
                "source": source, "planetId": 40009082, "solarSystemId": 30000142,
                "orbitIndex": 2, "moonIds": [40009083, 40009084], "asteroidBeltIds": [40009085]
            }),
        ]
    );
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn absent_keys_are_null_and_publish_nothing(pool: PgPool) {
    let publisher = Recorder::default();
    let body = json!({ "name": "Bare", "system_id": 30000142 });
    let outcome = handle(&pool, Esi::finds(PATH, &body).await, &publisher).await;
    assert_eq!(
        outcome.unwrap(),
        Outcome::Chained {
            row: Row::Created,
            queued: 0
        }
    );
    assert_eq!(publisher.count(), 0);
    let row = &rows(&pool, "solar_systems").await[0];
    for column in [
        "constellation_id",
        "security_status",
        "security_class",
        "star_id",
        "position_x",
    ] {
        assert_eq!(row[column], Value::Null, "{column}");
    }
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn the_2d_position_survives_an_update(pool: PgPool) {
    execute(&pool, SEED).await;
    execute(
        &pool,
        "INSERT INTO solar_systems (system_id, name, position_2d_x, position_2d_y)
         VALUES (30000142, 'Old', 1.5, 2.5)",
    )
    .await;
    let outcome = handle(&pool, Esi::finds(PATH, &jita()).await, &Recorder::default()).await;
    assert_eq!(
        outcome.unwrap(),
        Outcome::Chained {
            row: Row::Updated,
            queued: 6
        }
    );
    let mut expected = jita_row();
    expected["position_2d_x"] = json!(1.5);
    expected["position_2d_y"] = json!(2.5);
    assert_eq!(rows(&pool, "solar_systems").await, [expected]);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn an_unchanged_system_still_publishes(pool: PgPool) {
    execute(&pool, SEED).await;
    let publisher = Recorder::default();
    for row in [Row::Created, Row::Unchanged] {
        let outcome = handle(&pool, Esi::finds(PATH, &jita()).await, &publisher).await;
        assert_eq!(outcome.unwrap(), Outcome::Chained { row, queued: 6 });
    }
    assert_eq!(publisher.count(), 12);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn any_changed_column_is_refreshed(pool: PgPool) {
    execute(&pool, SEED).await;
    let publisher = Recorder::default();
    let esi = Esi::finds(PATH, &jita()).await;
    handle(&pool, esi, &publisher).await.unwrap();
    for change in [
        "name = 'Old'",
        "constellation_id = NULL",
        "security_status = NULL",
        "security_class = NULL",
        "star_id = NULL",
        "position_x = NULL",
        "position_y = NULL",
        "position_z = NULL",
    ] {
        execute(&pool, &format!("UPDATE solar_systems SET {change}")).await;
        let esi = Esi::finds(PATH, &jita()).await;
        let row = Row::Updated;
        assert_eq!(
            handle(&pool, esi, &publisher).await.unwrap(),
            Outcome::Chained { row, queued: 6 },
            "{change}"
        );
        assert_eq!(rows(&pool, "solar_systems").await, [jita_row()]);
    }
}

/// `PublisherLost` is what leaves the message unacked for redelivery.
#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn a_lost_publisher_is_reported(pool: PgPool) {
    execute(&pool, SEED).await;
    let publisher = Recorder::losing("esi_planets_queue");
    let error = handle(&pool, Esi::finds(PATH, &jita()).await, &publisher)
        .await
        .unwrap_err();
    assert!(error.downcast_ref::<PublisherLost>().is_some(), "{error:#}");
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn an_error_or_a_nameless_answer_changes_nothing(pool: PgPool) {
    execute(&pool, SEED).await;
    let publisher = Recorder::default();
    for status in [404, 500] {
        assert!(handle(&pool, Esi::fails(PATH, status).await, &publisher)
            .await
            .is_err());
    }
    assert!(
        handle(&pool, Esi::finds(PATH, &json!({})).await, &publisher)
            .await
            .is_err()
    );
    assert!(rows(&pool, "solar_systems").await.is_empty());
    assert_eq!(publisher.count(), 0);
}

#[test]
fn the_summary_names_the_queued_messages() {
    assert_eq!(
        SolarSystemWorker::summary(&Totals::new()),
        "📊 final: 0 processed (0 created, 0 updated, 0 unchanged, 0 errors), 0 messages queued"
    );
}
