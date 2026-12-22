import { beforeEach, describe, expect, it, vi } from 'vitest';

const { prisma, data, list } = vi.hoisted(() => ({
  prisma: {
    solarSystem: { findMany: vi.fn() },
    battleReport: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    $executeRaw: vi.fn(),
  },
  data: { getBattleRaw: vi.fn(), countBattleKills: vi.fn() },
  list: { invalidateBattleReportListPage: vi.fn() },
}));

vi.mock('@services/prisma', () => ({ default: prisma }));
vi.mock('./battle-report-data.service', () => data);
vi.mock('./battle-report-list.service', () => list);

import {
  battleStats,
  createBattleReport,
  deleteBattleReport,
  loadBattleReport,
  recordBattleReportView,
  resolveTeams,
  syncBattleReportStats,
  unitShips,
  updateBattleReport,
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
    ranges: [],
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
  prisma.battleReport.create.mockImplementation(
    async ({ data: row }: { data: Record<string, unknown> }) => ({
      ...row,
      created_at: NOW,
      views: 0,
    }),
  );
  data.countBattleKills.mockResolvedValue(3);
  data.getBattleRaw.mockResolvedValue(raw([]));
});

describe('createBattleReport', () => {
  it('opens a new report each time, even for the same ranges', async () => {
    const first = await createBattleReport(INPUT, NOW, 777);
    const second = await createBattleReport(INPUT, NOW, 778);

    expect(prisma.battleReport.create).toHaveBeenCalledTimes(2);
    expect(first.id).not.toBe(second.id);
    expect(first.creatorCharacterId).toBe(777);
    expect(second.creatorCharacterId).toBe(778);
    expect(prisma.battleReport.findUnique).not.toHaveBeenCalled();
  });

  it('rejects an unknown system and names it', async () => {
    prisma.solarSystem.findMany.mockResolvedValue([]);

    await expect(createBattleReport(INPUT, NOW, 777)).rejects.toMatchObject({
      extensions: { code: 'BAD_USER_INPUT' },
      message: expect.stringContaining('30002187'),
    });
    expect(prisma.solarSystem.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.battleReport.create).not.toHaveBeenCalled();
  });

  it('rejects zero kills', async () => {
    data.countBattleKills.mockResolvedValue(0);
    await expect(createBattleReport(INPUT, NOW, 777)).rejects.toMatchObject({
      extensions: { code: 'BAD_USER_INPUT' },
    });
    expect(data.getBattleRaw).not.toHaveBeenCalled();
  });

  it('rejects 5001 kills', async () => {
    data.countBattleKills.mockResolvedValue(5001);
    await expect(createBattleReport(INPUT, NOW, 777)).rejects.toMatchObject({
      extensions: { code: 'BAD_USER_INPUT' },
    });
    expect(data.getBattleRaw).not.toHaveBeenCalled();
  });

  it('accepts exactly 5000 kills', async () => {
    data.countBattleKills.mockResolvedValue(5000);
    await expect(createBattleReport(INPUT, NOW, 777)).resolves.toBeDefined();
  });

  it('stores the automatic split', async () => {
    data.getBattleRaw.mockResolvedValue(
      raw(
        [unit('alliance:1', 5), unit('alliance:2', 4)],
        [{ a: 'alliance:1', b: 'alliance:2', weight: 10 }],
      ),
    );

    const report = await createBattleReport(INPUT, NOW, 777);

    expect(report.teams).toEqual([['alliance:1'], ['alliance:2']]);
    const call = prisma.battleReport.create.mock.calls[0][0];
    expect(call.data.ranges_hash).toBe(HASH);
    expect(call.data.ranges).toEqual(INPUT);
    expect(call.data.teams).toEqual([['alliance:1'], ['alliance:2']]);
    expect(call.data.creator_character_id).toBe(777);
    expect(report.creatorCharacterId).toBe(777);
    expect(call.data.id).toMatch(/^[0-9A-Za-z]{10}$/);
    expect(data.getBattleRaw).toHaveBeenCalledWith(parseRanges(INPUT), NOW);
  });
});

