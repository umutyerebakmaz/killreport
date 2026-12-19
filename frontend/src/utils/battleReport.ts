/** Teams as unit keys; index 0 is team A, 1 team B, and so on. */
export type Teams = string[][];

/** A report has at most this many teams. */
export const MAX_TEAMS = 4;

interface UnitTotals {
  key: string;
  pilots: number;
  iskLost: number;
  shipsLost: number;
  damageDealt: number;
}

/** A ship lost in the report, with the units that shot it. */
interface LossTotals {
  unitKey: string;
  value: number;
  attackerUnitKeys: string[];
}

export interface TeamTotals {
  pilots: number;
  iskLost: number;
  /**
   * Value of the other teams' losses that this team had an attacker on. A
   * loss shot by two teams counts in full for both; a team's own losses and
   * losses only NPCs shot count for nobody.
   */
  iskDestroyed: number;
  shipsLost: number;
  damageDealt: number;
  /** ISK destroyed / (destroyed + lost); null when the team did neither. */
  efficiency: number | null;
}

const HOUR_MS = 60 * 60 * 1000;

/** `A` for team 0, `B` for team 1, and so on. */
export function teamLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

/** Moves a unit to team `target`; returns new teams, the input untouched. */
export function moveUnit(teams: Teams, key: string, target: number): Teams {
  return teams.map((team, index) => {
    const rest = team.filter((k) => k !== key);
    return index === target ? [...rest, key] : rest;
  });
}

/** Adds an empty team at the end, unless there are already MAX_TEAMS. */
export function addTeam(teams: Teams): Teams {
  return teams.length >= MAX_TEAMS ? teams : [...teams, []];
}

/** The teams to save: an empty team is not saved, later letters move up. */
export function withoutEmptyTeams(teams: Teams): Teams {
  return teams.filter((team) => team.length > 0);
}

/** Same teams in the same order; the order inside a team does not matter. */
export function sameTeams(x: Teams, y: Teams): boolean {
  if (x.length !== y.length) return false;
  return x.every((team, index) => {
    const other = new Set(y[index]);
    return team.length === other.size && team.every((key) => other.has(key));
  });
}

export function teamTotals(
  units: UnitTotals[],
  losses: LossTotals[],
  teams: Teams,
): TeamTotals[] {
  const sums = teams.map(() => ({
    pilots: 0,
    iskLost: 0,
    iskDestroyed: 0,
    shipsLost: 0,
    damageDealt: 0,
  }));
  const teamOf = new Map<string, number>();
  teams.forEach((team, index) => team.forEach((key) => teamOf.set(key, index)));
  for (const unit of units) {
    const index = teamOf.get(unit.key);
    if (index === undefined) continue;
    sums[index].pilots += unit.pilots;
    sums[index].iskLost += unit.iskLost;
    sums[index].shipsLost += unit.shipsLost;
    sums[index].damageDealt += unit.damageDealt;
  }
  for (const loss of losses) {
    const victimTeam = teamOf.get(loss.unitKey);
    const shooters = new Set<number>();
    for (const key of loss.attackerUnitKeys) {
      const index = teamOf.get(key);
      if (index !== undefined && index !== victimTeam) shooters.add(index);
    }
    for (const index of shooters) sums[index].iskDestroyed += loss.value;
  }
  return sums.map((team) => {
    const both = team.iskDestroyed + team.iskLost;
    return { ...team, efficiency: both > 0 ? team.iskDestroyed / both : null };
  });
}

/** Rows grouped by the team of their unit; rows of unplaced units are left out. */
export function byTeam<T extends { unitKey: string }>(
  rows: T[],
  teams: Teams,
): T[][] {
  const result: T[][] = teams.map(() => []);
  const teamOf = new Map<string, number>();
  teams.forEach((team, index) => team.forEach((key) => teamOf.set(key, index)));
  for (const row of rows) {
    const index = teamOf.get(row.unitKey);
    if (index !== undefined) result[index].push(row);
  }
  return result;
}

