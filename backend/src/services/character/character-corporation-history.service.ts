/**
 * Character Corporation History Service
 *
 * Reads a character's corporation history for the Employment History tab.
 * The worker refreshes it weekly, so it is cached as rarely changing data.
 * The kills, losses and ISK of each record change with every killmail, so they are
 * read and cached on their own, only when a client asks for them.
 */

import prisma from '@services/prisma';
import redis from '@services/redis';

const CACHE_TTL = 7200;
const STINT_STATS_CACHE_TTL = 300;

export interface CorporationHistoryRow {
  recordId: number;
  characterId: number;
  corporationId: number;
  startDate: string;
  endDate: string | null;
  isDeleted: boolean;
}

/**
 * Newest first. ESI gives each record a start date only, so a record ends
 * where the next, newer one starts; the newest has no end.
 */
export async function getCorporationHistory(
  characterId: number,
): Promise<CorporationHistoryRow[]> {
  const cacheKey = `character:corporation-history:${characterId}`;
  const cached = await redis.get(cacheKey);
  if (cached) {
    // An entry cached before rows carried characterId gets it from the argument
    return (JSON.parse(cached) as CorporationHistoryRow[]).map((row) => ({
      ...row,
      characterId,
    }));
  }

  const rows = await prisma.characterCorporationHistory.findMany({
    where: { character_id: characterId },
    orderBy: [{ start_date: 'desc' }, { record_id: 'desc' }],
  });

  const history = rows.map((row, i) => ({
    // BigInt does not survive JSON.stringify; record ids are far below 2^53
    recordId: Number(row.record_id),
    characterId: row.character_id,
    corporationId: row.corporation_id,
    startDate: row.start_date.toISOString(),
    endDate: i === 0 ? null : rows[i - 1].start_date.toISOString(),
    isDeleted: row.is_deleted,
  }));

  // An empty list means the worker has not fetched the character yet; caching
  // it would hide the first fetch for the whole TTL
  if (history.length > 0) {
    await redis.setex(cacheKey, CACHE_TTL, JSON.stringify(history));
  }
  return history;
}

export interface StintStats {
  kills: number;
  /** Kills where the character was the only attacker. */
  soloKills: number;
  losses: number;
  iskDestroyed: number;
  iskLost: number;
}

/**
 * Kills, losses and their ISK keyed by record id. A killmail counts toward a
 * record when it names the record's corporation and falls in [start, next
 * record's start); the newest record has no end. Kills are any involvement as
 * an attacker, losses the character as the victim; a kill adds its whole
 * value to iskDestroyed, not a share per attacker. Records are ordered as in
 * getCorporationHistory, so the ends match the ones the tab shows.
 */
export async function getCorporationHistoryStintStats(
  characterId: number,
): Promise<Map<number, StintStats>> {
  // v2: entries carry soloKills; v1 entries cached before it would lack it.
  const cacheKey = `character:corporation-history-stint-stats:v2:${characterId}`;
  const cached = await redis.get(cacheKey);
  if (cached) {
    const entries: Array<[number, StintStats]> = JSON.parse(cached);
    return new Map(entries);
  }

  // MATERIALIZED: inlined, each CTE would re-scan the character's killmails
  // once per record
  const rows = await prisma.$queryRaw<
    Array<{
      record_id: bigint;
      kills: bigint;
      solo_kills: bigint;
      losses: bigint;
      isk_destroyed: number;
      isk_lost: number;
    }>
  >`
    WITH stints AS (
      SELECT record_id, corporation_id, start_date,
             LEAD(start_date) OVER (ORDER BY start_date, record_id) AS end_date
      FROM character_corporation_history
      WHERE character_id = ${characterId}
    ),
    kills AS MATERIALIZED (
      SELECT DISTINCT a.killmail_id, a.corporation_id, k.killmail_time, k.total_value,
             k.attacker_count
      FROM attackers a
      JOIN killmails k ON k.killmail_id = a.killmail_id
      WHERE a.character_id = ${characterId}
    ),
    losses AS MATERIALIZED (
      SELECT v.killmail_id, v.corporation_id, k.killmail_time, k.total_value
      FROM victims v
      JOIN killmails k ON k.killmail_id = v.killmail_id
      WHERE v.character_id = ${characterId}
    )
    SELECT s.record_id,
      kx.n AS kills, kx.solo AS solo_kills, lx.n AS losses,
      kx.isk AS isk_destroyed, lx.isk AS isk_lost
    FROM stints s
    CROSS JOIN LATERAL (
      SELECT COUNT(*)::BIGINT AS n,
             COUNT(*) FILTER (WHERE x.attacker_count = 1)::BIGINT AS solo,
             COALESCE(SUM(x.total_value), 0)::FLOAT8 AS isk
      FROM kills x
      WHERE x.corporation_id = s.corporation_id
        AND x.killmail_time >= s.start_date
        AND (s.end_date IS NULL OR x.killmail_time < s.end_date)
    ) kx
    CROSS JOIN LATERAL (
      SELECT COUNT(*)::BIGINT AS n, COALESCE(SUM(x.total_value), 0)::FLOAT8 AS isk
      FROM losses x
      WHERE x.corporation_id = s.corporation_id
        AND x.killmail_time >= s.start_date
        AND (s.end_date IS NULL OR x.killmail_time < s.end_date)
    ) lx
  `;

  // Neither a BigInt nor a Map survives JSON.stringify
  const entries: Array<[number, StintStats]> = rows.map((row) => [
    Number(row.record_id),
    {
      kills: Number(row.kills),
      soloKills: Number(row.solo_kills),
      losses: Number(row.losses),
      iskDestroyed: Number(row.isk_destroyed),
      iskLost: Number(row.isk_lost),
    },
  ]);
  await redis.setex(cacheKey, STINT_STATS_CACHE_TTL, JSON.stringify(entries));
  return new Map(entries);
}
