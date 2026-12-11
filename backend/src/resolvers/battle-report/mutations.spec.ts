import { beforeEach, describe, expect, it, vi } from 'vitest';

const { service } = vi.hoisted(() => ({
  service: {
    createBattleReport: vi.fn(async () => ({ id: 'abcDEF1234' })),
    updateBattleReportTeams: vi.fn(async () => ({ id: 'abcDEF1234' })),
    recordBattleReportView: vi.fn(),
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

describe('updateBattleReportTeams', () => {
  it('is UNAUTHENTICATED without login', async () => {
    await expect(
      call(
        battleReportMutations.updateBattleReportTeams,
        { id: 'abcDEF1234', teams: TEAMS },
        {},
      ),
    ).rejects.toMatchObject({ extensions: { code: 'UNAUTHENTICATED' } });
    expect(service.updateBattleReportTeams).not.toHaveBeenCalled();
  });

  it('saves for the logged-in character', async () => {
    await call(
      battleReportMutations.updateBattleReportTeams,
      { id: 'abcDEF1234', teams: TEAMS },
      loggedIn,
    );
    expect(service.updateBattleReportTeams).toHaveBeenCalledWith(
      'abcDEF1234',
      TEAMS,
      777,
    );
  });
});
