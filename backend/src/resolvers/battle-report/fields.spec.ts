import { describe, expect, it, vi } from 'vitest';

const { sync } = vi.hoisted(() => ({ sync: vi.fn(async () => undefined) }));
// The service imports the list and raw data services, which reach Redis and
// so the env config; that exits the process when EVE_CLIENT_ID is unset, as
// it is in CI. These fields never touch Redis.
vi.mock('@services/redis', () => ({
  default: { get: vi.fn(), setex: vi.fn(), del: vi.fn() },
}));
vi.mock(
  '@services/battle-report/battle-report.service',
  async (importOriginal) => ({
    ...(await importOriginal<object>()),
    syncBattleReportStats: sync,
  }),
);

import {
  battleReportFields,
  battleReportListFields,
  battleReportListItemFields,
  battleReportLossFields,
  battleReportPilotFields,
  battleReportPilotShipFields,
  battleReportPreviewRangeFields,
  battleReportRangeFields,
  battleReportShipFields,
  battleReportTeamUnitFields,
  battleReportUnitShipFields,
  battleReportUnitFields,
} from './fields';

const unit = (key: string, over: object = {}) => ({
  key,
  allianceId: null,
  corporationId: null,
  characterId: null,
  pilots: 1,
  iskLost: 10,
  shipsLost: 1,
  damageDealt: 5,
  involvedKills: 1,
  ...over,
});

const raw = {
  killCount: 3,
  firstKillAt: '2026-12-05T15:01:00.000Z',
  lastKillAt: '2026-12-05T16:00:00.000Z',
  systemIds: [30004696],
  units: [
    unit('alliance:1', { iskLost: 100 }),
    unit('alliance:2', { iskLost: 50 }),
  ],
  pilots: [{ characterId: 1 }, { characterId: 2 }],
  ships: [],
  losses: [],
  edges: [{ a: 'alliance:1', b: 'alliance:2', weight: 3 }],
};

const report = {
  id: 'abc',
  createdAt: new Date('2026-12-06T00:00:00Z'),
  ranges: [],
  rangesHash: 'h',
  teams: [['alliance:1'], []] as string[][],
  creatorCharacterId: 777 as number | null,
};

function context(rawData: object = raw, characterId: number | null = null) {
  return {
    loaders: {
      battleReportRaw: { load: vi.fn(async () => rawData) },
      alliance: {
        load: vi.fn(async (id: number) => ({
          id,
          date_founded: new Date('2010-01-01T00:00:00Z'),
        })),
      },
      corporation: {
        load: vi.fn(async (id: number) => ({ id, date_founded: null })),
      },
      character: {
        load: vi.fn(async (id: number) => ({
          id,
          birthday: new Date('2012-02-02T00:00:00Z'),
        })),
      },
      type: { load: vi.fn(async (id: number) => ({ id })) },
      solarSystem: { load: vi.fn(async (id: number) => ({ id })) },
      userByCharacterId: {
        load: vi.fn(async (id: number) => ({ characterId: id, name: 'Pilot' })),
      },
    },
    user: characterId === null ? undefined : { characterId },
  };
}

const call = (fn: unknown, parent: object, ctx: object) =>
  (fn as any)(parent, {}, ctx, {});

describe('battleReportFields', () => {
  it('reads the raw data through the loader, once per field', async () => {
    const ctx = context();
    await call(battleReportFields.units, report, ctx);
    await call(battleReportFields.summary, report, ctx);
    expect(ctx.loaders.battleReportRaw.load).toHaveBeenCalledWith(report);
    expect(ctx.loaders.battleReportRaw.load).toHaveBeenCalledTimes(2);
  });

  it('places a unit that appeared after saving and keeps the saved team', async () => {
    const teams = await call(battleReportFields.teams, report, context());
    expect(teams[0]).toContain('alliance:1');
    expect(teams.flat().sort()).toEqual(['alliance:1', 'alliance:2']);
  });

  it('counts pilots in the summary from the pilot list', async () => {
    const summary = await call(battleReportFields.summary, report, context());
    expect(summary).toEqual({
      killCount: 3,
      pilotCount: 2,
      iskLost: 150,
      firstKillAt: raw.firstKillAt,
      lastKillAt: raw.lastKillAt,
    });
  });

  it('lets only the creator edit', () => {
    expect(call(battleReportFields.canEdit, report, context(raw, 777))).toBe(
      true,
    );
    expect(call(battleReportFields.canEdit, report, context(raw, 778))).toBe(
      false,
    );
    expect(call(battleReportFields.canEdit, report, context(raw, null))).toBe(
      false,
    );
    expect(
      call(
        battleReportFields.canEdit,
        { ...report, creatorCharacterId: null },
        context(raw, 777),
      ),
    ).toBe(false);
  });

  it('names the creator through the users loader', async () => {
    const ctx = context();
    expect(await call(battleReportFields.creator, report, ctx)).toEqual({
      characterId: 777,
      name: 'Pilot',
    });
    expect(ctx.loaders.userByCharacterId.load).toHaveBeenCalledWith(777);
  });

  it('has no creator on a report saved before ownership', async () => {
    const ctx = context();
    expect(
      await call(
        battleReportFields.creator,
        { ...report, creatorCharacterId: null },
        ctx,
      ),
    ).toBeNull();
    expect(ctx.loaders.userByCharacterId.load).not.toHaveBeenCalled();
  });

  it('formats createdAt as an ISO string', () => {
    expect(call(battleReportFields.createdAt, report, {})).toBe(
      '2026-12-06T00:00:00.000Z',
    );
  });
});

