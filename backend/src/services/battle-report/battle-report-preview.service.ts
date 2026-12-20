import { countBattleKills, getBattleRaw } from './battle-report-data.service';
import { MAX_KILLS, assertKnownSystems } from './battle-report.service';
import { parseRanges, type BattleRange, type RangeInput } from './ranges';
import type { BattleRangeStats } from './types';

/** One row of the form as typed, with what its range holds. */
export interface BattlePreviewRow extends BattleRange {
  killCount: number;
  /** The row's totals; null when the whole set is past the kill limit. */
  stats: BattleRangeStats | null;
}

export interface BattlePreview {
  /** Distinct killmails over every row, as a saved report would count them. */
  killCount: number;
  /** True when a report with these rows could be saved: 1 to 5000 kills. */
  withinLimits: boolean;
  ranges: BattlePreviewRow[];
}

/**
 * What each row of a Battle Report form would bring in, before anything is
 * saved: the Analyze step. The rows are checked as a report's ranges are and a
 * malformed one fails the whole request, but each row is then counted on its
 * own, in the order typed and without merging, so a row with no kills shows
 * next to the others rather than hiding them. Past the kill limit only the
 * counts are returned: the full aggregation is skipped. The aggregation is
 * getBattleRaw, which caches by the rows' hash, so analysing the same rows
 * again, or saving them, reads Redis.
 */
export async function previewBattleReport(
  input: RangeInput[],
  now: Date,
): Promise<BattlePreview> {
  const all = parseRanges(input);
  await assertKnownSystems(all);
  const rows = input.map((row) => parseRanges([row])[0]);

  const killCount = await countBattleKills(all);
  const withinLimits = killCount >= 1 && killCount <= MAX_KILLS;

  if (killCount > MAX_KILLS) {
    const counts = await Promise.all(
      rows.map((range) => countBattleKills([range])),
    );
    return {
      killCount,
      withinLimits,
      ranges: rows.map((range, i) => ({
        ...range,
        killCount: counts[i],
        stats: null,
      })),
    };
  }

  const raw = await getBattleRaw(rows, now);
  return {
    killCount,
    withinLimits,
    ranges: rows.map((range, i) => ({
      ...range,
      killCount: raw.ranges[i].killCount,
      stats: raw.ranges[i],
    })),
  };
}
