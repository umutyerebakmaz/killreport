//! Which rows get queued again. `sqlx::test` creates a throwaway database
//! per test from `DATABASE_URL`'s server; the database `DATABASE_URL` names
//! is never touched.

use queue_planets::nameless;
use sqlx::PgPool;
use universe_topology::PlanetMessage;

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
         INSERT INTO planets (planet_id, name, solar_system_id, orbit_index)
         VALUES (12, NULL, 30000144, 3),
                (11, 'Named', 30000140, 2),
                (10, NULL, 30000142, NULL);
         INSERT INTO moons (moon_id, planet_id, solar_system_id, orbit_index)
         VALUES (50, 12, 30000144, 2);
         INSERT INTO asteroid_belts (asteroid_belt_id, planet_id, solar_system_id)
         VALUES (60, 12, 30000144);",
    )
    .execute(&pool)
    .await
    .unwrap();

    let found = nameless(&pool).await.unwrap();
    assert!(found.iter().all(|m| m.envelope.source == "queue-planets"));
    let fields = |m: &PlanetMessage| (m.planet_id, m.solar_system_id, m.orbit_index);
    assert_eq!(
        found.iter().map(fields).collect::<Vec<_>>(),
        [(10, 30000142, 0), (12, 30000144, 3)]
    );
    // Its moon and belt rows are already there: sending them again would only
    // renumber them.
    assert!(found
        .iter()
        .all(|m| m.moon_ids.is_empty() && m.asteroid_belt_ids.is_empty()));
}
