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

export function rangeFromSearchParams(
  params: URLSearchParams,
): { systemId: number; start: string; end: string } | null {
  const system = params.get('system');
  const start = params.get('start');
  const end = params.get('end');
  if (!system || !start || !end) return null;
  const systemId = Number(system);
  if (!Number.isInteger(systemId)) return null;
  if (Number.isNaN(Date.parse(start)) || Number.isNaN(Date.parse(end))) {
    return null;
  }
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
