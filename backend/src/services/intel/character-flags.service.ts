import redis from '@services/redis';
import { getPilotStats } from './intel-pilot-stats.service';
import type { IntelFlagCount } from './types';

/** Flags move with every killmail; five minutes, like other live data. */
const CACHE_TTL_SECONDS = 300;

/**
 * One character's Intel flags over the last 30 days, the same rules the
 * Intel Report's Local applies (see docs/intel/pilot-flags.md). For pages
 * that show a single pilot, such as a killmail's victim; a character
 * Killreport has no record of has none.
 */
export async function getCharacterFlags(
  characterId: number,
  now: Date,
): Promise<IntelFlagCount[]> {
  const cacheKey = `intel:character-flags:${characterId}`;
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached) as IntelFlagCount[];

  const stats = await getPilotStats([characterId], now);
  const flags = stats.get(characterId)?.flagCounts ?? [];
  await redis.setex(cacheKey, CACHE_TTL_SECONDS, JSON.stringify(flags));
  return flags;
}
