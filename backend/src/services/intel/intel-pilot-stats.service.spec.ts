import { beforeEach, describe, expect, it, vi } from 'vitest';

const { prisma } = vi.hoisted(() => ({
  prisma: { $queryRaw: vi.fn() },
}));

vi.mock('@services/prisma', () => ({ default: prisma }));

import { getPilotStats } from './intel-pilot-stats.service';

const NOW = new Date('2026-12-08T12:00:00.000Z');

/** One row as PostgreSQL returns it: every ::BIGINT a JS BigInt. */
function row(overrides: Record<string, unknown> = {}) {
  return {
    character_id: 2113983724,
    character_corporation_id: 1000,
    character_alliance_id: 2000,
    character_updated_at: new Date('2026-12-01T00:00:00.000Z'),
    kills: 0n,
    losses: 0n,
    kill_isk: 0,
    loss_isk: 0,
    solo_kills: 0n,
    last_activity: null,
    last_corporation_id: null,
    last_alliance_id: null,
    top_ships: null,
    is_capital: false,
    is_black_ops: false,
    is_cyno: false,
    ...overrides,
  };
}

/** The values spliced into the tagged template of the nth $queryRaw call. */
function queryValues(call: number) {
  const [, ...values] = prisma.$queryRaw.mock.calls[call] as [
    TemplateStringsArray,
    ...unknown[],
  ];
  return values;
}

beforeEach(() => {
  prisma.$queryRaw.mockReset();
});

describe('getPilotStats', () => {
  it('maps rows to stats', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      row({
        kills: 41n,
        losses: 3n,
        kill_isk: 9.3e9,
        loss_isk: 0.7e9,
        solo_kills: 4n,
        last_activity: new Date('2026-12-07T20:15:00.000Z'),
        last_corporation_id: 1000,
        last_alliance_id: 2000,
        top_ships: [
          { type_id: 22456, count: 14 },
          { type_id: 671, count: 2 },
        ],
        is_capital: true,
        is_cyno: true,
      }),
    ]);

    const stats = (await getPilotStats([2113983724], NOW)).get(2113983724);

    expect(stats).toEqual({
      characterId: 2113983724,
      corporationId: 1000,
      allianceId: 2000,
      lastActivity: '2026-12-07T20:15:00.000Z',
      kills30d: 41,
      losses30d: 3,
      iskEfficiency30d: expect.closeTo(0.93, 10),
      soloRatio30d: 4 / 41,
      topShips: [
        { typeId: 22456, count: 14 },
        { typeId: 671, count: 2 },
      ],
      flags: ['CAPITAL', 'CYNO'],
    });
  });

  it('returns null ratios without data', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([row()]);

    const stats = (await getPilotStats([2113983724], NOW)).get(2113983724);

    expect(stats).toMatchObject({
      corporationId: 1000,
      allianceId: 2000,
      lastActivity: null,
      kills30d: 0,
      losses30d: 0,
      iskEfficiency30d: null,
      soloRatio30d: null,
      topShips: [],
      flags: [],
    });
  });

  it('prefers the newer killmail affiliation', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      row({
        kills: 1n,
        last_activity: new Date('2026-12-07T00:00:00.000Z'),
        last_corporation_id: 3000,
        last_alliance_id: null,
      }),
    ]);
    const newer = (await getPilotStats([2113983724], NOW)).get(2113983724);
    expect(newer).toMatchObject({ corporationId: 3000, allianceId: null });

    prisma.$queryRaw.mockResolvedValueOnce([
      row({
        kills: 1n,
        character_updated_at: new Date('2026-12-08T00:00:00.000Z'),
        last_activity: new Date('2026-12-07T00:00:00.000Z'),
        last_corporation_id: 3000,
        last_alliance_id: null,
      }),
    ]);
    const older = (await getPilotStats([2113983724], NOW)).get(2113983724);
    expect(older).toMatchObject({ corporationId: 1000, allianceId: 2000 });
  });

  it('does not query for an empty list', async () => {
    expect(await getPilotStats([], NOW)).toEqual(new Map());
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('passes the 30-day window in UTC', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);

    await getPilotStats([1], NOW);

    const since = queryValues(0).find((value) => value instanceof Date) as Date;
    expect(since.toISOString()).toBe('2026-11-08T12:00:00.000Z');
  });
});
