import { GraphQLError } from 'graphql';
import type { Prisma } from '@generated/prisma/client';
import logger from '@services/logger';
import prisma from '@services/prisma';
import { isReportId, newReportId } from '../report-id';
import { countBattleKills, getBattleRaw } from './battle-report-data.service';
import { invalidateBattleReportListPage } from './battle-report-list.service';
import {
  deserializeRanges,
  parseRanges,
  rangesHash,
  serializeRanges,
  type BattleRange,
  type RangeInput,
} from './ranges';
import { splitTeams, type Teams } from './team-split';
import { teamsProblem } from './teams';
import type { BattleRaw } from './types';

/** The most killmails one report may hold. */
export const MAX_KILLS = 5000;

export interface StoredBattleReport {
  id: string;
  createdAt: Date;
  ranges: BattleRange[];
  rangesHash: string;
  teams: Teams;
  /** The character who created it; null on reports saved before ownership. */
  creatorCharacterId: number | null;
  /** Times the report page was opened, once per browser session. */
  views: number;
}

const graphqlError = (code: string) => (message: string) =>
  new GraphQLError(message, { extensions: { code } });
const badInput = graphqlError('BAD_USER_INPUT');
const forbidden = graphqlError('FORBIDDEN');
const notFound = graphqlError('NOT_FOUND');

function toStored(row: {
  id: string;
  ranges: unknown;
  ranges_hash: string;
  teams: unknown;
  creator_character_id: number | null;
  created_at: Date;
  views: number;
}): StoredBattleReport {
  return {
    id: row.id,
    createdAt: row.created_at,
    ranges: deserializeRanges(row.ranges as RangeInput[]),
    rangesHash: row.ranges_hash,
    teams: row.teams as Teams,
    creatorCharacterId: row.creator_character_id,
    views: row.views,
  };
}

/** Throws BAD_USER_INPUT naming every system in the ranges that does not exist. */
export async function assertKnownSystems(ranges: BattleRange[]): Promise<void> {
  const systemIds = [...new Set(ranges.map((r) => r.systemId))];
  const found = await prisma.solarSystem.findMany({
    where: { id: { in: systemIds } },
    select: { id: true },
  });
  const known = new Set(found.map((s) => s.id));
  const missing = systemIds.filter((id) => !known.has(id));
  if (missing.length > 0)
    throw badInput(`Unknown solar system: ${missing.join(', ')}`);
}

/**
 * Parses ranges and checks what both creating and editing a report require:
 * every system exists and the ranges hold 1 to 5000 killmails. Throws
 * BAD_USER_INPUT otherwise. Returns the canonical ranges.
 */
async function checkedRanges(input: RangeInput[]): Promise<BattleRange[]> {
  const ranges = parseRanges(input);

  await assertKnownSystems(ranges);

  const kills = await countBattleKills(ranges);
  if (kills < 1) throw badInput('No killmails found in these ranges');
  if (kills > MAX_KILLS)
    throw badInput(
      `These ranges hold ${kills} killmails; at most ${MAX_KILLS} are allowed`,
    );
  return ranges;
}

/** The automatic split of a fight's units into teams. */
const autoTeams = (raw: BattleRaw): Teams =>
  splitTeams(
    raw.units.map((u) => ({ key: u.key, size: u.involvedKills })),
    raw.edges,
  );

/**
 * Validates, counts, aggregates and stores a new report with its automatic
 * team split, owned by the character who created it. Every call opens a new
 * report: two players, or one player twice, may save the same ranges and each
 * gets a report of their own (2026-12-19). Reports with the same ranges still
 * share the computed killmail data, which is cached by the ranges hash.
 */