describe('battleReportRangeFields', () => {
  it('formats the times and loads the system', async () => {
    const range = {
      systemId: 30004696,
      start: new Date('2026-12-05T15:00:00Z'),
      end: new Date('2026-12-05T17:00:00Z'),
    };
    const ctx = context();
    expect(call(battleReportRangeFields.start, range, ctx)).toBe(
      '2026-12-05T15:00:00.000Z',
    );
    expect(call(battleReportRangeFields.end, range, ctx)).toBe(
      '2026-12-05T17:00:00.000Z',
    );
    await call(battleReportRangeFields.solarSystem, range, ctx);
    expect(ctx.loaders.solarSystem.load).toHaveBeenCalledWith(30004696);
  });
});

describe('battleReportUnitFields', () => {
  it('returns null without hitting a loader when the unit has no such ID', async () => {
    const ctx = context();
    const parent = unit('alliance:1', { allianceId: 1 });
    expect(
      await call(battleReportUnitFields.character, parent, ctx),
    ).toBeNull();
    expect(
      await call(battleReportUnitFields.corporation, parent, ctx),
    ).toBeNull();
    expect(ctx.loaders.character.load).not.toHaveBeenCalled();
    const alliance = await call(battleReportUnitFields.alliance, parent, ctx);
    expect(alliance.date_founded).toBe('2010-01-01T00:00:00.000Z');
  });
});

describe('ship types', () => {
  it('resolves shipTypeId 0 to null without the loader', async () => {
    const ctx = context();
    for (const fields of [
      battleReportPilotShipFields,
      battleReportShipFields,
    ]) {
      expect(await call(fields.shipType, { shipTypeId: 0 }, ctx)).toBeNull();
    }
    expect(ctx.loaders.type.load).not.toHaveBeenCalled();
    await call(battleReportShipFields.shipType, { shipTypeId: 587 }, ctx);
    expect(ctx.loaders.type.load).toHaveBeenCalledWith(587);
  });
});

describe('loss ship type', () => {
  it('resolves a missing type row to null', async () => {
    const ctx = context();
    ctx.loaders.type.load.mockResolvedValue(null as never);
    expect(
      await call(battleReportLossFields.shipType, { shipTypeId: 587 }, ctx),
    ).toBeNull();
  });
});

describe('loss and pilot fields', () => {
  it('returns a null character for an empty-victim loss', async () => {
    const ctx = context();
    const loss = { characterId: null, corporationId: 9, allianceId: null };
    expect(await call(battleReportLossFields.character, loss, ctx)).toBeNull();
    expect(await call(battleReportLossFields.alliance, loss, ctx)).toBeNull();
    expect(ctx.loaders.character.load).not.toHaveBeenCalled();
  });

  it('loads the pilot character with its birthday as a string', async () => {
    const c = await call(
      battleReportPilotFields.character,
      { characterId: 5 },
      context(),
    );
    expect(c.birthday).toBe('2012-02-02T00:00:00.000Z');
  });
});

describe('battleReportPreviewRangeFields', () => {
  const row = {
    systemId: 30001,
    start: new Date('2026-12-19T00:00:00Z'),
    end: new Date('2026-12-19T01:00:00Z'),
    killCount: 4,
    stats: {
      killCount: 4,
      pilotCount: 3,
      iskLost: 36_000_000,
      firstKillAt: '2026-12-19T00:04:00.000Z',
      lastKillAt: '2026-12-19T00:05:00.000Z',
    },
  };

  it("reads a row's totals", async () => {
    expect(
      await call(battleReportPreviewRangeFields.start, row, context()),
    ).toBe('2026-12-19T00:00:00.000Z');
    expect(
      await call(battleReportPreviewRangeFields.pilotCount, row, context()),
    ).toBe(3);
    expect(
      await call(battleReportPreviewRangeFields.iskLost, row, context()),
    ).toBe(36_000_000);
    expect(
      await call(battleReportPreviewRangeFields.firstKillAt, row, context()),
    ).toBe('2026-12-19T00:04:00.000Z');
  });

  it('is null past the limit, where only the count is known', async () => {
    const counted = { ...row, stats: null };
    expect(
      await call(battleReportPreviewRangeFields.killCount, counted, context()),
    ).toBe(4);
    expect(
      await call(battleReportPreviewRangeFields.pilotCount, counted, context()),
    ).toBeNull();
    expect(
      await call(battleReportPreviewRangeFields.iskLost, counted, context()),
    ).toBeNull();
    expect(
      await call(battleReportPreviewRangeFields.lastKillAt, counted, context()),
    ).toBeNull();
  });
});

