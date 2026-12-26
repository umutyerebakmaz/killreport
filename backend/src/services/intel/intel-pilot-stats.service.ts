import prisma from '@services/prisma';
import {
  AWOX_IGNORED_GROUP_IDS,
  BLACK_OPS_GROUP_ID,
  CAPITAL_FLAG_GROUP_IDS,
  CONCORD_CORPORATION_ID,
  CYNO_TYPE_IDS,
  COMMAND_GROUP_IDS,
  FIRST_PLAYER_CORPORATION_ID,
  FLAG_CRUISER_GROUP_ID,
  HIGHSEC_MIN_SECURITY,
  LOGISTICS_GROUP_IDS,
  LOGISTICS_TYPE_IDS,
  INTEL_FLAG_WINDOW_DAYS,
  INTEL_WINDOW_DAYS,
  SHIP_CATEGORY_ID,
  SUPERCARRIER_GROUP_ID,
  TITAN_GROUP_ID,
} from './constants';
import type { IntelFlagCount, IntelPilotFlag, IntelShipUse } from './types';

export interface PilotStats {
  characterId: number;
  corporationId: number | null;
  allianceId: number | null;
  lastActivity: string | null;
  kills30d: number;
  losses30d: number;
  iskEfficiency30d: number | null;
  iskDestroyed30d: number;
  iskLost30d: number;
  soloRatio30d: number | null;
  topShips: IntelShipUse[];
  flags: IntelPilotFlag[];
  /** The same flags with how often each was seen; old snapshots lack it. */
  flagCounts: IntelFlagCount[];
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
  fc_count: bigint | null;
  links_count: bigint | null;
  capital_count: bigint | null;
  black_ops_count: bigint | null;
  logistics_count: bigint | null;
  cyno_count: bigint | null;
  super_count: bigint | null;
  titan_count: bigint | null;
  awox_count: bigint | null;
  ganker_count: bigint | null;
}

const DAY_MS = 86_400_000;

/**
 * One query over the flag window for every pilot at once. `events` holds one
 * row per (pilot, killmail) the pilot was on, as attacker or victim;
 * everything else aggregates it. A pilot listed twice among the attackers
 * keeps the row with the final blow. The flags read every event, the
 * statistics only the `recent` ones. `characters` drives the query, so a
 * pilot with no killmail in the window still gets a row with its stored
 * affiliation.
 */
