//! `inspect` against a real PostgreSQL. `sqlx::test` creates a throwaway
//! database per test from `DATABASE_URL`'s server; the database
//! `DATABASE_URL` names is never touched.

use doctor_topology::{inspect, Count};
use sqlx::PgPool;

fn pairs(counts: &[Count]) -> Vec<(&str, i64)> {
    counts.iter().map(|c| (c.name.as_str(), c.count)).collect()
}

/// A different number of gaps per check, so a query reading the wrong table
/// or column cannot pass, next to rows that are whole or carry no reference.
const SEED: &str = "
    INSERT INTO regions (region_id, name) VALUES (10000002, 'The Forge');
    INSERT INTO constellations (constellation_id, name, region_id)
    VALUES (20000020, 'Kimotoro', 10000002);
    INSERT INTO solar_systems (system_id, name, constellation_id)
    SELECT 30000000 + n, 'System ' || n, 20000020 FROM generate_series(1, 9) n;
    INSERT INTO types (id, name, group_id, updated_at) VALUES (11, 'Known', 1, now());
    INSERT INTO corporations (id, name, ticker, member_count, ceo_id, creator_id, tax_rate, updated_at)
    VALUES (1000035, 'Caldari Navy', 'CN', 1, 1, 1, 0, now());
    INSERT INTO races (id, name, updated_at) VALUES (1, 'Caldari', now());

    -- 1 orphan type, 2 unnamed
    INSERT INTO planets (planet_id, name, solar_system_id, type_id)
    VALUES (1, 'P1', 30000001, 11), (2, NULL, 30000001, NULL), (3, NULL, 30000001, 999);
    -- 2 orphan types, 1 unnamed
    INSERT INTO stars (star_id, name, solar_system_id, type_id)
    VALUES (1, 'S1', 30000001, 11), (2, 'S2', 30000002, 999), (3, NULL, 30000003, 999);
    -- 3 orphan types, 4 without a destination, 3 unnamed
    INSERT INTO stargates (stargate_id, name, solar_system_id, destination_system_id, type_id)
    VALUES (1, 'G1', 30000001, 30000002, 11), (2, 'G2', 30000001, NULL, 11),
           (3, NULL, 30000001, NULL, 999), (4, NULL, 30000001, NULL, 999),
           (5, NULL, 30000001, NULL, 999);
    -- 4 orphan types, 5 orphan owners, 6 orphan races, 4 unnamed
    INSERT INTO stations (station_id, name, solar_system_id, type_id, owner_corporation_id, race_id)
    VALUES (1, 'T1', 30000001, 11, 1000035, 1), (2, 'T2', 30000001, NULL, NULL, NULL),
           (3, 'T3', 30000001, 999, 5, 9), (4, 'T4', 30000001, 999, 5, 9),
           (5, NULL, 30000001, 999, 5, 9), (6, NULL, 30000001, 999, 5, 9),
           (7, NULL, 30000001, 11, 5, 9), (8, NULL, 30000001, 11, 1000035, 9);
    -- 5 and 6 unnamed
    INSERT INTO moons (moon_id, name, solar_system_id, planet_id)
    SELECT n, CASE WHEN n > 5 THEN 'M' END, 30000001, 1 FROM generate_series(1, 7) n;
    INSERT INTO asteroid_belts (asteroid_belt_id, name, solar_system_id, planet_id)
    SELECT n, CASE WHEN n > 6 THEN 'B' END, 30000001, 1 FROM generate_series(1, 7) n;
";

macro_rules! db_test {
    ($name:ident, $pool:ident, $body:block) => {
        #[sqlx::test(
            migrations = false,
            fixtures(
                path = "../../../crates/universe-topology/tests/fixtures",
                scripts("universe")
            ),
            fixtures(
                path = "../../../crates/entity-info/tests/fixtures",
                scripts("types", "corporations")
            ),
            fixtures(path = "../../worker-races/tests/fixtures", scripts("races"))
        )]
        async fn $name($pool: PgPool) $body
    };
}

db_test!(counts_every_gap_under_its_own_name, pool, {
    sqlx::raw_sql(SEED).execute(&pool).await.unwrap();

    let report = inspect(&pool).await.unwrap();

    assert_eq!(
        pairs(&report.references),
        [
            ("planets.type_id", 1),
            ("stars.type_id", 2),
            ("stargates.type_id", 3),
            ("stations.type_id", 4),
            ("stations.owner_corporation_id", 5),
            ("stations.race_id", 6),
            ("stargates.unresolved_destination", 4),
        ]
    );
    assert_eq!(
        pairs(&report.unnamed),
        [
            ("stars", 1),
            ("planets", 2),
            ("moons", 5),
            ("asteroid_belts", 6),
            ("stargates", 3),
            ("stations", 4),
        ]
    );
});

db_test!(empty_tables_are_a_clean_report, pool, {
    let report = inspect(&pool).await.unwrap();

    assert_eq!(report.references.len(), 7);
    assert_eq!(report.unnamed.len(), 6);
    let total: i64 = report
        .references
        .iter()
        .chain(&report.unnamed)
        .map(|c| c.count)
        .sum();
    assert_eq!(total, 0);
});