describe('range order', () => {
  // Ordered neither by time nor by system, with one system twice.
  const hour = (systemId: number, from: string, to: string) => ({
    systemId,
    start: `2026-12-08T${from}:00.000Z`,
    end: `2026-12-08T${to}:59.999Z`,
  });
  const ADDED = [
    hour(30004590, '10:00', '10:30'),
    hour(30002086, '11:00', '11:30'),
    hour(30004600, '08:00', '08:30'),
    hour(30002086, '07:00', '07:30'),
  ];
  const systems = ADDED.map((r) => r.systemId);

  beforeEach(() => {
    prisma.solarSystem.findMany.mockResolvedValue(
      systems.map((id) => ({ id })),
    );
  });

  it('is the order added, from saving to opening the report', async () => {
    const created = await createBattleReport(ADDED, NOW, 777);
    const { data: row } = prisma.battleReport.create.mock.calls[0][0];
    prisma.battleReport.findUnique.mockResolvedValue({
      ...row,
      created_at: NOW,
      views: 0,
    });
    const loaded = await loadBattleReport(created.id);

    expect(row.ranges).toEqual(ADDED);
    expect(loaded?.ranges.map((r) => r.systemId)).toEqual(systems);
    expect(loaded?.ranges).toEqual(created.ranges);
  });

  it('puts a range added on update last, however early it is', async () => {
    const created = await createBattleReport(ADDED.slice(0, 3), NOW, 777);
    const { data: row } = prisma.battleReport.create.mock.calls[0][0];
    const saved = { ...row, created_at: NOW, views: 0 };
    prisma.battleReport.findUnique.mockResolvedValue(saved);
    prisma.battleReport.update.mockImplementation(async ({ data: next }) => ({
      ...saved,
      ...next,
    }));

    const updated = await updateBattleReport(created.id, ADDED, null, NOW, 777);

    expect(updated.ranges.map((r) => r.systemId)).toEqual(systems);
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

  it('carries the stored view count', async () => {
    prisma.battleReport.findUnique.mockResolvedValue({
      id: 'abcDEF1234',
      ranges: INPUT,
      ranges_hash: HASH,
      teams: [['alliance:1'], ['alliance:2']],
      creator_character_id: 555,
      created_at: NOW,
      views: 171,
    });

    const report = await loadBattleReport('abcDEF1234');

    expect(report?.views).toBe(171);
  });
});

describe('resolveTeams', () => {
  it('places a unit the saved teams do not know', () => {
    const teams = resolveTeams(
      [['alliance:1'], ['alliance:2']],
      raw(
        [unit('alliance:1', 5), unit('alliance:2', 4), unit('alliance:3', 2)],
        [{ a: 'alliance:3', b: 'alliance:2', weight: 7 }],
      ),
    );

    expect(teams).toEqual([['alliance:1', 'alliance:3'], ['alliance:2']]);
  });

  it('drops saved units missing from the data', () => {
    const teams = resolveTeams(
      [['alliance:1', 'alliance:9'], ['alliance:2']],
      raw([unit('alliance:1', 5), unit('alliance:2', 4)]),
    );

    expect(teams).toEqual([['alliance:1'], ['alliance:2']]);
  });

  it('keeps a saved team whose units are all gone as an empty team', () => {
    const teams = resolveTeams(
      [['alliance:1'], ['alliance:2'], ['alliance:9']],
      raw([unit('alliance:1', 5), unit('alliance:2', 4)]),
    );

    expect(teams).toEqual([['alliance:1'], ['alliance:2'], []]);
  });
});

describe('updateBattleReport', () => {
  const SAVED = {
    id: 'abcDEF1234',
    ranges: INPUT,
    ranges_hash: HASH,
    teams: [['alliance:1'], ['alliance:2']],
    creator_character_id: 777,
    created_at: NOW,
    views: 5,
  };
  const THREE = [['alliance:1'], ['alliance:2'], ['corporation:3']];
  const NEW_INPUT = [
    {
      systemId: 30002187,
      start: '2026-12-08T08:00:00.000Z',
      end: '2026-12-08T11:30:00.000Z',
    },
  ];
  const NEW_HASH = rangesHash(parseRanges(NEW_INPUT));

  beforeEach(() => {
    data.getBattleRaw.mockResolvedValue(
      raw([
        unit('alliance:1', 3),
        unit('alliance:2', 2),
        unit('corporation:3', 1),
      ]),
    );
    prisma.battleReport.findUnique.mockResolvedValue(SAVED);
    prisma.battleReport.update.mockImplementation(
      async ({ data: changes }: { data: Record<string, unknown> }) => ({
        ...SAVED,
        ...changes,
      }),
    );
  });

  it("saves the creator's ranges and teams and clears the list page", async () => {
    const report = await updateBattleReport(
      'abcDEF1234',
      NEW_INPUT,
      THREE,
      NOW,
      777,
    );

    expect(report.teams).toEqual(THREE);
    expect(report.rangesHash).toBe(NEW_HASH);
    const { where, data: changes } =
      prisma.battleReport.update.mock.calls[0][0];
    expect(where).toEqual({ id: 'abcDEF1234' });
    expect(changes).toMatchObject({
      ranges: NEW_INPUT,
      ranges_hash: NEW_HASH,
      teams: THREE,
      kills: 3,
      pilots: 0,
      isk_destroyed: 0,
      unit_ships: {},
    });
    expect(changes).not.toHaveProperty('id');
    expect(changes).not.toHaveProperty('creator_character_id');
    expect(changes).not.toHaveProperty('views');
    expect(changes).not.toHaveProperty('created_at');
    expect(list.invalidateBattleReportListPage).toHaveBeenCalledWith(
      'abcDEF1234',
    );
  });

  it('keeps the saved placement and places new units when no teams are sent', async () => {
    const report = await updateBattleReport(
      'abcDEF1234',
      NEW_INPUT,
      undefined,
      NOW,
      777,
    );

    expect(report.teams[0]).toContain('alliance:1');
    expect(report.teams[1]).toContain('alliance:2');
    expect(report.teams.flat()).toContain('corporation:3');
    expect(report.teams.flat()).toHaveLength(3);
  });

  it('splits from scratch when a saved team would be left empty', async () => {
    data.getBattleRaw.mockResolvedValue(
      raw(
        [unit('alliance:5', 4), unit('alliance:6', 3)],
        [{ a: 'alliance:5', b: 'alliance:6', weight: 10 }],
      ),
    );

    const report = await updateBattleReport(
      'abcDEF1234',
      NEW_INPUT,
      undefined,
      NOW,
      777,
    );

    expect(report.teams).toEqual([['alliance:5'], ['alliance:6']]);
  });

  it('places units the new ranges bring into the teams sent', async () => {
    // Teams moved on screen were resolved against the old ranges; a system
    // added in the same Update brings alliance:7, which the list must show.
    data.getBattleRaw.mockResolvedValue(
      raw([
        unit('alliance:1', 3),
        unit('alliance:2', 2),
        unit('corporation:3', 1),
        unit('alliance:7', 2),
      ]),
    );

    const report = await updateBattleReport(
      'abcDEF1234',
      NEW_INPUT,
      THREE,
      NOW,
      777,
    );

    expect(report.teams.flat()).toContain('alliance:7');
    expect(report.teams[2]).toContain('corporation:3');
  });

  it('drops a unit that is not in the fight rather than refusing the save', async () => {
    // A unit seen on screen before the ranges were narrowed, or any stray key:
    // it never reaches the stored teams the public list reads.
    const report = await updateBattleReport(
      'abcDEF1234',
      NEW_INPUT,
      [['alliance:1'], ['alliance:2', 'alliance:99'], ['corporation:3']],
      NOW,
      777,
    );

    expect(report.teams.flat()).not.toContain('alliance:99');
    expect(report.teams).toEqual(THREE);
  });

  it('drops a team the new ranges empty, and splits anew below two', async () => {
    data.getBattleRaw.mockResolvedValue(
      raw(
        [unit('alliance:1', 3), unit('alliance:2', 2)],
        [{ a: 'alliance:1', b: 'alliance:2', weight: 5 }],
      ),
    );
    const kept = await updateBattleReport(
      'abcDEF1234',
      NEW_INPUT,
      THREE,
      NOW,
      777,
    );
    expect(kept.teams).toEqual([['alliance:1'], ['alliance:2']]);

    data.getBattleRaw.mockResolvedValue(
      raw(
        [unit('alliance:5', 4), unit('alliance:6', 3)],
        [{ a: 'alliance:5', b: 'alliance:6', weight: 10 }],
      ),
    );
    const split = await updateBattleReport(
      'abcDEF1234',
      NEW_INPUT,
      THREE,
      NOW,
      777,
    );
    expect(split.teams).toEqual([['alliance:5'], ['alliance:6']]);
  });

  it('still reports the save when clearing the list page fails', async () => {
    list.invalidateBattleReportListPage.mockRejectedValueOnce(
      new Error('redis down'),
    );

    await expect(
      updateBattleReport('abcDEF1234', INPUT, THREE, NOW, 777),
    ).resolves.toMatchObject({ teams: THREE });
  });

  it('is FORBIDDEN for another character', async () => {
    await expect(
      updateBattleReport('abcDEF1234', INPUT, THREE, NOW, 778),
    ).rejects.toMatchObject({ extensions: { code: 'FORBIDDEN' } });
    expect(prisma.battleReport.update).not.toHaveBeenCalled();
  });

  it('is FORBIDDEN on a report saved before ownership', async () => {
    prisma.battleReport.findUnique.mockResolvedValue({
      ...SAVED,
      creator_character_id: null,
    });
    await expect(
      updateBattleReport('abcDEF1234', INPUT, THREE, NOW, 777),
    ).rejects.toMatchObject({ extensions: { code: 'FORBIDDEN' } });
  });

  it('is NOT_FOUND for an unknown or malformed id', async () => {
    prisma.battleReport.findUnique.mockResolvedValue(null);
    await expect(
      updateBattleReport('abcDEF1234', INPUT, THREE, NOW, 777),
    ).rejects.toMatchObject({ extensions: { code: 'NOT_FOUND' } });
    await expect(
      updateBattleReport('short', INPUT, THREE, NOW, 777),
    ).rejects.toMatchObject({ extensions: { code: 'NOT_FOUND' } });
  });

  it('is BAD_USER_INPUT for teams that break the rules', async () => {
    await expect(
      updateBattleReport('abcDEF1234', INPUT, [['alliance:1']], NOW, 777),
    ).rejects.toMatchObject({ extensions: { code: 'BAD_USER_INPUT' } });
    expect(prisma.battleReport.update).not.toHaveBeenCalled();
    expect(list.invalidateBattleReportListPage).not.toHaveBeenCalled();
  });

  it('is BAD_USER_INPUT for ranges outside the kill limits, before any write', async () => {
    data.countBattleKills.mockResolvedValue(0);
    await expect(
      updateBattleReport('abcDEF1234', NEW_INPUT, THREE, NOW, 777),
    ).rejects.toMatchObject({ extensions: { code: 'BAD_USER_INPUT' } });
    expect(prisma.battleReport.update).not.toHaveBeenCalled();
  });
});

describe('battleStats', () => {
  it('counts kills and pilots and sums the ISK the units lost', () => {
    const r = raw([
      { ...unit('alliance:1', 1), iskLost: 100 },
      { ...unit('alliance:2', 1), iskLost: 250 },
    ]);
    r.pilots = [
      {
        characterId: 1,
        unitKey: 'alliance:1',
        corporationId: 9,
        allianceId: 1,
        ships: [],
      },
      {
        characterId: 2,
        unitKey: 'alliance:2',
        corporationId: 9,
        allianceId: 2,
        ships: [],
      },
    ];
    expect(battleStats(r)).toEqual({
      kills: 3,
      pilots: 2,
      iskDestroyed: 350,
      unitShips: {},
    });
  });
});

describe('createBattleReport totals', () => {
  it('stores the kill, pilot and ISK totals with a new report', async () => {
    data.getBattleRaw.mockResolvedValue(
      raw([{ ...unit('alliance:1', 2), iskLost: 500 }]),
    );
    await createBattleReport(INPUT, NOW, 777);
    const { data: row } = prisma.battleReport.create.mock.calls[0][0];
    expect(row).toMatchObject({
      kills: 3,
      pilots: 0,
      isk_destroyed: 500,
      unit_ships: {},
    });
  });
});

describe('syncBattleReportStats', () => {
  it('writes the totals in one update that skips unchanged rows', async () => {
    await syncBattleReportStats('abcDEF1234', HASH, raw([]));
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    const sql = (prisma.$executeRaw.mock.calls[0][0] as string[]).join('?');
    // A read that began before an edit must not write the old ranges' totals.
    expect(sql).toMatch(/ranges_hash = \?/);
    expect(sql).toMatch(/IS DISTINCT FROM/);
    expect(sql).toMatch(/unit_ships IS DISTINCT FROM/);
  });

  it('does not fail the read when the write fails', async () => {
    prisma.$executeRaw.mockRejectedValueOnce(new Error('lock timeout'));
    await expect(
      syncBattleReportStats('abcDEF1234', HASH, raw([])),
    ).resolves.toBeUndefined();
  });
});

describe('unitShips', () => {
  const ship = (unitKey: string, shipTypeId: number, pilots: number) => ({
    unitKey,
    shipTypeId,
    pilots,
    lost: 0,
    iskLost: 0,
  });

  it('lists each unit hulls by pilot count, most flown first', () => {
    const r = raw([]);
    r.ships = [
      ship('alliance:1', 587, 2),
      ship('alliance:1', 11567, 5),
      ship('alliance:1', 603, 5),
      ship('corporation:2', 587, 1),
    ];
    expect(unitShips(r)).toEqual({
      'alliance:1': [
        [603, 5],
        [11567, 5],
        [587, 2],
      ],
      'corporation:2': [[587, 1]],
    });
  });

  it('leaves out hulls the killmails do not name', () => {
    const r = raw([]);
    r.ships = [ship('alliance:1', 0, 3), ship('alliance:1', 587, 1)];
    expect(unitShips(r)).toEqual({ 'alliance:1': [[587, 1]] });
  });
});

describe('recordBattleReportView', () => {
  it('adds one view to the report in a single update', async () => {
    prisma.$executeRaw.mockResolvedValueOnce(1);
    await expect(recordBattleReportView('abcDEF1234')).resolves.toBe(true);
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    const sql = (prisma.$executeRaw.mock.calls[0][0] as string[]).join('?');
    expect(sql).toMatch(/views = views \+ 1/);
  });

  it('reports false for an id no report has', async () => {
    prisma.$executeRaw.mockResolvedValueOnce(0);
    await expect(recordBattleReportView('zzzzzzzzzz')).resolves.toBe(false);
  });

  it('writes nothing for an id that cannot be a report id', async () => {
    await expect(recordBattleReportView('../etc')).resolves.toBe(false);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });
});

describe('deleteBattleReport', () => {
  const OWNED = { id: 'abcDEF1234', creator_character_id: 777 };

  beforeEach(() => {
    prisma.battleReport.findUnique.mockResolvedValue(OWNED);
    prisma.battleReport.delete.mockResolvedValue(OWNED);
    list.invalidateBattleReportListPage.mockResolvedValue(undefined);
  });

  it("deletes the creator's report and clears its list page first", async () => {
    await expect(deleteBattleReport('abcDEF1234', 777)).resolves.toBe(true);
    expect(prisma.battleReport.delete).toHaveBeenCalledWith({
      where: { id: 'abcDEF1234' },
    });
    // The page is found from the report's own row, so it is cleared while
    // the row is still there.
    expect(
      list.invalidateBattleReportListPage.mock.invocationCallOrder[0],
    ).toBeLessThan(prisma.battleReport.delete.mock.invocationCallOrder[0]);
  });

  it('is FORBIDDEN for another character, and deletes nothing', async () => {
    await expect(deleteBattleReport('abcDEF1234', 778)).rejects.toMatchObject({
      extensions: { code: 'FORBIDDEN' },
    });
    expect(prisma.battleReport.delete).not.toHaveBeenCalled();
  });

  it('is FORBIDDEN on a report saved before reports had a creator', async () => {
    prisma.battleReport.findUnique.mockResolvedValue({
      ...OWNED,
      creator_character_id: null,
    });
    await expect(deleteBattleReport('abcDEF1234', 777)).rejects.toMatchObject({
      extensions: { code: 'FORBIDDEN' },
    });
  });

  it('is NOT_FOUND for an unknown report or an id that cannot be one', async () => {
    prisma.battleReport.findUnique.mockResolvedValue(null);
    await expect(deleteBattleReport('abcDEF1234', 777)).rejects.toMatchObject({
      extensions: { code: 'NOT_FOUND' },
    });
    await expect(deleteBattleReport('../etc', 777)).rejects.toMatchObject({
      extensions: { code: 'NOT_FOUND' },
    });
    expect(prisma.battleReport.delete).not.toHaveBeenCalled();
  });

  it('still deletes when the list page cannot be cleared', async () => {
    list.invalidateBattleReportListPage.mockRejectedValue(new Error('redis'));
    await expect(deleteBattleReport('abcDEF1234', 777)).resolves.toBe(true);
    expect(prisma.battleReport.delete).toHaveBeenCalled();
  });
});
