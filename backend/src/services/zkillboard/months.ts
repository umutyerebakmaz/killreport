/**
 * Which months of a character's history we are missing, judged against
 * zKillboard's monthly stats. The Rust counterpart is
 * `backend-rs/workers/worker-zkillboard/src/months.rs`; the SQL is the same.
 */

import prismaWorker from '@services/prisma-worker';
import type { MonthStats } from './client';

export interface YearMonth {
  year: number;
  month: number;
}

/** What the database holds for one character and one UTC month. */
export interface Ours {
  kills: number;
  losses: number;
}

/** The map key of one month. */
export function monthKey(year: number, month: number): string {
  return `${year}-${month}`;
}

/**
 * Kills and losses per month, counted the way zKillboard's `shipsDestroyed`
 * and `shipsLost` are: a killmail with no player among its attackers
 * (zKillboard's `npc`) is left out, capsules are counted, and the ship type
 * plays no part, so a type we do not have drops nothing. A loss is a killmail
 * the character died on; a kill is one the character attacked and did not
 * die on, once however many attacker rows it has. The player rule only ever
 * drops losses: a kill has the character as a player attacker.
 *
 * `killmail_time` is a `timestamp` holding UTC, so the year and month are
 * read off it directly with no session time zone in between.
 */
export async function ourCounts(
  characterId: number,
): Promise<Map<string, Ours>> {
  const rows = await prismaWorker.$queryRaw<
    { year: number; month: number; kills: bigint; losses: bigint }[]
  >`
    SELECT EXTRACT(YEAR FROM k.killmail_time)::int AS year,
           EXTRACT(MONTH FROM k.killmail_time)::int AS month,
           COUNT(*) FILTER (WHERE kill)::bigint AS kills,
           COUNT(*) FILTER (WHERE NOT kill)::bigint AS losses
    FROM (
        SELECT v.killmail_id, false AS kill
        FROM victims v
        WHERE v.character_id = ${characterId}
        UNION ALL
        SELECT v.killmail_id, true AS kill
        FROM victims v
        WHERE v.character_id IS DISTINCT FROM ${characterId}
          AND EXISTS (
              SELECT 1 FROM attackers a
              WHERE a.killmail_id = v.killmail_id AND a.character_id = ${characterId}
          )
    ) x
    JOIN killmails k ON k.killmail_id = x.killmail_id
    WHERE EXISTS (
        SELECT 1 FROM attackers p
        WHERE p.killmail_id = k.killmail_id AND p.character_id IS NOT NULL
    )
    GROUP BY 1, 2
  `;
  return new Map(
    rows.map((r) => [
      monthKey(r.year, r.month),
      { kills: Number(r.kills), losses: Number(r.losses) },
    ]),
  );
}

/**
 * Months where we hold fewer kills or fewer losses than zKillboard counts,
 * newest first. A month absent from `ours` counts as zero on both.
 */
export function missingMonths(
  stats: MonthStats[],
  ours: Map<string, Ours>,
): YearMonth[] {
  return stats
    .filter((s) => {
      const o = ours.get(monthKey(s.year, s.month)) ?? { kills: 0, losses: 0 };
      return o.kills < s.shipsDestroyed || o.losses < s.shipsLost;
    })
    .map((s) => ({ year: s.year, month: s.month }))
    .sort((a, b) => b.year - a.year || b.month - a.month);
}
