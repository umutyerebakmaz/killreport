import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Which months of a character's history we are missing against zKillboard's
 * stats. Mirrors `backend-rs/workers/worker-zkillboard/tests/months.rs`: the
 * pure `missingMonths` rule, and the shape of the `ourCounts` query (the
 * real-database cases live on the Rust side).
 */

const { prisma } = vi.hoisted(() => ({ prisma: { $queryRaw: vi.fn() } }));
vi.mock('@services/prisma-worker', () => ({ default: prisma }));

import { CAPSULE_GROUP_ID, missingMonths, monthKey, ourCounts } from './months';

function stats(
  year: number,
  month: number,
  shipsDestroyed: number,
  shipsLost: number,
) {
  return { year, month, shipsDestroyed, shipsLost };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('missingMonths', () => {
  it('missing_months_rule', () => {
    const s = [
      stats(2015, 3, 4, 2),
      stats(2016, 1, 1, 0),
      stats(2026, 7, 15, 15),
    ];
    const ours = new Map([
      [monthKey(2015, 3), { kills: 4, losses: 2 }],
      [monthKey(2016, 1), { kills: 0, losses: 0 }],
      [monthKey(2026, 7), { kills: 15, losses: 14 }],
    ]);

    expect(missingMonths(s, ours)).toEqual([
      { year: 2026, month: 7 },
      { year: 2016, month: 1 },
    ]);
  });

  it('a month absent from ours counts as zero', () => {
    expect(missingMonths([stats(2020, 12, 0, 1)], new Map())).toEqual([
      { year: 2020, month: 12 },
    ]);
    expect(missingMonths([stats(2020, 12, 0, 0)], new Map())).toEqual([]);
  });
});

describe('ourCounts', () => {
  it('excludes capsules and counts a kill once per killmail', async () => {
    prisma.$queryRaw.mockResolvedValue([
      { year: 2015, month: 3, kills: 3n, losses: 1n },
    ]);

    const ours = await ourCounts(7);

    expect(ours.get(monthKey(2015, 3))).toEqual({ kills: 3, losses: 1 });
    const [strings, ...values] = prisma.$queryRaw.mock.calls[0];
    const sql = (strings as string[]).join('?').replace(/\s+/g, ' ');
    expect(sql).toMatch(/JOIN types t ON t\.id = v\.ship_type_id/);
    expect(sql).toMatch(/t\.group_id <> \?/);
    expect(sql).toMatch(/IS DISTINCT FROM \?/);
    expect(sql).toMatch(/EXISTS \( SELECT 1 FROM attackers a/);
    expect(sql).toMatch(/EXTRACT\(YEAR FROM k\.killmail_time\)/);
    expect(values).toContain(CAPSULE_GROUP_ID);
    expect(values).toContain(7);
    expect(CAPSULE_GROUP_ID).toBe(29);
  });
});
