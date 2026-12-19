import { beforeEach, describe, expect, it, vi } from 'vitest';

const { service } = vi.hoisted(() => ({
  service: {
    createBattleReport: vi.fn(async () => ({ id: 'abcDEF1234' })),
    updateBattleReport: vi.fn(async () => ({ id: 'abcDEF1234' })),
    recordBattleReportView: vi.fn(),
    deleteBattleReport: vi.fn(async () => true),
  },
}));
vi.mock('@services/battle-report/battle-report.service', () => service);

import { battleReportMutations } from './mutations';

const RANGES = [
  {
    solarSystemId: 30002187,
    start: '2026-12-08T09:00:00Z',
    end: '2026-12-08T11:00:00Z',
  },
];
const TEAMS = [['alliance:1'], ['alliance:2'], ['corporation:3']];
const loggedIn = { user: { characterId: 777 } };

const call = (fn: unknown, args: object, ctx: object) =>
  (fn as any)({}, args, ctx, {});

beforeEach(() => vi.clearAllMocks());

describe('createBattleReport', () => {
  it('is UNAUTHENTICATED without login', async () => {
    await expect(
      call(battleReportMutations.createBattleReport, { ranges: RANGES }, {}),
    ).rejects.toMatchObject({ extensions: { code: 'UNAUTHENTICATED' } });
    expect(service.createBattleReport).not.toHaveBeenCalled();
  });

  it('creates the report for the logged-in character', async () => {
    await call(
      battleReportMutations.createBattleReport,
      { ranges: RANGES },
      loggedIn,
    );
    expect(service.createBattleReport).toHaveBeenCalledWith(
      [{ systemId: 30002187, start: RANGES[0].start, end: RANGES[0].end }],
      expect.any(Date),
      777,
    );
  });
});

describe('updateBattleReport', () => {
  it('is UNAUTHENTICATED without login', async () => {
    await expect(
      call(
        battleReportMutations.updateBattleReport,
        { id: 'abcDEF1234', ranges: RANGES, teams: TEAMS },
        {},
      ),
    ).rejects.toMatchObject({ extensions: { code: 'UNAUTHENTICATED' } });
    expect(service.updateBattleReport).not.toHaveBeenCalled();
  });

  it('saves the ranges and teams for the logged-in character', async () => {
    await call(
      battleReportMutations.updateBattleReport,
      { id: 'abcDEF1234', ranges: RANGES, teams: TEAMS },
      loggedIn,
    );
    expect(service.updateBattleReport).toHaveBeenCalledWith(
      'abcDEF1234',
      [{ systemId: 30002187, start: RANGES[0].start, end: RANGES[0].end }],
      TEAMS,
      expect.any(Date),
      777,
    );
  });

  it('passes no teams when none are sent', async () => {
    await call(
      battleReportMutations.updateBattleReport,
      { id: 'abcDEF1234', ranges: RANGES },
      loggedIn,
    );
    expect(service.updateBattleReport).toHaveBeenCalledWith(
      'abcDEF1234',
      expect.any(Array),
      undefined,
      expect.any(Date),
      777,
    );
  });
});

describe('deleteBattleReport', () => {
  it('is UNAUTHENTICATED without login', async () => {
    await expect(
      call(battleReportMutations.deleteBattleReport, { id: 'abcDEF1234' }, {}),
    ).rejects.toMatchObject({ extensions: { code: 'UNAUTHENTICATED' } });
    expect(service.deleteBattleReport).not.toHaveBeenCalled();
  });

  it('deletes as the logged-in character', async () => {
    await expect(
      call(
        battleReportMutations.deleteBattleReport,
        { id: 'abcDEF1234' },
        loggedIn,
      ),
    ).resolves.toBe(true);
    expect(service.deleteBattleReport).toHaveBeenCalledWith('abcDEF1234', 777);
  });
});