describe('summary keeps the list totals current', () => {
  it('hands the report id and its raw data to syncBattleReportStats', async () => {
    sync.mockClear();
    await call(battleReportFields.summary, report, context());
    expect(sync).toHaveBeenCalledWith('abc', 'h', raw);
  });
});

const listItem = {
  id: 'abcDEF1234',
  createdAt: new Date('2026-12-10T20:00:00Z'),
  ranges: [
    {
      systemId: 30000142,
      start: new Date('2026-12-05T10:00:00Z'),
      end: new Date('2026-12-05T11:00:00Z'),
    },
    {
      systemId: 30004696,
      start: new Date('2026-12-05T09:30:00Z'),
      end: new Date('2026-12-05T10:30:00Z'),
    },
    {
      systemId: 30000142,
      start: new Date('2026-12-05T12:00:00Z'),
      end: new Date('2026-12-05T12:30:00Z'),
    },
  ],
  teams: [['alliance:1', 'corporation:2', 'character:3'], ['alliance:4']],
  kills: null,
  pilots: null,
  iskDestroyed: null,
  unitShips: { 'alliance:1': [[587, 3]] } as Record<string, [number, number][]>,
};

describe('battleReportListItemFields', () => {
  it('spans from the earliest start to the latest end', () => {
    expect(call(battleReportListItemFields.start, listItem, context())).toBe(
      '2026-12-05T09:30:00.000Z',
    );
    expect(call(battleReportListItemFields.end, listItem, context())).toBe(
      '2026-12-05T12:30:00.000Z',
    );
  });

  it('lists each solar system once, in saved order', async () => {
    const systems = await call(
      battleReportListItemFields.solarSystems,
      listItem,
      context(),
    );
    expect(systems.map((s: { id: number }) => s.id)).toEqual([
      30000142, 30004696,
    ]);
  });

  it('turns team keys into units with only their own id set', () => {
    const teams = call(battleReportListItemFields.teams, listItem, context());
    expect(teams).toHaveLength(2);
    expect(teams[0]).toEqual([
      {
        key: 'alliance:1',
        allianceId: 1,
        corporationId: null,
        characterId: null,
        ships: [{ shipTypeId: 587, count: 3 }],
      },
      {
        key: 'corporation:2',
        allianceId: null,
        corporationId: 2,
        characterId: null,
        ships: [],
      },
      {
        key: 'character:3',
        allianceId: null,
        corporationId: null,
        characterId: 3,
        ships: [],
      },
    ]);
    expect(teams[1].map((u: { key: string }) => u.key)).toEqual(['alliance:4']);
  });
});

describe('hulls of a report whose totals are not stored yet', () => {
  it('gives every unit an empty ship list', () => {
    const [[unit]] = call(
      battleReportListItemFields.teams,
      { ...listItem, unitShips: null },
      context(),
    );
    expect(unit.ships).toEqual([]);
  });
});

describe('battleReportUnitShipFields', () => {
  it('loads the hull type', async () => {
    const ctx = context();
    const type = await call(
      battleReportUnitShipFields.shipType,
      { shipTypeId: 587, count: 3 },
      ctx,
    );
    expect(ctx.loaders.type.load).toHaveBeenCalledWith(587);
    expect(type.id).toBe(587);
  });
});

describe('battleReportTeamUnitFields', () => {
  it('loads the alliance a unit names', async () => {
    const ctx = context();
    const unit = {
      key: 'alliance:1',
      allianceId: 1,
      corporationId: null,
      characterId: null,
    };
    const alliance = await call(battleReportTeamUnitFields.alliance, unit, ctx);
    expect(ctx.loaders.alliance.load).toHaveBeenCalledWith(1);
    expect(alliance.id).toBe(1);
    expect(
      await call(battleReportTeamUnitFields.corporation, unit, ctx),
    ).toBeNull();
  });
});

describe('battleReportListFields', () => {
  it('derives the page info from the page', () => {
    const info = call(
      battleReportListFields.pageInfo,
      { items: [], currentPage: 2, totalPages: 3, totalCount: 60 },
      context(),
    );
    expect(info).toEqual({
      currentPage: 2,
      totalPages: 3,
      totalCount: 60,
      hasNextPage: true,
      hasPreviousPage: true,
    });
  });
});
