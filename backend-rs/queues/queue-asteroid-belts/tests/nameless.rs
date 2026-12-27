//! Which rows get queued again. `sqlx::test` creates a throwaway database
//! per test from `DATABASE_URL`'s server; the database `DATABASE_URL` names
//! is never touched.

use queue_asteroid_belts::nameless;
use sqlx::PgPool;
use universe_topology::AsteroidBeltMessage;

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
         INSERT INTO planets (planet_id, solar_system_id) VALUES (40009082, 30000142);
         INSERT INTO asteroid_belts (asteroid_belt_id, name, solar_system_id, planet_id, orbit_index)
         VALUES (12, NULL, 30000142, 40009082, 3),
                (11, 'Named', 30000142, 40009082, 2),
                (10, NULL, 30000142, 40009082, NULL);",
    )
    .execute(&pool)
    .await
    .unwrap();

    let found = nameless(&pool).await.unwrap();
    assert!(found
        .iter()
        .all(|m| m.envelope.source == "queue-asteroid-belts"));
    let fields =
        |m: &AsteroidBeltMessage| (m.belt_id, m.solar_system_id, m.planet_id, m.orbit_index);
    assert_eq!(
        found.iter().map(fields).collect::<Vec<_>>(),
        [(10, 30000142, 40009082, 0), (12, 30000142, 40009082, 3)]
    );
}
