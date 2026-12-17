import { describe, expect, it } from 'vitest';
import type { ShareBattleReport } from './battleReportShare';
import {
  battleReportShareProps,
  battleReportShareText,
  isShareReportId,
  TEAM_HEX,
} from './battleReportShare';

const system = (id: number, name: string) => ({
  id,
  name,
  securityStatus: -0.5,
  constellation: { region: { name: 'Delve' } },
});

const unit = (
  key: string,
  name: string | null,
  pilots: number,
  iskLost: number,
) => {
  const [kind, id] = key.split(':');
  const entity = name ? { id: Number(id), name, ticker: 'T' } : null;
  return {
    key,
    pilots,
    iskLost,
    shipsLost: 1,
    damageDealt: 0,
    alliance: kind === 'alliance' ? entity : null,
    corporation: kind === 'corporation' ? entity : null,
    character: null,
  };
};

const report = (over: Partial<ShareBattleReport> = {}): ShareBattleReport => ({
  id: 'aB3dE5gH7j',
  ranges: [
    {
      start: '2026-12-10T18:00:00.000Z',
      end: '2026-12-10T20:00:00.000Z',
      solarSystem: system(30004759, '1DQ1-A'),
    },
    {
      start: '2026-12-10T18:00:00.000Z',
      end: '2026-12-10T20:00:00.000Z',
      solarSystem: system(30004760, 'T5ZI-S'),
    },
  ],
  summary: {
    killCount: 312,
    pilotCount: 1845,
    iskLost: 4e9,
    firstKillAt: '2026-12-10T18:04:00.000Z',
    lastKillAt: '2026-12-10T19:16:00.000Z',
  },
  teams: [['alliance:1', 'corporation:2'], ['alliance:3'], []],
  units: [
    unit('alliance:1', 'Goonswarm Federation', 900, 1e9),
    unit('corporation:2', null, 20, 0),
    unit('alliance:3', 'Pandemic Horde', 925, 3e9),
  ],
  losses: [
    { unitKey: 'alliance:3', value: 3e9, attackerUnitKeys: ['alliance:1'] },
    { unitKey: 'alliance:1', value: 1e9, attackerUnitKeys: ['alliance:3'] },
  ],
  ...over,
});

describe('isShareReportId', () => {
  it('accepts the 10-character base62 ids the backend makes', () => {
    expect(isShareReportId('aB3dE5gH7j')).toBe(true);
    expect(isShareReportId('aB3dE5gH7')).toBe(false);
    expect(isShareReportId('aB3dE5gH7-')).toBe(false);
  });
});

describe('battleReportShareProps', () => {
  it('names the first system and counts the others', () => {
    const p = battleReportShareProps(report());
    expect(p.systemName).toBe('1DQ1-A');
    expect(p.moreSystems).toBe('+1 system');
    expect(p.regionName).toBe('Delve');
    expect(p.date).toBe('2026-12-10 18:04 UTC');
    expect(p.duration).toBe('1h 12m');
    expect(p.kills).toBe('312');
    expect(p.pilots).toBe('1,845');
    expect(p.iskLost).toBe('4.00B');
  });

  it('gives each team its colour, lead unit, ISK destroyed and share', () => {
    const [a, b, ...rest] = battleReportShareProps(report()).teams;
    expect(rest).toEqual([]);
    expect(a).toMatchObject({
      letter: 'A',
      color: TEAM_HEX[0],
      leadName: 'Goonswarm Federation',
      moreUnits: 0,
      pilots: '920',
      destroyed: '3.00B',
      efficiency: '75%',
      share: 0.75,
    });
    expect(a.logos).toHaveLength(2);
    expect(a.logos[1]).toContain('/corporations/2/');
    expect(b).toMatchObject({ letter: 'B', color: TEAM_HEX[1], share: 0.25 });
  });
});

describe('battleReportShareText', () => {
  it('describes the fight without dashes or middle dots in the prose', () => {
    expect(battleReportShareText(report())).toEqual({
      title: 'Battle report: 1DQ1-A, T5ZI-S',
      description:
        '2026-12-10 18:04 UTC, 1h 12m. 312 kills, 1,845 pilots, 4.00B ISK lost. ' +
        'Goonswarm Federation (3.00B ISK destroyed) vs Pandemic Horde (1.00B ISK destroyed)',
    });
  });
});
