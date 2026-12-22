import { describe, expect, it, vi } from 'vitest';

/**
 * The killmails page groups kills by the day they happened, not the day this
 * database saved them. The two differ whenever a killmail arrives late: the
 * R2Z2 stream catching up after downtime, a character's zKillboard history,
 * killmail_refs retries. A 25 November kill saved on 28 November must count
 * on the 25th. Every branch of killmailsDateCounts is pinned here, because
 * each one builds its grouping differently.
 */

const { prisma, redis, filtersMaterialized } = vi.hoisted(() => ({
  prisma: {
    $queryRaw: vi.fn(),
    $queryRawUnsafe: vi.fn(),
    killmail: { findMany: vi.fn() },
  },
  redis: { get: vi.fn(), setex: vi.fn() },
  filtersMaterialized: vi.fn(),
}));

// queries.ts reaches config.ts through @config/cache, and config.ts exits the
// process when EVE_CLIENT_ID and the other required variables are unset, as
// they are in CI. cache.ts reads only config.redis.url at load.
vi.mock('@config/config', () => ({
  config: { redis: { url: 'redis://unused' } },
}));
vi.mock('@services/prisma', () => ({ default: prisma }));
vi.mock('@services/redis', () => ({ default: redis, redis }));
vi.mock('./filters-materialized', () => ({ filtersMaterialized }));

import { killmailQueries } from './queries';

function dateCounts(filter?: unknown) {
  const resolver = killmailQueries.killmailsDateCounts as unknown as (
    parent: unknown,
    args: unknown,
    context: unknown,
    info: unknown,
  ) => Promise<
    { date: string; count: number; iskDestroyed: number; iskLost: number }[]
  >;
  return resolver(undefined, { filter }, {}, {});
}

/** The SQL text of the first $queryRaw call, whitespace collapsed. */
function rawSql() {
  const [strings] = prisma.$queryRaw.mock.calls[0] as [TemplateStringsArray];
  return strings.join(' ? ').replace(/\s+/g, ' ');
}

/** The SQL text of the last $queryRawUnsafe call, whitespace collapsed. */
function unsafeSql() {
  const calls = prisma.$queryRawUnsafe.mock.calls;
  return (calls[calls.length - 1][0] as string).replace(/\s+/g, ' ');
}

describe('killmailsDateCounts groups by killmail_time', () => {
  it('without a filter, groups in SQL by DATE(killmail_time)', async () => {
    redis.get.mockResolvedValue(null);
    // DATE() comes back as UTC midnight of the kill's day.
    prisma.$queryRaw.mockResolvedValue([
      {
        date: new Date('2026-11-28T00:00:00Z'),
        count: 14407n,
        isk_destroyed: 2.5e12,
      },
      { date: new Date('2026-11-25T00:00:00Z'), count: 36n, isk_destroyed: 0 },
    ]);

    const result = await dateCounts();

    const sql = rawSql();
    expect(sql).toContain('DATE(killmail_time)');
    expect(sql).toContain('GROUP BY DATE(killmail_time)');
    expect(sql).not.toContain('created_at');
    expect(sql).toContain('SUM(total_value)');
    expect(result).toEqual([
      { date: '2026-11-28', count: 14407, iskDestroyed: 2.5e12, iskLost: 0 },
      { date: '2026-11-25', count: 36, iskDestroyed: 0, iskLost: 0 },
    ]);
  });

  it('with an entity filter, groups the matching ids by DATE(killmail_time)', async () => {
    redis.get.mockResolvedValue(null);
    filtersMaterialized.mockResolvedValue([1, 2]);
    prisma.$queryRawUnsafe.mockResolvedValue([
      {
        date: new Date('2026-11-25T00:00:00Z'),
        count: 2n,
        isk_destroyed: 750,
        isk_lost: 120,
      },
    ]);

    const result = await dateCounts({ characterId: 2124006812 });

    const sql = unsafeSql();
    expect(sql).toContain('GROUP BY DATE(k.killmail_time)');
    expect(sql).not.toContain('created_at');
    expect(sql).toContain('SUM(k.total_value)');
    expect(result).toEqual([
      { date: '2026-11-25', count: 2, iskDestroyed: 750, iskLost: 120 },
    ]);
  });

  it.each([
    ['characterId', 'v.character_id'],
    ['corporationId', 'v.corporation_id'],
    ['allianceId', 'v.alliance_id'],
    ['factionId', 'v.faction_id'],
  ])('splits off what the %s of the filter lost', async (field, column) => {
    redis.get.mockResolvedValue(null);
    filtersMaterialized.mockResolvedValue([1, 2]);
    prisma.$queryRawUnsafe.mockResolvedValue([]);

    await dateCounts({ [field]: 77 });

    const sql = unsafeSql();
    expect(sql).toContain(`FILTER (WHERE (${column} = $2) IS TRUE)`);
    expect(sql).toContain(`FILTER (WHERE (${column} = $2) IS NOT TRUE)`);
    expect(prisma.$queryRawUnsafe.mock.lastCall?.slice(1)).toEqual([
      [1, 2],
      77,
    ]);
  });

  it('has no losses for a filter that names no entity', async () => {
    redis.get.mockResolvedValue(null);
    filtersMaterialized.mockResolvedValue([1]);
    prisma.$queryRawUnsafe.mockResolvedValue([
      {
        date: new Date('2026-11-25T00:00:00Z'),
        count: 1n,
        isk_destroyed: 9,
        isk_lost: 0,
      },
    ]);

    const result = await dateCounts({ systemId: 30000142 });

    expect(unsafeSql()).not.toContain('victims');
    expect(prisma.$queryRawUnsafe.mock.lastCall?.slice(1)).toEqual([[1]]);
    expect(result).toEqual([
      { date: '2026-11-25', count: 1, iskDestroyed: 9, iskLost: 0 },
    ]);
  });

  it('with a value-only filter, counts each kill on its UTC killmail_time day', async () => {
    redis.get.mockResolvedValue(null);
    prisma.killmail.findMany.mockResolvedValue([
      // 23:59 UTC on the 25th is the 25th, whatever the server's time zone.
      {
        killmail_time: new Date('2026-11-25T23:59:59Z'),
        total_value: 1_500_000,
      },
      {
        killmail_time: new Date('2026-11-25T00:00:00Z'),
        total_value: 2_000_000,
      },
      { killmail_time: new Date('2026-11-28T02:00:00Z'), total_value: null },
    ]);

    const result = await dateCounts({ minValue: 1_000_000 });

    const query = prisma.killmail.findMany.mock.calls[0][0];
    expect(query.select).toEqual({ killmail_time: true, total_value: true });
    expect(result).toEqual([
      { date: '2026-11-28', count: 1, iskDestroyed: 0, iskLost: 0 },
      { date: '2026-11-25', count: 2, iskDestroyed: 3_500_000, iskLost: 0 },
    ]);
  });
});
