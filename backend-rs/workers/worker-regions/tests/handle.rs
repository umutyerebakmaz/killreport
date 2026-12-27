//! `handle` against a mock ESI and a real PostgreSQL. `sqlx::test` creates
//! a throwaway database per test from `DATABASE_URL`'s server; the database
//! `DATABASE_URL` names is never touched.

use runner::Outcome;
use serde_json::{json, Value};
use sqlx::PgPool;
use worker_regions::RegionWorker;

use crate::support::{deliver, execute, rows, Esi, Recorder};

const PATH: &str = "/universe/regions/10000002/";
const SEED: &str = "SELECT 1";

fn sample() -> Value {
    json!({ "region_id": 10000002, "name": "The Forge", "description": "Greater", "constellations": [20000017] })
}

fn full_row() -> Value {
    json!({ "region_id": 10000002, "name": "The Forge", "description": "Greater" })
}

/// The message is a bare integer.
async fn handle(pool: &PgPool, esi: Esi) -> anyhow::Result<Outcome> {
    let worker = RegionWorker {
        pool: pool.clone(),
        esi: esi.client(),
    };
    deliver(&worker, &json!(10000002), &Recorder::default()).await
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
    assert_eq!(rows(&pool, "regions").await, [full_row()]);

    let again = handle(&pool, Esi::finds(PATH, &sample()).await).await;
    assert_eq!(again.unwrap(), Outcome::Unchanged);

    // One column at a time: each has to be enough to trigger the write.
    for change in ["name = 'Old'", "description = NULL"] {
        execute(&pool, &format!("UPDATE regions SET {change}")).await;
        let updated = handle(&pool, Esi::finds(PATH, &sample()).await).await;
        assert_eq!(updated.unwrap(), Outcome::Updated, "{change}");
        assert_eq!(rows(&pool, "regions").await, [full_row()], "{change}");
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
        assert!(rows(&pool, "regions").await.is_empty());
    }

    handle(&pool, Esi::finds(PATH, &sample()).await)
        .await
        .unwrap();
    let nameless = handle(&pool, Esi::finds(PATH, &json!({})).await).await;
    assert!(nameless.is_err());
    assert_eq!(rows(&pool, "regions").await, [full_row()]);
}

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn an_empty_or_absent_description_is_null(pool: PgPool) {
    for body in [
        json!({ "name": "A-R00001" }),
        json!({ "name": "A-R00001", "description": "" }),
    ] {
        handle(&pool, Esi::finds(PATH, &body).await).await.unwrap();
        assert_eq!(
            rows(&pool, "regions").await,
            [json!({ "region_id": 10000002, "name": "A-R00001", "description": null })]
        );
    }
}