function queryStats(characterIds: number[], flagSince: Date, statsSince: Date) {
  return prisma.$queryRaw<PilotStatsRow[]>`
    WITH events AS (
      (
        SELECT DISTINCT ON (a.character_id, a.killmail_id)
          a.character_id, a.killmail_id, a.ship_type_id,
          a.corporation_id, a.alliance_id,
          k.killmail_time, COALESCE(k.total_value, 0) AS value,
          k.attacker_count, TRUE AS is_kill,
          k.killmail_time >= ${statsSince} AS recent,
          k.solar_system_id, a.final_blow
        FROM attackers a
        JOIN killmails k ON k.killmail_id = a.killmail_id
        WHERE a.character_id = ANY(${characterIds}::int[])
          AND k.killmail_time >= ${flagSince}
        ORDER BY a.character_id, a.killmail_id, a.final_blow DESC
      )
      UNION ALL
      SELECT
        v.character_id, v.killmail_id, v.ship_type_id,
        v.corporation_id, v.alliance_id,
        k.killmail_time, COALESCE(k.total_value, 0) AS value,
        k.attacker_count, FALSE AS is_kill,
        k.killmail_time >= ${statsSince} AS recent,
        k.solar_system_id, FALSE AS final_blow
      FROM victims v
      JOIN killmails k ON k.killmail_id = v.killmail_id
      WHERE v.character_id = ANY(${characterIds}::int[])
        AND k.killmail_time >= ${flagSince}
    ),
    totals AS (
      SELECT
        e.character_id,
        COUNT(*) FILTER (WHERE e.recent AND e.is_kill)::bigint AS kills,
        COUNT(*) FILTER (WHERE e.recent AND NOT e.is_kill)::bigint AS losses,
        COALESCE(SUM(e.value) FILTER (WHERE e.recent AND e.is_kill), 0)::float8 AS kill_isk,
        COALESCE(SUM(e.value) FILTER (WHERE e.recent AND NOT e.is_kill), 0)::float8 AS loss_isk,
        COUNT(*) FILTER (WHERE e.recent AND e.is_kill AND e.attacker_count = 1)::bigint AS solo_kills,
        MAX(e.killmail_time) FILTER (WHERE e.recent) AS last_activity,
        (array_agg(e.corporation_id ORDER BY e.killmail_time DESC)
          FILTER (WHERE e.recent))[1] AS last_corporation_id,
        (array_agg(e.alliance_id ORDER BY e.killmail_time DESC)
          FILTER (WHERE e.recent))[1] AS last_alliance_id,
        COUNT(*) FILTER (WHERE t.group_id = ANY(${CAPITAL_FLAG_GROUP_IDS}::int[]))::bigint AS capital_count,
        COUNT(*) FILTER (WHERE t.group_id = ${SUPERCARRIER_GROUP_ID})::bigint AS super_count,
        COUNT(*) FILTER (WHERE t.group_id = ${TITAN_GROUP_ID})::bigint AS titan_count,
        COUNT(*) FILTER (WHERE t.group_id = ${BLACK_OPS_GROUP_ID})::bigint AS black_ops_count,
        COUNT(*) FILTER (WHERE t.group_id = ANY(${LOGISTICS_GROUP_IDS}::int[])
                OR e.ship_type_id = ANY(${LOGISTICS_TYPE_IDS}::int[]))::bigint AS logistics_count,
        COUNT(*) FILTER (WHERE t.group_id = ${FLAG_CRUISER_GROUP_ID})::bigint AS fc_count,
        COUNT(*) FILTER (WHERE t.group_id = ANY(${COMMAND_GROUP_IDS}::int[]))::bigint AS links_count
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
        WHERE recent AND ship_type_id IS NOT NULL
        GROUP BY character_id, ship_type_id
      ) ranked
      WHERE rank <= 3
      GROUP BY character_id
    ),
    cyno AS (
      SELECT e.character_id, COUNT(DISTINCT e.killmail_id)::bigint AS cyno_count
      FROM events e
      JOIN killmail_items i ON i.killmail_id = e.killmail_id
      WHERE NOT e.is_kill
        AND i.item_type_id = ANY(${CYNO_TYPE_IDS}::int[])
      GROUP BY e.character_id
    ),
    awox AS (
      SELECT e.character_id, COUNT(*)::bigint AS awox_count
      FROM events e
      JOIN victims v ON v.killmail_id = e.killmail_id
      JOIN types t ON t.id = v.ship_type_id
      JOIN item_groups ig ON ig.id = t.group_id
      WHERE e.is_kill AND e.final_blow
        AND ig.category_id = ${SHIP_CATEGORY_ID}
        AND e.corporation_id >= ${FIRST_PLAYER_CORPORATION_ID}
        AND v.corporation_id = e.corporation_id
        AND v.character_id <> e.character_id
        AND t.group_id <> ALL(${AWOX_IGNORED_GROUP_IDS}::int[])
      GROUP BY e.character_id
    ),
    ganker AS (
      SELECT e.character_id, COUNT(*)::bigint AS ganker_count
      FROM events e
      JOIN solar_systems s ON s.system_id = e.solar_system_id
      WHERE NOT e.is_kill
        AND s.security_status >= ${HIGHSEC_MIN_SECURITY}
        AND EXISTS (
          SELECT 1 FROM attackers a
          WHERE a.killmail_id = e.killmail_id
            AND a.corporation_id = ${CONCORD_CORPORATION_ID}
        )
      GROUP BY e.character_id
    )
    SELECT
      c.id AS character_id,
      c.corporation_id AS character_corporation_id,
      c.alliance_id AS character_alliance_id,
      c.updated_at AS character_updated_at,
      t.kills, t.losses, t.kill_isk, t.loss_isk, t.solo_kills,
      t.last_activity, t.last_corporation_id, t.last_alliance_id,
      s.top_ships,
      t.fc_count, t.links_count, t.capital_count, t.black_ops_count,
      t.logistics_count, y.cyno_count, t.super_count, t.titan_count,
      x.awox_count, g.ganker_count
    FROM characters c
    LEFT JOIN totals t ON t.character_id = c.id
    LEFT JOIN ships s ON s.character_id = c.id
    LEFT JOIN cyno y ON y.character_id = c.id
    LEFT JOIN awox x ON x.character_id = c.id
    LEFT JOIN ganker g ON g.character_id = c.id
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

  // How often each flag's ship was seen, or for CYNO, AWOX and GANKER how
  // many such losses or kills; a flag with none is left out.
  const flagCounts: IntelFlagCount[] = (
    [
      ['FC', row.fc_count],
      ['LINKS', row.links_count],
      ['TITAN', row.titan_count],
      ['SUPER', row.super_count],
      ['CAPITAL', row.capital_count],
      ['BLACK_OPS', row.black_ops_count],
      ['LOGISTICS', row.logistics_count],
      ['CYNO', row.cyno_count],
      ['AWOX', row.awox_count],
      ['GANKER', row.ganker_count],
    ] as const
  )
    .map(([flag, count]) => ({ flag, count: Number(count ?? 0) }))
    .filter((f) => f.count > 0);
  const flags = flagCounts.map((f) => f.flag);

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
    iskDestroyed30d: killIsk,
    iskLost30d: lossIsk,
    soloRatio30d: kills === 0 ? null : Number(row.solo_kills ?? 0) / kills,
    topShips: (row.top_ships ?? []).map((ship) => ({
      typeId: ship.type_id,
      count: ship.count,
    })),
    flags,
    flagCounts,
  };
}

/**
 * Killmail intelligence for each pilot: statistics over the last 30 days,
 * flags over the last 90 (UTC). Every ID that exists in `characters` gets an
 * entry, active or not.
 */
export async function getPilotStats(
  characterIds: number[],
  now: Date,
): Promise<Map<number, PilotStats>> {
  if (characterIds.length === 0) return new Map();
  const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS);
  const rows = await queryStats(
    characterIds,
    daysAgo(INTEL_FLAG_WINDOW_DAYS),
    daysAgo(INTEL_WINDOW_DAYS),
  );
  return new Map(rows.map((row) => [row.character_id, toStats(row)]));
}
