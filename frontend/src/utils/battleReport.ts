export type Side = 'a' | 'b';

export interface Teams {
  a: string[];
  b: string[];
}

interface UnitTotals {
  key: string;
  pilots: number;
  iskLost: number;
  shipsLost: number;
  damageDealt: number;
}

export interface TeamTotals {
  pilots: number;
  iskLost: number;
  shipsLost: number;
  damageDealt: number;
  /** Enemy losses / (own + enemy losses); null when neither side lost ISK. */
  efficiency: number | null;
}

const HOUR_MS = 60 * 60 * 1000;

export function sideOf(teams: Teams, key: string): Side {
  return teams.b.includes(key) ? 'b' : 'a';
}

export function moveUnit(teams: Teams, key: string): Teams {
  if (teams.b.includes(key)) {
    return { a: [...teams.a, key], b: teams.b.filter((k) => k !== key) };
  }
  return { a: teams.a.filter((k) => k !== key), b: [...teams.b, key] };
}

export function teamTotals(
  units: UnitTotals[],
  teams: Teams,
): Record<Side, TeamTotals> {
  const sums: Record<Side, Omit<TeamTotals, 'efficiency'>> = {
    a: { pilots: 0, iskLost: 0, shipsLost: 0, damageDealt: 0 },
    b: { pilots: 0, iskLost: 0, shipsLost: 0, damageDealt: 0 },
  };
  const placed = {
    a: new Set(teams.a),
    b: new Set(teams.b),
  };
  for (const unit of units) {
    const side: Side | null = placed.a.has(unit.key)
      ? 'a'
      : placed.b.has(unit.key)
        ? 'b'
        : null;
    if (!side) continue;
    sums[side].pilots += unit.pilots;
    sums[side].iskLost += unit.iskLost;
    sums[side].shipsLost += unit.shipsLost;
    sums[side].damageDealt += unit.damageDealt;
  }
  const total = sums.a.iskLost + sums.b.iskLost;
  return {
    a: { ...sums.a, efficiency: total > 0 ? sums.b.iskLost / total : null },
    b: { ...sums.b, efficiency: total > 0 ? sums.a.iskLost / total : null },
  };
}

export function bySide<T extends { unitKey: string }>(
  rows: T[],
  teams: Teams,
): Record<Side, T[]> {
  const result: Record<Side, T[]> = { a: [], b: [] };
  const a = new Set(teams.a);
  const b = new Set(teams.b);
  for (const row of rows) {
    if (a.has(row.unitKey)) result.a.push(row);
    else if (b.has(row.unitKey)) result.b.push(row);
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

/** Loss value descending, then damage dealt descending. */
export function sortPilots<T extends { ships: PilotShipLike[] }>(
  pilots: T[],
): T[] {
  return [...pilots].sort(
    (x, y) =>
      pilotLossValue(y) - pilotLossValue(x) || pilotDamage(y) - pilotDamage(x),
  );
}

export interface ShipRow {
  shipTypeId: number | null;
  name: string;
  pilots: number;
  lost: number;
  iskLost: number;
}

/**
 * One row per (team, hull): the per-unit rows of every unit on a side folded
 * together, biggest ISK loss first. Unplaced units are left out.
 */
export function shipsByTeam(
  ships: {
    unitKey: string;
    shipType?: { id: number; name: string } | null;
    pilots: number;
    lost: number;
    iskLost: number;
  }[],
  teams: Teams,
): Record<Side, ShipRow[]> {
  const sides = bySide(ships, teams);
  const fold = (rows: typeof ships): ShipRow[] => {
    const merged = new Map<string, ShipRow>();
    for (const row of rows) {
      const id = row.shipType?.id ?? null;
      const mapKey = String(id);
      const existing = merged.get(mapKey);
      if (existing) {
        existing.pilots += row.pilots;
        existing.lost += row.lost;
        existing.iskLost += row.iskLost;
      } else {
        merged.set(mapKey, {
          shipTypeId: id,
          name: row.shipType?.name ?? UNKNOWN_SHIP,
          pilots: row.pilots,
          lost: row.lost,
          iskLost: row.iskLost,
        });
      }
    }
    return [...merged.values()].sort(
      (x, y) => y.iskLost - x.iskLost || y.pilots - x.pilots,
    );
  };
  return { a: fold(sides.a), b: fold(sides.b) };
}

/** Losses of each team, oldest first. */
export function lossesByTeam<T extends { unitKey: string; time: string }>(
  losses: T[],
  teams: Teams,
): Record<Side, T[]> {
  const sides = bySide(losses, teams);
  const byTime = (x: T, y: T) => Date.parse(x.time) - Date.parse(y.time);
  return { a: [...sides.a].sort(byTime), b: [...sides.b].sort(byTime) };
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

/** Largest ISK loss first; ties keep the larger pilot count first. */
export function sortUnits<T extends { iskLost: number; pilots: number }>(
  units: T[],
): T[] {
  return [...units].sort(
    (x, y) => y.iskLost - x.iskLost || y.pilots - x.pilots,
  );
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