export async function createBattleReport(
  input: RangeInput[],
  now: Date,
  creatorCharacterId: number,
): Promise<StoredBattleReport> {
  const ranges = await checkedRanges(input);
  const raw = await getBattleRaw(ranges, now);
  const stats = battleStats(raw);
  const row = await prisma.battleReport.create({
    data: {
      id: newReportId(),
      ranges: serializeRanges(ranges) as unknown as Prisma.InputJsonValue,
      ranges_hash: rangesHash(ranges),
      teams: autoTeams(raw),
      creator_character_id: creatorCharacterId,
      kills: stats.kills,
      pilots: stats.pilots,
      isk_destroyed: stats.iskDestroyed,
      unit_ships: stats.unitShips,
    },
  });
  return toStored(row);
}

/** Per unit key, `[shipTypeId, pilots]` pairs, most flown first. */
export type UnitShips = Record<string, [number, number][]>;

export interface BattleStats {
  kills: number;
  pilots: number;
  iskDestroyed: number;
  unitShips: UnitShips;
}

/**
 * The hulls each unit flew, for the list's ship tiles: pilots per type, most
 * flown first and then by type id, so the same fight always serialises the
 * same way and an unchanged report is not rewritten. An unnamed hull (type 0)
 * has no image and is left out.
 */
export function unitShips(raw: BattleRaw): UnitShips {
  const result: UnitShips = {};
  for (const ship of raw.ships) {
    if (ship.shipTypeId === 0) continue;
    (result[ship.unitKey] ??= []).push([ship.shipTypeId, ship.pilots]);
  }
  for (const list of Object.values(result))
    list.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  return result;
}

/** The report list's totals, defined exactly as the report's own summary. */
export function battleStats(raw: BattleRaw): BattleStats {
  return {
    kills: raw.killCount,
    pilots: raw.pilots.length,
    iskDestroyed: raw.units.reduce((sum, unit) => sum + unit.iskLost, 0),
    unitShips: unitShips(raw),
  };
}

/**
 * Brings a saved report's list totals up to date with the killmails read
 * now, so kills that arrived after saving reach the list. A row whose totals
 * have not changed is not written. Called from the summary field, so reading a
 * report writes; a failed write is logged and never fails the read, because
 * the report itself was computed and only the list would be stale.
 */
export async function syncBattleReportStats(
  id: string,
  rangesHashRead: string,
  raw: BattleRaw,
): Promise<void> {
  const { kills, pilots, iskDestroyed, unitShips: ships } = battleStats(raw);
  const shipsJson = JSON.stringify(ships);
  try {
    await prisma.$executeRaw`
    UPDATE battle_reports
    SET kills = ${kills}, pilots = ${pilots}, isk_destroyed = ${iskDestroyed},
      unit_ships = ${shipsJson}::jsonb
    WHERE id = ${id}
      -- A read that began before the owner changed the ranges must not
      -- write the old ranges' totals over the new ones.
      AND ranges_hash = ${rangesHashRead}
      AND (kills IS DISTINCT FROM ${kills}
        OR pilots IS DISTINCT FROM ${pilots}
        OR isk_destroyed IS DISTINCT FROM ${iskDestroyed}::double precision
        OR unit_ships IS DISTINCT FROM ${shipsJson}::jsonb)`;
  } catch (error) {
    logger.warn(`Battle report ${id}: list totals not updated`, { error });
  }
}

/**
 * Counts one view of a report. The page calls it once per browser session,
 * so a reload does not count again; nothing about the visitor is stored.
 * False when no report has the id.
 */
export async function recordBattleReportView(id: string): Promise<boolean> {
  if (!isReportId(id)) return false;
  const updated = await prisma.$executeRaw`
    UPDATE battle_reports SET views = views + 1 WHERE id = ${id}`;
  return updated > 0;
}

export async function loadBattleReport(
  id: string,
): Promise<StoredBattleReport | null> {
  if (!isReportId(id)) return null;
  const row = await prisma.battleReport.findUnique({ where: { id } });
  return row ? toStored(row) : null;
}

/**
 * The teams to show now: the saved teams stay put, units that appeared after
 * the report was saved are placed, saved units absent from the data drop out.
 * A saved team whose units have all dropped out stays, empty, so letters do
 * not shift.
 */
