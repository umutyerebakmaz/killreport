import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The killmail page is cached once, by the response cache. A second copy of
 * the row in Redis used to outlive it, so a page could show an old total
 * above freshly read module prices.
 */

const { prisma, redis } = vi.hoisted(() => ({
  prisma: { killmail: { findUnique: vi.fn() } },
  redis: { get: vi.fn(), setex: vi.fn() },
}));

// See date-counts.spec.ts: the real config exits when EVE_* is unset, as in CI.
vi.mock('@config/config', () => ({
  config: { redis: { url: 'redis://unused' } },
}));
vi.mock('@services/prisma', () => ({ default: prisma }));
vi.mock('@services/redis', () => ({ default: redis, redis }));

import { killmailQueries } from './queries';

function killmail(id: string) {
  const resolver = killmailQueries.killmail as unknown as (
    parent: unknown,
    args: unknown,
    context: unknown,
    info: unknown,
  ) => Promise<{ id: string; totalValue: number } | null>;
  return resolver(undefined, { id }, {}, {});
}

beforeEach(() => {
  redis.get.mockRejectedValue(new Error('ECONNREFUSED'));
  redis.setex.mockRejectedValue(new Error('ECONNREFUSED'));
});

describe('killmail', () => {
  it('reads the row from the database and never touches Redis', async () => {
    prisma.killmail.findUnique.mockResolvedValue({
      killmail_id: 140513660,
      killmail_hash: 'hash',
      killmail_time: new Date('2026-12-01T00:00:00Z'),
      solar_system_id: 30000142,
      created_at: new Date('2026-12-01T00:01:00Z'),
      total_value: 210_000_000,
      destroyed_value: 200_000_000,
      dropped_value: 10_000_000,
      attacker_count: 3,
      is_war_related: false,
    });

    await expect(killmail('140513660')).resolves.toMatchObject({
      id: '140513660',
      totalValue: 210_000_000,
    });
    expect(redis.get).not.toHaveBeenCalled();
    expect(redis.setex).not.toHaveBeenCalled();
  });

  it('returns null for a killmail that does not exist', async () => {
    prisma.killmail.findUnique.mockResolvedValue(null);

    await expect(killmail('1')).resolves.toBeNull();
  });
});
