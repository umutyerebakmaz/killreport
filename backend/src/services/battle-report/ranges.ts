import { createHash } from 'node:crypto';
import { GraphQLError } from 'graphql';

export interface BattleRange {
  systemId: number;
  start: Date;
  end: Date;
}

export interface RangeInput {
  systemId: number;
  start: string;
  end: string;
}

const MAX_RANGES = 10;
/**
 * The window from the earliest start to the latest end: 24 hours, plus the
 * rest of the end minute, which the form includes whole (`HH:mm:59.999`).
 */
const MAX_WINDOW_MS = 24 * 60 * 60 * 1000 + 59_999;
/** ISO 8601 with a mandatory Z: a time is never read as local. */
const UTC_ISO =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d{1,3})?)?Z$/;

const badInput = (message: string) =>
  new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } });

function parseTime(value: string): Date {
  const match = UTC_ISO.exec(value);
  const time = match ? new Date(value) : null;
  // Date rolls 2026-02-30 over to 03-02: the parsed parts must equal the input.
  const [year, month, day, hour, minute] = (match ?? []).slice(1).map(Number);
  if (
    !time ||
    time.getUTCFullYear() !== year ||
    time.getUTCMonth() + 1 !== month ||
    time.getUTCDate() !== day ||
    time.getUTCHours() !== hour ||
    time.getUTCMinutes() !== minute
  )
    throw badInput(`"${value}" is not an ISO 8601 UTC time ending in Z`);
  return time;
}

/** Time order, as the fight went; ranges that start together go by system. */
const byTime = (a: BattleRange, b: BattleRange) =>
  a.start.getTime() - b.start.getTime() || a.systemId - b.systemId;

/**
 * Validates the ranges and returns them canonical: ordered by start then
 * system, with overlapping or touching ranges in one system merged. The ranges
 * must fit in one 24-hour window, earliest start to latest end: a fight spread
 * over eight systems for the same 13 hours is 13 hours, not 104. What a report
 * costs is bounded by its kill count, which the service caps. Whether a system
 * exists is not checked here.
 */
export function parseRanges(input: RangeInput[]): BattleRange[] {
  if (input.length < 1 || input.length > MAX_RANGES)
    throw badInput(`Provide between 1 and ${MAX_RANGES} ranges`);

  const sorted = input
    .map(({ systemId, start, end }) => {
      if (!Number.isInteger(systemId) || systemId < 1)
        throw badInput('systemId must be a positive integer');
      const range = { systemId, start: parseTime(start), end: parseTime(end) };
      if (range.start >= range.end)
        throw badInput('A range must start before it ends');
      return range;
    })
    .sort(
      (a, b) =>
        a.systemId - b.systemId || a.start.getTime() - b.start.getTime(),
    );

  const merged: BattleRange[] = [];
  for (const range of sorted) {
    const last = merged[merged.length - 1];
    if (last && last.systemId === range.systemId && range.start <= last.end) {
      if (range.end > last.end) last.end = range.end;
    } else {
      merged.push({ ...range });
    }
  }

  const first = Math.min(...merged.map((r) => r.start.getTime()));
  const last = Math.max(...merged.map((r) => r.end.getTime()));
  if (last - first > MAX_WINDOW_MS)
    throw badInput('The ranges must fit in one 24-hour window');

  return merged.sort(byTime);
}

export function serializeRanges(ranges: BattleRange[]): RangeInput[] {
  return ranges.map((r) => ({
    systemId: r.systemId,
    start: r.start.toISOString(),
    end: r.end.toISOString(),
  }));
}

/** Saved ranges in time order: older reports were saved ordered by system. */
export function deserializeRanges(ranges: RangeInput[]): BattleRange[] {
  return ranges
    .map((r) => ({
      systemId: r.systemId,
      start: new Date(r.start),
      end: new Date(r.end),
    }))
    .sort(byTime);
}

/** sha256 hex of the canonical JSON: equal ranges give equal hashes. */
export function rangesHash(ranges: BattleRange[]): string {
  return createHash('sha256')
    .update(JSON.stringify(serializeRanges(ranges)))
    .digest('hex');
}
