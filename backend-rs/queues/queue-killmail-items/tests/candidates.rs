//! `candidates` against a real PostgreSQL. `sqlx::test` creates a throwaway
//! database per test from `DATABASE_URL`'s server.

use queue_killmail_items::candidates;
use sqlx::PgPool;

async fn exec(pool: &PgPool, sql: &str) {
    sqlx::query(sql).execute(pool).await.unwrap();
}

/// A Rifter (group 25, ship), a cargo container (group 12) and ammo (group 83).
async fn seed(pool: &PgPool) {
    exec(
        pool,
        "INSERT INTO item_groups (id, name, category_id, updated_at)
         VALUES (25, 'Frigate', 6, now()), (12, 'Cargo Container', 2, now()), (83, 'Projectile Ammo', 8, now())",
    )
    .await;
    exec(
        pool,
        "INSERT INTO types (id, name, group_id, updated_at)
         VALUES (587, 'Rifter', 25, now()), (3293, 'Medium Standard Container', 12, now()), (178, 'EMP S', 83, now())",
    )
    .await;
}

async fn killmail(pool: &PgPool, id: i32) {
    sqlx::query(
        "INSERT INTO killmails (killmail_id, killmail_hash, killmail_time, solar_system_id, updated_at)
         VALUES ($1, 'h', now(), 30000142, now())",
    )
    .bind(id)
    .execute(pool)
    .await
    .unwrap();
}

/// One item; returns its id.
async fn item(
    pool: &PgPool,
    killmail_id: i32,
    type_id: i32,
    flag: i32,
    parent: Option<i64>,
) -> i64 {
    sqlx::query_scalar(
        "INSERT INTO killmail_items (killmail_id, item_type_id, flag, singleton, parent_item_id)
         VALUES ($1, $2, $3, 0, $4) RETURNING id",
    )
    .bind(killmail_id)
    .bind(type_id)
    .bind(flag)
    .bind(parent)
    .fetch_one(pool)
    .await
    .unwrap()
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "killmail_items", "types", "item_groups")
)]
async fn container_in_cargo_is_a_candidate(pool: PgPool) {
    seed(&pool).await;
    killmail(&pool, 1).await;
    item(&pool, 1, 3293, 5, None).await;
    assert_eq!(candidates(&pool).await.unwrap(), [1]);
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "killmail_items", "types", "item_groups")
)]
async fn ship_in_ship_hangar_is_a_candidate(pool: PgPool) {
    seed(&pool).await;
    killmail(&pool, 1).await;
    killmail(&pool, 2).await;
    item(&pool, 1, 587, 90, None).await;
    item(&pool, 2, 587, 155, None).await;
    assert_eq!(candidates(&pool).await.unwrap(), [1, 2]);
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "killmail_items", "types", "item_groups")
)]
async fn killmail_with_contents_is_not_a_candidate(pool: PgPool) {
    seed(&pool).await;
    killmail(&pool, 1).await;
    let container = item(&pool, 1, 3293, 5, None).await;
    item(&pool, 1, 178, 0, Some(container)).await;
    assert!(candidates(&pool).await.unwrap().is_empty());
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "killmail_items", "types", "item_groups")
)]
async fn plain_killmail_is_not_a_candidate(pool: PgPool) {
    seed(&pool).await;
    killmail(&pool, 1).await;
    item(&pool, 1, 178, 27, None).await;
    // A ship in cargo is not a hangar ship.
    item(&pool, 1, 587, 5, None).await;
    assert!(candidates(&pool).await.unwrap().is_empty());
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "killmail_items", "types", "item_groups")
)]
async fn ship_in_escape_bay_or_ship_hold_is_a_candidate(pool: PgPool) {
    seed(&pool).await;
    // Frigate Escape Bay (179) and the specialized ship holds (138-142).
    for (id, flag) in [(1, 179), (2, 138), (3, 142)] {
        killmail(&pool, id).await;
        item(&pool, id, 587, flag, None).await;
    }
    assert_eq!(candidates(&pool).await.unwrap(), [1, 2, 3]);
}