function toUtcIso(ms: number): string {
  return new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export function battleReportNewUrl(
  systemId: number,
  killmailTime: string,
): string {
  const kill = Date.parse(killmailTime);
  const params = new URLSearchParams({
    system: String(systemId),
    start: toUtcIso(kill - HOUR_MS),
    end: toUtcIso(kill + HOUR_MS),
  });
  return `/battle-reports/new?${params.toString()}`;
}

/** True for an ISO 8601 time that ends in `Z` and parses; a Z-less time would be read as local. */
function isUtcIso(text: string): boolean {
  return text.endsWith('Z') && !Number.isNaN(Date.parse(text));
}

export function rangeFromSearchParams(
  params: URLSearchParams,
): { systemId: number; start: string; end: string } | null {
  const system = params.get('system');
  const start = params.get('start');
  const end = params.get('end');
  if (!system || !start || !end) return null;
  const systemId = Number(system);
  if (!Number.isInteger(systemId)) return null;
  if (!isUtcIso(start) || !isUtcIso(end)) return null;
  return { systemId, start, end };
}

/** ISO 8601 time -> `YYYY-MM-DD HH:mm`, always in UTC. */
export function isoToDisplay(iso: string): string {
  return new Date(Date.parse(iso)).toISOString().slice(0, 16).replace('T', ' ');
}

const DISPLAY_TIME = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/;

/**
 * `YYYY-MM-DD HH:mm` (UTC) -> `YYYY-MM-DDTHH:mm:00Z`; null when the text is not
 * a real date and time. Built from UTC parts, so the machine's zone never
 * enters into it.
 */
export function displayToIso(text: string): string | null {
  const match = DISPLAY_TIME.exec(text.trim());
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const exists =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute;
  return exists ? toUtcIso(date.getTime()) : null;
}

interface Named {
  name: string;
  ticker?: string;
}

/** What a unit is called on screen; falls back to its key's id until ESI has
 *  filled the entity in. */
export function unitLabel(unit: {
  key: string;
  alliance?: Named | null;
  corporation?: Named | null;
  character?: { name: string } | null;
}): { name: string; ticker: string | null } {
  const entity: Named | null =
    unit.alliance ?? unit.corporation ?? unit.character ?? null;
  if (entity) {
    return {
      name: entity.name,
      ticker: entity.ticker ?? null,
    };
  }
  const [kind, id] = unit.key.split(':');
  const label = kind.charAt(0).toUpperCase() + kind.slice(1);
  return { name: `${label} ${id}`, ticker: null };
}

export function pilotLabel(pilot: {
  characterId: number;
  character?: { name: string } | null;
}): string {
  return pilot.character?.name ?? `Character ${pilot.characterId}`;
}

export function corporationLabel(row: {
  corporationId: number;
  corporation?: Named | null;
}): string {
  return row.corporation?.name ?? `Corporation ${row.corporationId}`;
}

export const UNKNOWN_SHIP = 'Unknown ship';

interface PilotShipLike {
  damageDealt: number;
  lossValue?: number | null;
}

export function pilotLossValue(pilot: { ships: PilotShipLike[] }): number {
  return pilot.ships.reduce((sum, ship) => sum + (ship.lossValue ?? 0), 0);
}

export function pilotDamage(pilot: { ships: PilotShipLike[] }): number {
  return pilot.ships.reduce((sum, ship) => sum + ship.damageDealt, 0);
}

/** The two capsule hulls: the standard one and Genolution's 'Auroral' 197-variant. */
const CAPSULE_TYPE_IDS = new Set([670, 33328]);

export function isCapsule(typeId: number | null | undefined): boolean {
  return typeId != null && CAPSULE_TYPE_IDS.has(typeId);
}

/** Damage as a fight report reads it: `412`, `32.3k`, `384k`, `1.28M`. */
export function formatDamage(damage: number): string {
  const n = Math.round(damage);
  if (n < 1_000) return n.toLocaleString('en-US');
  if (n < 1_000_000) return `${(n / 1_000).toFixed(n < 100_000 ? 1 : 0)}k`;
  return `${(n / 1_000_000).toFixed(2)}M`;
}

interface PilotShipSummaryLike {
  shipType?: { id: number } | null;
  damageDealt: number;
  kills: number;
  lossValue?: number | null;
  lossKillmailId?: number | null;
  damageTaken?: number | null;
}

/**
 * One pilot's fight in a line: the hull to lead with — the one that did the
 * most damage, a lost one first on a tie, a capsule only when it flew nothing
 * else — and the totals over every ship. Tanked damage counts hulls only.
 */
export function pilotSummary<S extends PilotShipSummaryLike>(ships: S[]) {
  const hulls = ships.filter((s) => !isCapsule(s.shipType?.id));
  const lost = ships.filter((s) => s.lossKillmailId);
  const lostHulls = hulls.filter((s) => s.lossKillmailId);
  // A killmail may leave an attacker's hull out: that entry has no name, and
  // it never leads while a named ship exists — a named hull first, then a
  // named capsule, and an unnamed one only when nothing is named.
  const named = ships.filter((s) => s.shipType);
  const namedHulls = named.filter((s) => !isCapsule(s.shipType?.id));
  const pool =
    namedHulls.length > 0 ? namedHulls : named.length > 0 ? named : ships;
  const [primary = null] = [...pool].sort(
    (x, y) =>
      y.damageDealt - x.damageDealt ||
      Number(Boolean(y.lossKillmailId)) - Number(Boolean(x.lossKillmailId)),
  );
  return {
    primary,
    damage: ships.reduce((sum, s) => sum + s.damageDealt, 0),
    kills: ships.reduce((sum, s) => sum + s.kills, 0),
    lossValue: ships.reduce((sum, s) => sum + (s.lossValue ?? 0), 0),
    tanked:
      lostHulls.length > 0
        ? lostHulls.reduce((sum, s) => sum + (s.damageTaken ?? 0), 0)
        : null,
    lostShip: lostHulls.length > 0,
    lostPod: lost.some((s) => isCapsule(s.shipType?.id)),
    /** The killmail to link the row to, when the pilot lost exactly one ship. */
    lossKillmailId: lost.length === 1 ? (lost[0].lossKillmailId ?? null) : null,
  };
}

/**
 * The ships a pilot's row lists: the unnamed hull a killmail left out is
 * dropped once any ship is named, kept only when it is all there is. Its
 * damage and kills still count in the row's totals.
 */
export function shownShips<S extends { shipType?: unknown }>(ships: S[]): S[] {
  const named = ships.filter((s) => s.shipType);
  return named.length > 0 ? named : ships;
}

/** Loss value descending, then damage dealt descending. */
export function sortPilots<T extends { ships: PilotShipLike[] }>(
  pilots: T[],
): T[] {
  return [...pilots].sort(
    (x, y) =>
      pilotLossValue(y) - pilotLossValue(x) || pilotDamage(y) - pilotDamage(x),
  );
}

type HullLike = { id: number; name: string };

export interface ShipRow<S extends HullLike = HullLike> {
  shipTypeId: number;
  name: string;
  /** The hull as the query gave it, for its tier and group. */
  shipType: S;
  pilots: number;
  lost: number;
  iskLost: number;
}

/**
 * One row per (team, hull): the per-unit rows of every unit on a team folded
 * together, the most flown hull first so the table reads as the fleet that
 * came, the costlier loss first on a tie. Unplaced units are left out, and so
 * is the unnamed hull: a killmail that leaves an attacker's ship out says
 * nothing of the fleet, the pilot is counted under the hull they are known to
 * have flown, and a loss always names its hull, so nothing lost goes missing.
 */
export function shipsByTeam<S extends HullLike>(
  ships: {
    unitKey: string;
    shipType?: S | null;
    pilots: number;
    lost: number;
    iskLost: number;
  }[],
  teams: Teams,
): ShipRow<S>[][] {
  const fold = (rows: typeof ships): ShipRow<S>[] => {
    const merged = new Map<string, ShipRow<S>>();
    for (const row of rows) {
      const shipType = row.shipType;
      if (!shipType) continue;
      const mapKey = String(shipType.id);
      const existing = merged.get(mapKey);
      if (existing) {
        existing.pilots += row.pilots;
        existing.lost += row.lost;
        existing.iskLost += row.iskLost;
      } else {
        merged.set(mapKey, {
          shipTypeId: shipType.id,
          name: shipType.name,
          shipType,
          pilots: row.pilots,
          lost: row.lost,
          iskLost: row.iskLost,
        });
      }
    }
    return [...merged.values()].sort(
      (x, y) => y.pilots - x.pilots || y.iskLost - x.iskLost,
    );
  };
  return byTeam(ships, teams).map(fold);
}

type FleetHull = { id: number; group?: { name: string } | null };

export interface FleetHullCount<S> {
  hull: S;
  pilots: number;
}

export interface FleetClass<S extends FleetHull = FleetHull> {
  name: string;
  /** Pilots of this class on each team, team A first. */
  counts: number[];
  total: number;
  /** Each team's hulls of this class, the most flown first. */
  hulls: FleetHullCount<S>[][];
}

/**
 * What each team brought, by ship class (the hull's group): pilots per class
 * per team, the class most flown across the fight first, and under each class
 * every team's hulls of it. Capsules are left out, as every pilot ends in one
 * and they say nothing of the fleet. Past the `top` classes the rest, and any
 * hull without a group, fold into Other, so the table never grows past
 * top + 1 rows. `max` is the largest single cell, the length every bar is
 * scaled against.
 */
export function fleetComposition<S extends FleetHull>(
  teams: { shipTypeId: number; pilots: number; shipType?: S | null }[][],
  top = 8,
): { classes: FleetClass<S>[]; max: number; teamPilots: number[] } {
  /** One class as it is gathered: per team, hull id -> its pilots. */
  type Gathering = {
    counts: number[];
    hulls: Map<number, FleetHullCount<S>>[];
  };
  const gathering = (): Gathering => ({
    counts: teams.map(() => 0),
    hulls: teams.map(() => new Map()),
  });
  const add = (
    into: Gathering,
    index: number,
    hull: S | null,
    pilots: number,
  ) => {
    into.counts[index] += pilots;
    if (!hull) return;
    const seen = into.hulls[index].get(hull.id);
    if (seen) seen.pilots += pilots;
    else into.hulls[index].set(hull.id, { hull, pilots });
  };

  const byName = new Map<string, Gathering>();
  const other = gathering();
  const teamPilots = teams.map(() => 0);
  teams.forEach((ships, index) => {
    for (const ship of ships) {
      if (isCapsule(ship.shipTypeId)) continue;
      teamPilots[index] += ship.pilots;
      const hull = ship.shipType ?? null;
      const name = hull?.group?.name;
      if (!name) {
        add(other, index, hull, ship.pilots);
        continue;
      }
      const entry = byName.get(name) ?? gathering();
      add(entry, index, hull, ship.pilots);
      byName.set(name, entry);
    }
  });

  const sum = (counts: number[]) => counts.reduce((a, b) => a + b, 0);
  const sorted = [...byName.entries()].sort(
    ([x, a], [y, b]) => sum(b.counts) - sum(a.counts) || x.localeCompare(y),
  );
  for (const [, rest] of sorted.slice(top))
    rest.hulls.forEach((hulls, index) => {
      for (const { hull, pilots } of hulls.values())
        add(other, index, hull, pilots);
    });
  const finish = (
    name: string,
    { counts, hulls }: Gathering,
  ): FleetClass<S> => ({
    name,
    counts,
    total: sum(counts),
    hulls: hulls.map((team) =>
      [...team.values()].sort((x, y) => y.pilots - x.pilots),
    ),
  });
  const classes = sorted
    .slice(0, top)
    .map(([name, entry]) => finish(name, entry));
  if (sum(other.counts) > 0) classes.push(finish('Other', other));
  const max = Math.max(0, ...classes.flatMap((row) => row.counts));
  return { classes, max, teamPilots };
}

/** Losses of each team, oldest first. */
export function lossesByTeam<T extends { unitKey: string; time: string }>(
  losses: T[],
  teams: Teams,
): T[][] {
  const byTime = (x: T, y: T) => Date.parse(x.time) - Date.parse(y.time);
  return byTeam(losses, teams).map((rows) => [...rows].sort(byTime));
}

/** ISO 8601 time -> `HH:mm:ss`, always in UTC. */
export function isoToUtcTime(iso: string): string {
  return new Date(Date.parse(iso)).toISOString().slice(11, 19);
}

/** Span between two ISO times as `1h 05m` / `42m`; null if either is missing. */
export function durationLabel(
  from: string | null | undefined,
  to: string | null | undefined,
): string | null {
  if (!from || !to) return null;
  const minutes = Math.max(
    0,
    Math.round((Date.parse(to) - Date.parse(from)) / 60000),
  );
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

/** Most pilots first, as a fleet is sized; ties keep the larger ISK loss first. */
export function sortUnits<T extends { iskLost: number; pilots: number }>(
  units: T[],
): T[] {
  return [...units].sort(
    (x, y) => y.pilots - x.pilots || y.iskLost - x.iskLost,
  );
}

/** The unit's own detail page, once its entity is fetched. */
export function unitHref(unit: {
  alliance?: { id: number } | null;
  corporation?: { id: number } | null;
  character?: { id: number } | null;
}): string | null {
  if (unit.alliance) return `/alliances/${unit.alliance.id}`;
  if (unit.corporation) return `/corporations/${unit.corporation.id}`;
  if (unit.character) return `/characters/${unit.character.id}`;
  return null;
}

/** True when the ISO times do not all fall on the same UTC day. */
export function spansMultipleUtcDays(times: string[]): boolean {
  return (
    new Set(
      times.map((t) => new Date(Date.parse(t)).toISOString().slice(0, 10)),
    ).size > 1
  );
}

/** `HH:mm:ss` UTC, or `YYYY-MM-DD HH:mm:ss` when the report crosses days. */
export function formatLossTime(iso: string, withDate: boolean): string {
  const time = isoToUtcTime(iso);
  return withDate
    ? `${new Date(Date.parse(iso)).toISOString().slice(0, 10)} ${time}`
    : time;
}

/** Kill time as `YYYY-MM-DD HH:mm UTC`; null when missing. */
export function killTimeLabel(iso: string | null | undefined): string | null {
  return iso ? `${isoToDisplay(iso)} UTC` : null;
}

/** `1 kill` / `3 kills`. */
export function killsLabel(kills: number): string {
  return `${kills} ${kills === 1 ? 'kill' : 'kills'}`;
}

const SPAN_DAY = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  month: 'short',
  day: 'numeric',
});

