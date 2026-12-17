//! Which character IDs get queued: alliance creators and corporation CEOs and
//! creators that `characters` does not have, without NPCs. `sqlx::test`
//! creates a throwaway database per test from `DATABASE_URL`'s server; the
//! database `DATABASE_URL` names is never touched.

use queue_alliance_corporation_characters::missing_character_ids;
use sqlx::PgPool;

#[sqlx::test(
    migrations = false,
    fixtures("alliances", "corporations", "characters", "rows")
)]
async fn missing_players_once_in_order(pool: PgPool) {
    // 90000001 is CEO twice and 90000003 creator twice: each is queued once.
    // 90000002 is known; 0, 1, 999999 and 3004029 are NPCs.
    assert_eq!(
        missing_character_ids(&pool).await.unwrap(),
        [90000001, 90000003, 2112000001]
    );
}

#[sqlx::test(
    migrations = false,
    fixtures("alliances", "corporations", "characters")
)]
async fn empty_tables_are_empty(pool: PgPool) {
    assert!(missing_character_ids(&pool).await.unwrap().is_empty());
}
