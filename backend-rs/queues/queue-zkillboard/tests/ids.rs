//! Which characters get queued: every user's, whatever their token.
//! `sqlx::test` creates a throwaway database per test from `DATABASE_URL`'s
//! server; the database `DATABASE_URL` names is never touched.

use queue_zkillboard::user_character_ids;
use sqlx::PgPool;

#[sqlx::test(migrations = false, fixtures("users", "user_rows"))]
async fn every_user_in_character_order(pool: PgPool) {
    assert_eq!(
        user_character_ids(&pool).await.unwrap(),
        [90000001, 90000002]
    );
}

#[sqlx::test(migrations = false, fixtures("users"))]
async fn no_users_is_empty(pool: PgPool) {
    assert!(user_character_ids(&pool).await.unwrap().is_empty());
}
