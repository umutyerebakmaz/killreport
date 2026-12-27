//! `handle` against a mock ESI and a real PostgreSQL. `sqlx::test` creates
//! a throwaway database per test from `DATABASE_URL`'s server; the database
//! `DATABASE_URL` names is never touched.

use runner::Outcome;
use serde_json::{json, Value};
use sqlx::PgPool;
use worker_constellations::ConstellationWorker;

use crate::support::{deliver, execute, rows, Esi, Recorder};

const PATH: &str = "/universe/constellations/20000020/";
const SEED: &str = "INSERT INTO regions (region_id, name) VALUES (10000002, 'The Forge')";

/// `y` is a value `serde_json` reads one bit off without `float_roundtrip`.
fn sample() -> Value {
    json!({ "constellation_id": 20000020, "name": "Kimotoro", "position": { "x": -134996400468185440.0, "y": -264756931276698020.0, "z": 103325617317521340.0 }, "region_id": 10000002, "systems": [30000142] })
}

fn full_row() -> Value {
    json!({ "constellation_id": 20000020, "name": "Kimotoro", "region_id": 10000002, "position_x": -134996400468185440i64, "position_y": -264756931276698020i64, "position_z": 103325617317521340i64 })
}

/// The message is a bare integer.
async fn handle(pool: &PgPool, esi: Esi) -> anyhow::Result<Outcome> {
    let worker = ConstellationWorker {
        pool: pool.clone(),
        esi: esi.client(),
    };
    deliver(&worker, &json!(20000020), &Recorder::default()).await
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn inserts_updates_and_leaves_alone(pool: PgPool) {
    execute(&pool, SEED).await;

    let created = handle(&pool, Esi::finds(PATH, &sample()).await).await;
    assert_eq!(created.unwrap(), Outcome::Created);
    assert_eq!(rows(&pool, "constellations").await, [full_row()]);

    let again = handle(&pool, Esi::finds(PATH, &sample()).await).await;
    assert_eq!(again.unwrap(), Outcome::Unchanged);

    // One column at a time: each has to be enough to trigger the write.
    for change in [
        "name = 'Old'",
        "region_id = NULL",
        "position_x = NULL",
        "position_y = NULL",
        "position_z = NULL",
    ] {
        execute(&pool, &format!("UPDATE constellations SET {change}")).await;
        let updated = handle(&pool, Esi::finds(PATH, &sample()).await).await;
        assert_eq!(updated.unwrap(), Outcome::Updated, "{change}");
        assert_eq!(
            rows(&pool, "constellations").await,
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
async fn an_error_or_a_nameless_answer_changes_nothing(pool: PgPool) {
    execute(&pool, SEED).await;
    for status in [404, 500] {
        assert!(handle(&pool, Esi::fails(PATH, status).await).await.is_err());
        assert!(rows(&pool, "constellations").await.is_empty());
    }

    handle(&pool, Esi::finds(PATH, &sample()).await)
        .await
        .unwrap();
    let nameless = handle(&pool, Esi::finds(PATH, &json!({})).await).await;
    assert!(nameless.is_err());
    assert_eq!(rows(&pool, "constellations").await, [full_row()]);
}
