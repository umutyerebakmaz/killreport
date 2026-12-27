//! Which IDs get queued. `sqlx::test` creates a throwaway
//! database per test from `DATABASE_URL`'s server; the database
//! `DATABASE_URL` names is never touched.

use queue_missing_groups::missing_group_ids;
use sqlx::PgPool;

async fn a_type(pool: &PgPool, id: i32, group_id: i32) {
    sqlx::query(
        "INSERT INTO types (id, name, group_id, updated_at)
         VALUES ($1, 'type', $2, CURRENT_TIMESTAMP)",
    )
    .bind(id)
    .bind(group_id)
    .execute(pool)
    .await
    .unwrap();
}

#[sqlx::test(migrations = false, fixtures("types", "item_groups"))]
async fn missing_groups_are_the_ones_types_name(pool: PgPool) {
    sqlx::query(
        "INSERT INTO item_groups (id, name, category_id, updated_at)
         VALUES (25, 'Frigate', 6, CURRENT_TIMESTAMP),
                (99, 'No type names it', 6, CURRENT_TIMESTAMP)",
    )
    .execute(&pool)
    .await
    .unwrap();
    a_type(&pool, 587, 25).await;
    a_type(&pool, 640, 27).await;
    a_type(&pool, 620, 26).await;
    a_type(&pool, 621, 26).await;

    assert_eq!(missing_group_ids(&pool).await.unwrap(), [26, 27]);
}
