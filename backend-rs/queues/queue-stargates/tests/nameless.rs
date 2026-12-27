//! Which rows get queued again. `sqlx::test` creates a throwaway database
//! per test from `DATABASE_URL`'s server; the database `DATABASE_URL` names
//! is never touched.

use queue_stargates::nameless;
use sqlx::PgPool;
use universe_topology::StargateMessage;

#[sqlx::test(
    migrations = false,
    fixtures(
        path = "../../../crates/universe-topology/tests/fixtures",
        scripts("universe")
    )
)]
async fn only_nameless_rows_in_id_order(pool: PgPool) {
    sqlx::raw_sql(
        "INSERT INTO solar_systems (system_id, name)
         VALUES (30000140, 'Maurasi'), (30000142, 'Jita'), (30000144, 'Perimeter');
         INSERT INTO stargates (stargate_id, name, solar_system_id)
         VALUES (12, NULL, 30000144),
                (11, 'Named', 30000140),
                (10, NULL, 30000142);",
    )
    .execute(&pool)
    .await
    .unwrap();

    let found = nameless(&pool).await.unwrap();
    assert!(found.iter().all(|m| m.envelope.source == "queue-stargates"));
    let fields = |m: &StargateMessage| (m.stargate_id, m.solar_system_id);
    assert_eq!(
        found.iter().map(fields).collect::<Vec<_>>(),
        [(10, 30000142), (12, 30000144)]
    );
}
