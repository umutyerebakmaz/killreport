import prisma from '@services/prisma';
import redis from '@services/redis';
import {
  deserializeRanges,
  serializeRanges,
  type BattleRange,
  type RangeInput,
} from './ranges';
import type { UnitShips } from './battle-report.service';
import type { Teams } from './team-split';

export const BATTLE_REPORT_PAGE_SIZE = 25;

/** New reports reach the list within a minute. */
const LIST_TTL_SECONDS = 60;

export interface BattleReportListItem {
  id: string;
  createdAt: Date;
  ranges: BattleRange[];
  teams: Teams;
  /** Null on reports saved before the totals were stored, until first read. */
  kills: number | null;
  pilots: number | null;
  iskDestroyed: number | null;
  /** Hulls per unit key; null like the totals until the report is read. */
  unitShips: UnitShips | null;
  /** Report page opens, once per browser session. */
  views: number;
}

export interface BattleReportListPage {
  items: BattleReportListItem[];
  currentPage: number;
  totalPages: number;
  totalCount: number;
}

export interface TeamUnitShip {
  shipTypeId: number;
  count: number;
}

/** A saved team's unit key, with the one ID that names it set. */
export interface TeamUnitRef {
  key: string;
  allianceId: number | null;
  corporationId: number | null;
  characterId: number | null;
  ships: TeamUnitShip[];
}

/** `alliance:{id}`, `corporation:{id}` or `character:{id}` (rules.md). */
export function teamUnitRef(
  key: string,
  ships: [number, number][] = [],
): TeamUnitRef {
  const [kind, raw] = key.split(':');
  const id = Number(raw);
  return {
    key,
    allianceId: kind === 'alliance' ? id : null,
    corporationId: kind === 'corporation' ? id : null,
    characterId: kind === 'character' ? id : null,
    ships: ships.map(([shipTypeId, count]) => ({ shipTypeId, count })),
  };
}

/** The cached form: dates as ISO strings, so the page survives JSON. */
interface CachedItem extends Omit<
  BattleReportListItem,
  'createdAt' | 'ranges'
> {
  createdAt: string;
  ranges: RangeInput[];
}

interface CachedPage extends Omit<BattleReportListPage, 'items'> {
  items: CachedItem[];
}

const fromCache = (page: CachedPage): BattleReportListPage => ({
  ...page,
  items: page.items.map((item) => ({
    ...item,
    createdAt: new Date(item.createdAt),
    ranges: deserializeRanges(item.ranges),
  })),
});

/**
 * One page of saved Battle Reports, newest first. Reads only
 * `battle_reports`: the totals are the ones stored with each report, never
 * computed from killmails here.
 */
export async function listBattleReports(
  page: number,
): Promise<BattleReportListPage> {
  const currentPage = Math.max(1, Math.floor(page) || 1);
  const cacheKey = `battle-report:list:${currentPage}`;

  const cached = await redis.get(cacheKey);
  if (cached) return fromCache(JSON.parse(cached) as CachedPage);

  const [rows, totalCount] = await Promise.all([
    prisma.battleReport.findMany({
      orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
      skip: (currentPage - 1) * BATTLE_REPORT_PAGE_SIZE,
      take: BATTLE_REPORT_PAGE_SIZE,
      select: {
        id: true,
        created_at: true,
        ranges: true,
        teams: true,
        kills: true,
        pilots: true,
        isk_destroyed: true,
        unit_ships: true,
        views: true,
      },
    }),
    prisma.battleReport.count(),
  ]);

  const result: CachedPage = {
    items: rows.map((row) => ({
      id: row.id,
      createdAt: row.created_at.toISOString(),
      ranges: serializeRanges(
        deserializeRanges(row.ranges as unknown as RangeInput[]),
      ),
      teams: row.teams as unknown as Teams,
      kills: row.kills,
      pilots: row.pilots,
      iskDestroyed: row.isk_destroyed,
      unitShips: row.unit_ships as unknown as UnitShips | null,
      views: row.views,
    })),
    currentPage,
    totalPages: Math.ceil(totalCount / BATTLE_REPORT_PAGE_SIZE),
    totalCount,
  };

  await redis.setex(cacheKey, LIST_TTL_SECONDS, JSON.stringify(result));
  return fromCache(result);
}

/**
 * Clears the cached list page a report is on, so a change to its teams
 * reaches the list at once instead of after the page's TTL. The page is
 * found the way the list orders reports, newest first and then by id; no
 * key scan. The report's own created_at is read in SQL: a JS Date keeps only
 * milliseconds, and against the stored microseconds the report would count
 * as newer than itself.
 */
export async function invalidateBattleReportListPage(
  id: string,
): Promise<void> {
  const [{ before }] = await prisma.$queryRaw<{ before: number }[]>`
    WITH self AS (SELECT created_at FROM battle_reports WHERE id = ${id})
    SELECT count(*)::int AS before
    FROM battle_reports, self
    WHERE battle_reports.created_at > self.created_at
      OR (battle_reports.created_at = self.created_at AND battle_reports.id < ${id})`;
  const page = Math.floor(before / BATTLE_REPORT_PAGE_SIZE) + 1;
  await redis.del(`battle-report:list:${page}`);
}