/**
 * A report's span for the list: `Dec 5, 15:00–17:00 UTC`, or both days when
 * it crosses midnight UTC. The duration is shown on its own.
 */
export function reportSpanLabel(start: string, end: string): string {
  const day = (iso: string) => SPAN_DAY.format(new Date(Date.parse(iso)));
  const time = (iso: string) => isoToUtcTime(iso).slice(0, 5);
  const span =
    start.slice(0, 10) === end.slice(0, 10)
      ? `${day(start)}, ${time(start)}–${time(end)}`
      : `${day(start)}, ${time(start)} – ${day(end)}, ${time(end)}`;
  return `${span} UTC`;
}

/**
 * The whole span of a report's ranges, from the earliest start to the latest
 * end; null without ranges. ISO 8601 UTC strings compare in time order.
 */
export function rangesSpan(
  ranges: { start: string; end: string }[],
): { start: string; end: string } | null {
  if (ranges.length === 0) return null;
  return {
    start: ranges.reduce(
      (min, r) => (r.start < min ? r.start : min),
      ranges[0].start,
    ),
    end: ranges.reduce((max, r) => (r.end > max ? r.end : max), ranges[0].end),
  };
}

/** Each range's solar system once, in saved order. */
export function uniqueSystems<S extends { id: number }>(
  ranges: { solarSystem: S }[],
): S[] {
  const seen = new Map<number, S>();
  for (const { solarSystem } of ranges)
    if (!seen.has(solarSystem.id)) seen.set(solarSystem.id, solarSystem);
  return [...seen.values()];
}

