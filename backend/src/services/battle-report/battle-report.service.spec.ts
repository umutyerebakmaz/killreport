import { beforeEach, describe, expect, it, vi } from 'vitest';

const { prisma, data } = vi.hoisted(() => ({
  prisma: {
    solarSystem: { findMany: vi.fn() },
    battleReport: { findUnique: vi.fn(), upsert: vi.fn() },
  },
  data: { getBattleRaw: vi.fn(), countBattleKills: vi.fn() },
}));

vi.mock('@services/prisma', () => ({ default: prisma }));
vi.mock('./battle-report-data.service', () => data);

import {
  createBattleReport,
  loadBattleReport,
  resolveTeams,
} from './battle-report.service';
import { rangesHash, parseRanges } from './ranges';
import type { BattleRaw, BattleUnit } from './types';

const NOW = new Date('2026-12-08T12:00:00.000Z');
const INPUT = [
  {
    systemId: 30002187,
    start: '2026-12-08T09:00:00.000Z',
    end: '2026-12-08T11:00:00.000Z',
  },
];
const HASH = rangesHash(parseRanges(INPUT));

function unit(key: string, involvedKills: number): BattleUnit {
  return {
    key,
    allianceId: null,
    corporationId: null,
    characterId: null,
    pilots: 1,
    iskLost: 0,
    shipsLost: 0,
    damageDealt: 0,
    involvedKills,
  };
}

function raw(units: BattleUnit[], edges: BattleRaw['edges'] = []): BattleRaw {
  return {
    killCount: 3,
    firstKillAt: null,
    lastKillAt: null,
    systemIds: [30002187],
    units,
    pilots: [],
    ships: [],
    losses: [],
    edges,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  prisma.solarSystem.findMany.mockResolvedValue([{ id: 30002187 }]);
  prisma.battleReport.findUnique.mockResolvedValue(null);
  prisma.battleReport.upsert.mockImplementation(
    async ({ create }: { create: Record<string, unknown> }) => ({
      ...create,
      created_at: NOW,
    }),
  );
  data.countBattleKills.mockResolvedValue(3);
  data.getBattleRaw.mockResolvedValue(raw([]));
});

describe('createBattleReport', () => {
  it('returns the existing report for the same ranges', async () => {
    prisma.battleReport.findUnique.mockResolvedValue({
      id: 'abcDEF1234',
      ranges: INPUT,
      ranges_hash: HASH,
      teams: { a: ['alliance:1'], b: ['alliance:2'] },
      created_at: NOW,
    });

    const report = await createBattleReport(INPUT, NOW);

    expect(report.id).toBe('abcDEF1234');
    expect(report.createdAt).toEqual(NOW);
    expect(report.teams).toEqual({ a: ['alliance:1'], b: ['alliance:2'] });
    expect(report.ranges[0].start).toEqual(new Date(INPUT[0].start));
    expect(prisma.battleReport.findUnique).toHaveBeenCalledWith({
      where: { ranges_hash: HASH },
    });
    expect(prisma.battleReport.upsert).not.toHaveBeenCalled();
    expect(data.countBattleKills).not.toHaveBeenCalled();
  });

  it('rejects an unknown system and names it', async () => {
    prisma.solarSystem.findMany.mockResolvedValue([]);

    await expect(createBattleReport(INPUT, NOW)).rejects.toMatchObject({
      extensions: { code: 'BAD_USER_INPUT' },
      message: expect.stringContaining('30002187'),
    });
    expect(prisma.solarSystem.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.battleReport.upsert).not.toHaveBeenCalled();
  });

  it('rejects zero kills', async () => {
    data.countBattleKills.mockResolvedValue(0);
    await expect(createBattleReport(INPUT, NOW)).rejects.toMatchObject({
      extensions: { code: 'BAD_USER_INPUT' },
    });
    expect(data.getBattleRaw).not.toHaveBeenCalled();
  });

  it('rejects 5001 kills', async () => {
    data.countBattleKills.mockResolvedValue(5001);
    await expect(createBattleReport(INPUT, NOW)).rejects.toMatchObject({
      extensions: { code: 'BAD_USER_INPUT' },
    });
    expect(data.getBattleRaw).not.toHaveBeenCalled();
  });

  it('accepts exactly 5000 kills', async () => {
    data.countBattleKills.mockResolvedValue(5000);
    await expect(createBattleReport(INPUT, NOW)).resolves.toBeDefined();
  });

  it('stores the automatic split', async () => {
    data.getBattleRaw.mockResolvedValue(
      raw(
        [unit('alliance:1', 5), unit('alliance:2', 4)],
        [{ a: 'alliance:1', b: 'alliance:2', weight: 10 }],
      ),
    );

    const report = await createBattleReport(INPUT, NOW);

    expect(report.teams).toEqual({ a: ['alliance:1'], b: ['alliance:2'] });
    const call = prisma.battleReport.upsert.mock.calls[0][0];
    expect(call.where).toEqual({ ranges_hash: HASH });
    expect(call.update).toEqual({});
    expect(call.create.ranges_hash).toBe(HASH);
    expect(call.create.ranges).toEqual(INPUT);
    expect(call.create.teams).toEqual({
      a: ['alliance:1'],
      b: ['alliance:2'],
    });
    expect(call.create.id).toMatch(/^[0-9A-Za-z]{10}$/);
    expect(data.getBattleRaw).toHaveBeenCalledWith(parseRanges(INPUT), NOW);
  });
});

describe('loadBattleReport', () => {
  it('returns null for a malformed id without querying', async () => {
    expect(await loadBattleReport('short')).toBeNull();
    expect(await loadBattleReport("x'; DROP TABLE--")).toBeNull();
    expect(prisma.battleReport.findUnique).not.toHaveBeenCalled();
  });

  it('returns null when the report does not exist', async () => {
    expect(await loadBattleReport('abcDEF1234')).toBeNull();
    expect(prisma.battleReport.findUnique).toHaveBeenCalledWith({
      where: { id: 'abcDEF1234' },
    });
  });
});

describe('resolveTeams', () => {
  it('places a unit the saved teams do not know', () => {
    const teams = resolveTeams(
      { a: ['alliance:1'], b: ['alliance:2'] },
      raw(
        [unit('alliance:1', 5), unit('alliance:2', 4), unit('alliance:3', 2)],
        [{ a: 'alliance:3', b: 'alliance:2', weight: 7 }],
      ),
    );

    expect(teams.a).toEqual(['alliance:1', 'alliance:3']);
    expect(teams.b).toEqual(['alliance:2']);
  });

  it('drops saved units missing from the data', () => {
    const teams = resolveTeams(
      { a: ['alliance:1', 'alliance:9'], b: ['alliance:2'] },
      raw([unit('alliance:1', 5), unit('alliance:2', 4)]),
    );

    expect(teams).toEqual({ a: ['alliance:1'], b: ['alliance:2'] });
  });
});
