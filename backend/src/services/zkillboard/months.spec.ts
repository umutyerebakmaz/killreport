import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Which months of a character's history we are missing against zKillboard's
 * stats. Mirrors `backend-rs/workers/worker-zkillboard/tests/months.rs`: the
 * pure `missingMonths` rule, and the shape of the `ourCounts` query (the
 * real-database cases live on the Rust side).
 */

const { prisma } = vi.hoisted(() => ({ prisma: { $queryRaw: vi.fn() } }));
vi.mock('@services/prisma-worker', () => ({ default: prisma }));

import { missingMonths, monthKey, ourCounts } from './months';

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
  /** The query's text with `?` for every bound value, and the values. */
  async function query() {
    prisma.$queryRaw.mockResolvedValue([
      { year: 2026, month: 7, kills: 2n, losses: 2n },
    ]);
    const ours = await ourCounts(7);
    expect(ours.get(monthKey(2026, 7))).toEqual({ kills: 2, losses: 2 });
    const [strings, ...values] = prisma.$queryRaw.mock.calls[0];
    const sql = (strings as string[]).join('?').replace(/\s+/g, ' ');
    return { sql, values };
  }

  it('our_counts_excludes_npc_only', async () => {
    const { sql, values } = await query();

    // A killmail counts only with a player among its attackers; capsules
    // are not singled out.
    expect(sql).toMatch(
      /EXISTS \( SELECT 1 FROM attackers p WHERE p\.killmail_id = k\.killmail_id AND p\.character_id IS NOT NULL \)/,
    );
    // A kill is an attacked killmail the character did not die on, once.
    expect(sql).toMatch(/IS DISTINCT FROM \?/);
    expect(sql).toMatch(/EXISTS \( SELECT 1 FROM attackers a/);
    expect(sql).toMatch(/EXTRACT\(YEAR FROM k\.killmail_time\)/);
    expect(values).toEqual([7, 7, 7]);
  });

  it('our_counts_counts_unknown_ship_type', async () => {
    const { sql } = await query();

    // No join on `types`: a ship type we do not have drops nothing.
    expect(sql).not.toMatch(/\btypes\b/);
    expect(sql).not.toMatch(/group_id/);
  });
});