/**
 * Each team's ISK destroyed as it grew, for the timeline's step lines: one
 * [ms, total] point per loss the team scored, by the rule of `teamTotals` — a
 * loss counts for every team with a shooter on it other than the victim's.
 * Every line starts at 0 on the first loss and runs to the last, so all of
 * them span the same stretch of time. Empty without losses.
 */
export function destroyedOverTime(
  losses: (LossTotals & { time: string })[],
  teams: Teams,
): [number, number][][] {
  if (losses.length === 0) return teams.map(() => []);
  const teamOf = new Map<string, number>();
  teams.forEach((team, index) => team.forEach((key) => teamOf.set(key, index)));
  const ordered = [...losses].sort(
    (x, y) => Date.parse(x.time) - Date.parse(y.time),
  );
  const first = Date.parse(ordered[0].time);
  const last = Date.parse(ordered[ordered.length - 1].time);
  const sums = teams.map(() => 0);
  const series: [number, number][][] = teams.map(() => [[first, 0]]);
  for (const loss of ordered) {
    const victimTeam = teamOf.get(loss.unitKey);
    const shooters = new Set<number>();
    for (const key of loss.attackerUnitKeys) {
      const index = teamOf.get(key);
      if (index !== undefined && index !== victimTeam) shooters.add(index);
    }
    for (const index of shooters) {
      sums[index] += loss.value;
      series[index].push([Date.parse(loss.time), sums[index]]);
    }
  }
  for (const [index, points] of series.entries())
    if (points[points.length - 1][0] !== last) points.push([last, sums[index]]);
  return series;
}

/**
 * A loss's icon on the timeline: every hull at 32px, a capsule at half that,
 * so a pod reads as the afterthought it is beside the ship that died first.
 */
export function lossIconSize(typeId: number | null | undefined): number {
  return isCapsule(typeId) ? 16 : 32;
}

/** The first `max` items, and how many did not fit. */
export function splitForDisplay<T>(
  items: T[],
  max: number,
): { shown: T[]; hidden: number } {
  return {
    shown: items.slice(0, max),
    hidden: Math.max(0, items.length - max),
  };
}

/**
 * True the first time a report is opened in this browser session, so the
 * page counts one view and a reload does not count again. A browser that
 * refuses storage counts every open rather than none.
 */
export function claimReportView(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  id: string,
): boolean {
  const key = `battle-report-viewed:${id}`;
  try {
    if (storage.getItem(key)) return false;
    storage.setItem(key, '1');
  } catch {
    // Private mode or blocked storage: count it.
  }
  return true;
}
