//! `our_counts` against a real PostgreSQL (`sqlx::test` throwaway database)
//! and the pure `missing_months` rule.

use std::collections::HashMap;

use sqlx::PgPool;
use worker_zkillboard::months::{missing_months, our_counts, Ours};
use worker_zkillboard::MonthStats;

const ME: i32 = 7;
const RIFTER: i32 = 587;
const CAPSULE: i32 = 670;

fn stats(year: i32, month: u32, ships_destroyed: i64, ships_lost: i64) -> MonthStats {
    MonthStats {
        year,
        month,
        ships_destroyed,
        ships_lost,
    }
}

#[test]
fn missing_months_rule() {
    let s = [
        stats(2015, 3, 4, 2),
        stats(2016, 1, 1, 0),
        stats(2026, 7, 15, 15),
    ];
    let ours = HashMap::from([
        (
            (2015, 3),
            Ours {
                kills: 4,
                losses: 2,
            },
        ),
        (
            (2016, 1),
            Ours {
                kills: 0,
                losses: 0,
            },
        ),
        (
            (2026, 7),
            Ours {
                kills: 15,
                losses: 14,
            },
        ),
    ]);
    assert_eq!(missing_months(&s, &ours), vec![(2026, 7), (2016, 1)]);
}

async fn killmail(
    pool: &PgPool,
    id: i32,
    time: &str,
    victim: Option<i32>,
    ship: i32,
    attackers: &[Option<i32>],
) {
    sqlx::query("INSERT INTO killmails VALUES ($1, $2::timestamp)")
        .bind(id)
        .bind(time)
        .execute(pool)
        .await
        .unwrap();
    sqlx::query("INSERT INTO victims VALUES ($1, $2, $3)")
        .bind(id)
        .bind(victim)
        .bind(ship)
        .execute(pool)
        .await
        .unwrap();
    for a in attackers {
        sqlx::query("INSERT INTO attackers (killmail_id, character_id) VALUES ($1, $2)")
            .bind(id)
            .bind(a)
            .execute(pool)
            .await
            .unwrap();
    }
}

/// An NPC attacker row: no `character_id`.
const NPC: Option<i32> = None;
const OTHER: Option<i32> = Some(99);
const MINE: Option<i32> = Some(ME);

#[sqlx::test(migrations = false, fixtures("months"))]
async fn our_counts_excludes_npc_only(pool: PgPool) {
    // Losses: one to a player, one capsule to a player (counted: zKillboard
    // counts capsules), one to NPCs only (not counted).
    killmail(
        &pool,
        1,
        "2026-07-10 12:00:00",
        Some(ME),
        RIFTER,
        &[OTHER, NPC],
    )
    .await;
    killmail(&pool, 2, "2026-07-10 12:01:00", Some(ME), CAPSULE, &[OTHER]).await;
    killmail(
        &pool,
        3,
        "2026-07-10 12:02:00",
        Some(ME),
        RIFTER,
        &[NPC, NPC],
    )
    .await;
    // Kills: two attacker rows for the same character count once, a capsule
    // kill counts, and an NPC-only mail is nobody's kill.
    killmail(
        &pool,
        4,
        "2026-07-11 00:00:00",
        Some(50),
        RIFTER,
        &[MINE, MINE],
    )
    .await;
    killmail(
        &pool,
        5,
        "2026-07-31 23:59:59",
        Some(50),
        CAPSULE,
        &[MINE, NPC],
    )
    .await;
    killmail(&pool, 6, "2026-07-13 00:00:00", Some(50), RIFTER, &[NPC]).await;
    // Another month stays apart; an own loss with the character also among
    // the attackers is a loss, not a kill.
    killmail(&pool, 7, "2026-08-01 00:00:00", Some(50), RIFTER, &[MINE]).await;
    killmail(&pool, 8, "2026-08-02 00:00:00", Some(ME), RIFTER, &[MINE]).await;

    let counts = our_counts(&pool, ME).await.unwrap();
    assert_eq!(
        counts[&(2026, 7)],
        Ours {
            kills: 2,
            losses: 2
        }
    );
    assert_eq!(
        counts[&(2026, 8)],
        Ours {
            kills: 1,
            losses: 1
        }
    );
    assert_eq!(counts.len(), 2);
}

#[sqlx::test(migrations = false, fixtures("months"))]
async fn our_counts_counts_unknown_ship_type(pool: PgPool) {
    // No `types` table at all: the ship type plays no part in the count.
    killmail(&pool, 1, "2026-07-10 12:00:00", Some(ME), 999_999, &[OTHER]).await;
    killmail(&pool, 2, "2026-07-11 12:00:00", Some(50), 999_999, &[MINE]).await;

    let counts = our_counts(&pool, ME).await.unwrap();
    assert_eq!(
        counts[&(2026, 7)],
        Ours {
            kills: 1,
            losses: 1
        }
    );
}
