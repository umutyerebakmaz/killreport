import prisma from '@services/prisma';
import { INTEL_WINDOW_DAYS } from './constants';
import { findCharacterIds } from './intel-names.service';
import { getPilotStats, type PilotStats } from './intel-pilot-stats.service';
import type {
  IntelLocalGroup,
  IntelLocalResult,
  IntelPilotResult,
} from './types';

const DAY_MS = 86_400_000;

interface GroupTotalsRow {
  kind: 'alliance' | 'corporation';
  id: number;
  kills: bigint;
  losses: bigint;
}

interface GroupTotals {
  kills: number;
  losses: number;
}

/** A group is the pilot's alliance, or its corporation when it has none. */
function groupKey(pilot: {
  allianceId: number | null;
  corporationId: number | null;
}) {
  if (pilot.allianceId !== null) return `a:${pilot.allianceId}`;
  if (pilot.corporationId !== null) return `c:${pilot.corporationId}`;
  return null;
}

/**
 * 30-day kills and losses of each whole group, from the same UTC day on: kills
 * from the pre-aggregated daily tables, losses counted from the group's
 * victims (indexed on alliance and corporation with the killmail).
 */
async function groupTotals(
  groups: IntelLocalGroup[],
  now: Date,
): Promise<Map<string, GroupTotals>> {
  if (groups.length === 0) return new Map();
  const allianceIds = groups.flatMap((g) =>
    g.allianceId === null ? [] : [g.allianceId],
  );
  const corporationIds = groups.flatMap((g) =>
    g.allianceId === null && g.corporationId !== null ? [g.corporationId] : [],
  );
  const sinceDay = new Date(now.getTime() - INTEL_WINDOW_DAYS * DAY_MS)
    .toISOString()
    .slice(0, 10);

  const rows = await prisma.$queryRaw<GroupTotalsRow[]>`
    SELECT kind, id, SUM(kills)::bigint AS kills, SUM(losses)::bigint AS losses
    FROM (
      SELECT 'alliance' AS kind, alliance_id AS id, kill_count AS kills, 0 AS losses
      FROM alliance_kill_stats
      WHERE alliance_id = ANY(${allianceIds}::int[]) AND kill_date >= ${sinceDay}::date
      UNION ALL
      SELECT 'corporation', corporation_id, kill_count, 0
      FROM corporation_kill_stats
      WHERE corporation_id = ANY(${corporationIds}::int[]) AND kill_date >= ${sinceDay}::date
      UNION ALL
      SELECT 'alliance', v.alliance_id, 0, 1
      FROM victims v
      JOIN killmails k ON k.killmail_id = v.killmail_id
      WHERE v.alliance_id = ANY(${allianceIds}::int[]) AND k.killmail_time >= ${sinceDay}::date
      UNION ALL
      SELECT 'corporation', v.corporation_id, 0, 1
      FROM victims v
      JOIN killmails k ON k.killmail_id = v.killmail_id
      WHERE v.corporation_id = ANY(${corporationIds}::int[]) AND k.killmail_time >= ${sinceDay}::date
    ) totals
    GROUP BY kind, id
  `;
  return new Map(
    rows.map((row) => [
      `${row.kind === 'alliance' ? 'a' : 'c'}:${row.id}`,
      { kills: Number(row.kills), losses: Number(row.losses) },
    ]),
  );
}

function foundPilot(
  name: string,
  stats: PilotStats,
  dscanShipTypeIds: number[],
): IntelPilotResult {
  return { name, status: 'FOUND', ...stats, dscanShipTypeIds };
}

function unknownPilot(
  name: string,
  dscanShipTypeIds: number[],
): IntelPilotResult {
  return {
    name,
    status: 'UNKNOWN',
    characterId: null,
    corporationId: null,
    allianceId: null,
    lastActivity: null,
    kills30d: 0,
    losses30d: 0,
    iskEfficiency30d: null,
    iskDestroyed30d: 0,
    iskLost30d: 0,
    soloRatio30d: null,
    topShips: [],
    flags: [],
    flagCounts: [],
    dscanShipTypeIds,
  };
}

/** Flagged pilots first, then the busiest, then by name. */
const byDanger = (a: IntelPilotResult, b: IntelPilotResult) =>
  Number(b.flags.length > 0) - Number(a.flags.length > 0) ||
  b.kills30d - a.kills30d ||
  a.name.localeCompare(b.name);

/**
 * The Local half of a report: every pilot with their 30-day intelligence and
 * the alliance/corporation breakdown. Pilots Killreport has no record of are
 * listed last and left out of the groups; `unknownCount` says how many.
 */
export async function analyzeLocal(
  names: string[],
  dscanShipsByPilot: Map<string, number[]>,
  now: Date,
): Promise<IntelLocalResult> {
  const ids = await findCharacterIds(names);
  const stats = await getPilotStats([...new Set(ids.values())], now);

  const found: IntelPilotResult[] = [];
  const unknown: IntelPilotResult[] = [];
  for (const name of names) {
    const ships = dscanShipsByPilot.get(name) ?? [];
    const id = ids.get(name);
    const pilotStats = id === undefined ? undefined : stats.get(id);
    if (pilotStats) found.push(foundPilot(name, pilotStats, ships));
    else unknown.push(unknownPilot(name, ships));
  }

  const byKey = new Map<string, IntelLocalGroup>();
  for (const pilot of found) {
    const key = groupKey(pilot);
    if (key === null) continue;
    const group = byKey.get(key) ?? {
      allianceId: pilot.allianceId,
      corporationId: pilot.allianceId === null ? pilot.corporationId : null,
      pilotCount: 0,
      kills30d: 0,
      losses30d: 0,
    };
    group.pilotCount++;
    byKey.set(key, group);
  }

  const totals = await groupTotals([...byKey.values()], now);
  for (const [key, group] of byKey) {
    group.kills30d = totals.get(key)?.kills ?? 0;
    group.losses30d = totals.get(key)?.losses ?? 0;
  }

  return {
    pilotCount: names.length,
    unknownCount: unknown.length,
    groups: [...byKey.values()].sort(
      (a, b) => b.pilotCount - a.pilotCount || b.kills30d - a.kills30d,
    ),
    pilots: [...found.sort(byDanger), ...unknown],
  };
}
