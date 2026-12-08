import prisma from '@services/prisma';
import {
  BLACK_OPS_GROUP_ID,
  CAPITAL_GROUP_IDS,
  CYNO_TYPE_IDS,
  INTEL_WINDOW_DAYS,
} from './constants';
import type { IntelPilotFlag, IntelShipUse } from './types';

export interface PilotStats {
  characterId: number;
  corporationId: number | null;
  allianceId: number | null;
  lastActivity: string | null;
  kills30d: number;
  losses30d: number;
  iskEfficiency30d: number | null;
  soloRatio30d: number | null;
  topShips: IntelShipUse[];
  flags: IntelPilotFlag[];
}

interface PilotStatsRow {
  character_id: number;
  character_corporation_id: number | null;
  character_alliance_id: number | null;
  character_updated_at: Date;
  kills: bigint | null;
  losses: bigint | null;
  kill_isk: number | null;
  loss_isk: number | null;
  solo_kills: bigint | null;
  last_activity: Date | null;
  last_corporation_id: number | null;
  last_alliance_id: number | null;
  top_ships: { type_id: number; count: number }[] | null;
  is_capital: boolean | null;
  is_black_ops: boolean | null;
  is_cyno: boolean | null;
}

const DAY_MS = 86_400_000;

/**
 * One query over the window for every pilot at once. `events` holds one row
 * per (pilot, killmail) the pilot was on, as attacker or victim; everything
 * else aggregates it. `characters` drives the query, so a pilot with no
 * killmail in the window still gets a row with its stored affiliation.
 */
function queryStats(characterIds: number[], since: Date) {
  return prisma.$queryRaw<PilotStatsRow[]>`
    WITH events AS (
      SELECT DISTINCT ON (a.character_id, a.killmail_id)
        a.character_id, a.killmail_id, a.ship_type_id,
        a.corporation_id, a.alliance_id,
        k.killmail_time, COALESCE(k.total_value, 0) AS value,
        k.attacker_count, TRUE AS is_kill
      FROM attackers a
      JOIN killmails k ON k.killmail_id = a.killmail_id
      WHERE a.character_id = ANY(${characterIds}::int[])
        AND k.killmail_time >= ${since}
      UNION ALL
      SELECT
        v.character_id, v.killmail_id, v.ship_type_id,
        v.corporation_id, v.alliance_id,
        k.killmail_time, COALESCE(k.total_value, 0) AS value,
        k.attacker_count, FALSE AS is_kill
      FROM victims v
      JOIN killmails k ON k.killmail_id = v.killmail_id
      WHERE v.character_id = ANY(${characterIds}::int[])
        AND k.killmail_time >= ${since}
    ),
    totals AS (
      SELECT
        e.character_id,
        COUNT(*) FILTER (WHERE e.is_kill)::bigint AS kills,
        COUNT(*) FILTER (WHERE NOT e.is_kill)::bigint AS losses,
        COALESCE(SUM(e.value) FILTER (WHERE e.is_kill), 0)::float8 AS kill_isk,
        COALESCE(SUM(e.value) FILTER (WHERE NOT e.is_kill), 0)::float8 AS loss_isk,
        COUNT(*) FILTER (WHERE e.is_kill AND e.attacker_count = 1)::bigint AS solo_kills,
        MAX(e.killmail_time) AS last_activity,
        (array_agg(e.corporation_id ORDER BY e.killmail_time DESC))[1] AS last_corporation_id,
        (array_agg(e.alliance_id ORDER BY e.killmail_time DESC))[1] AS last_alliance_id,
        BOOL_OR(t.group_id = ANY(${CAPITAL_GROUP_IDS}::int[])) AS is_capital,
        BOOL_OR(t.group_id = ${BLACK_OPS_GROUP_ID}) AS is_black_ops
      FROM events e
      LEFT JOIN types t ON t.id = e.ship_type_id
      GROUP BY e.character_id
    ),
    ships AS (
      SELECT character_id, json_agg(json_build_object('type_id', ship_type_id, 'count', uses)
                                    ORDER BY uses DESC, ship_type_id) AS top_ships
      FROM (
        SELECT character_id, ship_type_id, COUNT(*)::int AS uses,
               ROW_NUMBER() OVER (PARTITION BY character_id
                                  ORDER BY COUNT(*) DESC, ship_type_id) AS rank
        FROM events
        WHERE ship_type_id IS NOT NULL
        GROUP BY character_id, ship_type_id
      ) ranked
      WHERE rank <= 3
      GROUP BY character_id
    ),
    cyno AS (
      SELECT DISTINCT e.character_id
      FROM events e
      JOIN killmail_items i ON i.killmail_id = e.killmail_id
      WHERE NOT e.is_kill
        AND i.item_type_id = ANY(${CYNO_TYPE_IDS}::int[])
    )
    SELECT
      c.id AS character_id,
      c.corporation_id AS character_corporation_id,
      c.alliance_id AS character_alliance_id,
      c.updated_at AS character_updated_at,
      t.kills, t.losses, t.kill_isk, t.loss_isk, t.solo_kills,
      t.last_activity, t.last_corporation_id, t.last_alliance_id,
      s.top_ships,
      t.is_capital, t.is_black_ops,
      (y.character_id IS NOT NULL) AS is_cyno
    FROM characters c
    LEFT JOIN totals t ON t.character_id = c.id
    LEFT JOIN ships s ON s.character_id = c.id
    LEFT JOIN cyno y ON y.character_id = c.id
    WHERE c.id = ANY(${characterIds}::int[])
  `;
}

function toStats(row: PilotStatsRow): PilotStats {
  const kills = Number(row.kills ?? 0);
  const losses = Number(row.losses ?? 0);
  const killIsk = row.kill_isk ?? 0;
  const lossIsk = row.loss_isk ?? 0;

  // The weekly character refresh can lag a corp change; a killmail newer than
  // that refresh knows the pilot's affiliation better.
  const killmailIsNewer =
    row.last_activity !== null &&
    row.last_activity.getTime() > row.character_updated_at.getTime();

  const flags: IntelPilotFlag[] = [];
  if (row.is_capital) flags.push('CAPITAL');
  if (row.is_black_ops) flags.push('BLACK_OPS');
  if (row.is_cyno) flags.push('CYNO');

  return {
    characterId: row.character_id,
    corporationId: killmailIsNewer
      ? row.last_corporation_id
      : row.character_corporation_id,
    allianceId: killmailIsNewer
      ? row.last_alliance_id
      : row.character_alliance_id,
    lastActivity: row.last_activity?.toISOString() ?? null,
    kills30d: kills,
    losses30d: losses,
    iskEfficiency30d:
      killIsk + lossIsk === 0 ? null : killIsk / (killIsk + lossIsk),
    soloRatio30d: kills === 0 ? null : Number(row.solo_kills ?? 0) / kills,
    topShips: (row.top_ships ?? []).map((ship) => ({
      typeId: ship.type_id,
      count: ship.count,
    })),
    flags,
  };
}

/**
 * Killmail intelligence for each pilot over the last 30 days (UTC). Every ID
 * that exists in `characters` gets an entry, active or not.
 */
export async function getPilotStats(
  characterIds: number[],
  now: Date,
): Promise<Map<number, PilotStats>> {
  if (characterIds.length === 0) return new Map();
  const since = new Date(now.getTime() - INTEL_WINDOW_DAYS * DAY_MS);
  const rows = await queryStats(characterIds, since);
  return new Map(rows.map((row) => [row.character_id, toStats(row)]));
}
