//! Which months of a character's history we are missing, judged against
//! zKillboard's monthly stats.

use std::collections::HashMap;

use sqlx::PgPool;

use crate::zkill::MonthStats;

/// What the database holds for one character and one UTC month.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Ours {
    pub kills: i64,
    pub losses: i64,
}

/// Kills and losses per `(year, month)`, counted the way zKillboard's
/// `shipsDestroyed` and `shipsLost` are: a killmail with no player among its
/// attackers (zKillboard's `npc`) is left out, capsules are counted, and the
/// ship type plays no part, so a type we do not have drops nothing. A loss is
/// a killmail the character died on; a kill is one the character attacked
/// and did not die on, once however many attacker rows it has. The player
/// rule only ever drops losses: a kill has the character as a player attacker.
///
/// `killmail_time` is a `timestamp` holding UTC, so the year and month are
/// read off it directly with no session time zone in between.
pub async fn our_counts(
    pool: &PgPool,
    character_id: i32,
) -> sqlx::Result<HashMap<(i32, u32), Ours>> {
    let rows: Vec<(i32, i32, i64, i64)> = sqlx::query_as(
        "SELECT EXTRACT(YEAR FROM k.killmail_time)::int,
                EXTRACT(MONTH FROM k.killmail_time)::int,
                COUNT(*) FILTER (WHERE kill)::bigint,
                COUNT(*) FILTER (WHERE NOT kill)::bigint
         FROM (
             SELECT v.killmail_id, false AS kill
             FROM victims v
             WHERE v.character_id = $1
             UNION ALL
             SELECT v.killmail_id, true AS kill
             FROM victims v
             WHERE v.character_id IS DISTINCT FROM $1
               AND EXISTS (
                   SELECT 1 FROM attackers a
                   WHERE a.killmail_id = v.killmail_id AND a.character_id = $1
               )
         ) x
         JOIN killmails k ON k.killmail_id = x.killmail_id
         WHERE EXISTS (
             SELECT 1 FROM attackers p
             WHERE p.killmail_id = k.killmail_id AND p.character_id IS NOT NULL
         )
         GROUP BY 1, 2",
    )
    .bind(character_id)
    .fetch_all(pool)
    .await?;
    Ok(rows
        .into_iter()
        .map(|(year, month, kills, losses)| ((year, month as u32), Ours { kills, losses }))
        .collect())
}

/// Months where we hold fewer kills or fewer losses than zKillboard counts,
/// newest first. A month absent from `ours` counts as zero on both.
pub fn missing_months(stats: &[MonthStats], ours: &HashMap<(i32, u32), Ours>) -> Vec<(i32, u32)> {
    let mut missing: Vec<(i32, u32)> = stats
        .iter()
        .filter(|s| {
            let o = ours.get(&(s.year, s.month)).copied().unwrap_or(Ours {
                kills: 0,
                losses: 0,
            });
            o.kills < s.ships_destroyed || o.losses < s.ships_lost
        })
        .map(|s| (s.year, s.month))
        .collect();
    missing.sort_unstable_by(|a, b| b.cmp(a));
    missing
}
