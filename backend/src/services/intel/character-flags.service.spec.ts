import { beforeEach, describe, expect, it, vi } from 'vitest';

const { redis, getPilotStats } = vi.hoisted(() => ({
  redis: { get: vi.fn(), setex: vi.fn() },
  getPilotStats: vi.fn(),
}));

vi.mock('@services/redis', () => ({ default: redis, redis }));
vi.mock('./intel-pilot-stats.service', () => ({ getPilotStats }));

import { getCharacterFlags } from './character-flags.service';

const NOW = new Date('2026-12-09T12:00:00.000Z');
const COUNTS = [
  { flag: 'FC', count: 3 },
  { flag: 'CYNO', count: 1 },
];

beforeEach(() => {
  redis.get.mockReset();
  redis.setex.mockReset();
  getPilotStats.mockReset();
});

describe('getCharacterFlags', () => {
  it("computes a character's flags and caches them for 300 s", async () => {
    redis.get.mockResolvedValue(null);
    getPilotStats.mockResolvedValue(new Map([[42, { flagCounts: COUNTS }]]));

    expect(await getCharacterFlags(42, NOW)).toEqual(COUNTS);
    expect(getPilotStats).toHaveBeenCalledWith([42], NOW);
    expect(redis.setex).toHaveBeenCalledWith(
      'intel:character-flags:42',
      300,
      JSON.stringify(COUNTS),
    );
  });

  it('answers from the cache without querying', async () => {
    redis.get.mockResolvedValue(JSON.stringify(COUNTS));

    expect(await getCharacterFlags(42, NOW)).toEqual(COUNTS);
    expect(getPilotStats).not.toHaveBeenCalled();
  });

  it('gives no flags to a character Killreport has no record of', async () => {
    redis.get.mockResolvedValue(null);
    getPilotStats.mockResolvedValue(new Map());

    expect(await getCharacterFlags(42, NOW)).toEqual([]);
  });
});