export function resolveTeams(saved: Teams, raw: BattleRaw): Teams {
  const teams = splitTeams(
    raw.units.map((u) => ({ key: u.key, size: u.involvedKills })),
    raw.edges,
    saved,
  );
  const present = new Set(raw.units.map((u) => u.key));
  return teams.map((team) => team.filter((key) => present.has(key)));
}

/**
 * Saves a report's ranges and teams, for its creator only: one Update for
 * whatever the owner changed. A report saved before ownership existed has no
 * creator and cannot be edited. The ranges are checked as on create. Teams
 * sent are checked for shape, then carried over to the new data with
 * resolveTeams, as the saved placement is when none are sent. The totals the
 * list shows are rewritten with the ranges, and the list page is cleared.
 */
export async function updateBattleReport(
  id: string,
  input: RangeInput[],
  teams: Teams | null | undefined,
  now: Date,
  characterId: number,
): Promise<StoredBattleReport> {
  const row = isReportId(id)
    ? await prisma.battleReport.findUnique({ where: { id } })
    : null;
  if (!row) throw notFound(`No battle report ${id}`);
  if (
    row.creator_character_id === null ||
    row.creator_character_id !== characterId
  )
    throw forbidden("Only the report's creator can change it");
  if (teams) {
    const problem = teamsProblem(teams);
    if (problem) throw badInput(problem);
  }

  const ranges = await checkedRanges(input);
  const raw = await getBattleRaw(ranges, now);
  const stored = toStored(row);

  // The list reads the teams column as stored, so it has to follow the new
  // ranges here rather than only on the report page. Teams sent were moved
  // on screen against the old ranges: units the new ranges bring are placed,
  // units no longer in the fight (and any stray key) drop out, and a team
  // left empty goes. Without teams the saved placement is carried over the
  // same way, and the teams are split anew when one would be left empty.
  let nextTeams: Teams;
  if (teams) {
    const carried = resolveTeams(teams, raw).filter((team) => team.length);
    nextTeams = carried.length >= 2 ? carried : autoTeams(raw);
  } else {
    const carried = resolveTeams(stored.teams, raw);
    nextTeams = teamsProblem(carried) ? autoTeams(raw) : carried;
  }

  const stats = battleStats(raw);
  const updated = await prisma.battleReport.update({
    where: { id },
    data: {
      ranges: serializeRanges(ranges) as unknown as Prisma.InputJsonValue,
      ranges_hash: rangesHash(ranges),
      teams: nextTeams,
      kills: stats.kills,
      pilots: stats.pilots,
      isk_destroyed: stats.iskDestroyed,
      unit_ships: stats.unitShips,
    },
  });
  // The report is saved; a list that stays stale until its TTL is not worth
  // failing the save over.
  try {
    await invalidateBattleReportListPage(id);
  } catch (error) {
    logger.warn(`Battle report ${id}: list page not cleared`, { error });
  }
  return toStored(updated);
}

/**
 * Deletes a report for good, for its creator only, as only they may change
 * it. The killmail data it was computed from is untouched, and so is the
 * cache of that data, which other reports with the same ranges share. The
 * report's list page is cleared first, as finding the page reads the report's
 * own row; later pages shift by one and catch up within their TTL, as they
 * do when a report is created.
 */
export async function deleteBattleReport(
  id: string,
  characterId: number,
): Promise<boolean> {
  const row = isReportId(id)
    ? await prisma.battleReport.findUnique({ where: { id } })
    : null;
  if (!row) throw notFound(`No battle report ${id}`);
  if (
    row.creator_character_id === null ||
    row.creator_character_id !== characterId
  )
    throw forbidden("Only the report's creator can delete it");
  try {
    await invalidateBattleReportListPage(id);
  } catch (error) {
    logger.warn(`Battle report ${id}: list page not cleared`, { error });
  }
  await prisma.battleReport.delete({ where: { id } });
  return true;
}
