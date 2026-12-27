//! Which IDs get queued. `sqlx::test` creates a throwaway
//! database per test from `DATABASE_URL`'s server; the database
//! `DATABASE_URL` names is never touched.

use queue_type_dogma::type_ids;
use sqlx::PgPool;

#[sqlx::test(migrations = false, fixtures("types"))]
async fn every_type_in_id_order(pool: PgPool) {
    sqlx::query(
        "INSERT INTO types (id, name, group_id, updated_at)
         VALUES (588, 'Reaper', 237, CURRENT_TIMESTAMP),
                (587, 'Rifter', 25, CURRENT_TIMESTAMP)",
    )
    .execute(&pool)
    .await
    .unwrap();

    assert_eq!(type_ids(&pool).await.unwrap(), [587, 588]);
}
