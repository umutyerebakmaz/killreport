import { describe, expect, it, vi } from 'vitest';

import {
  battleReportFields,
  battleReportLossFields,
  battleReportPilotFields,
  battleReportPilotShipFields,
  battleReportRangeFields,
  battleReportShipFields,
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
  teams: { a: ['alliance:1'], b: [] as string[] },
};

function context(rawData: object = raw) {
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
    },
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
    expect(teams.a).toContain('alliance:1');
    expect([...teams.a, ...teams.b].sort()).toEqual([
      'alliance:1',
      'alliance:2',
    ]);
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
