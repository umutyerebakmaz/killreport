import { describe, expect, it } from 'vitest';

import {
  battleReportNewUrl,
  bySide,
  displayToIso,
  isoToDisplay,
  moveUnit,
  rangeFromSearchParams,
  sideOf,
  teamTotals,
} from './battleReport';

const teams = { a: ['alliance:1', 'corporation:2'], b: ['alliance:3'] };
const unit = (
  key: string,
  pilots: number,
  iskLost: number,
  shipsLost: number,
  damageDealt: number,
) => ({ key, pilots, iskLost, shipsLost, damageDealt });

describe('teamTotals', () => {
  it('sums the units of each team and ignores unplaced units', () => {
    const totals = teamTotals(
      [
        unit('alliance:1', 10, 100, 2, 1000),
        unit('corporation:2', 5, 50, 1, 500),
        unit('alliance:3', 7, 300, 4, 700),
        unit('alliance:99', 9, 999, 9, 999),
      ],
      teams,
    );
    expect(totals.a).toMatchObject({
      pilots: 15,
      iskLost: 150,
      shipsLost: 3,
      damageDealt: 1500,
    });
    expect(totals.b).toMatchObject({
      pilots: 7,
      iskLost: 300,
      shipsLost: 4,
      damageDealt: 700,
    });
    expect(totals.a.efficiency).toBeCloseTo(300 / 450);
    expect(totals.b.efficiency).toBeCloseTo(150 / 450);
  });

  it('gives 1 and 0 when only one side lost anything', () => {
    const totals = teamTotals([unit('alliance:3', 7, 300, 4, 0)], teams);
    expect(totals.a.efficiency).toBe(1);
    expect(totals.b.efficiency).toBe(0);
  });

  it('gives null when neither side lost anything', () => {
    const totals = teamTotals([unit('alliance:1', 1, 0, 0, 5)], teams);
    expect(totals.a.efficiency).toBeNull();
    expect(totals.b.efficiency).toBeNull();
  });
});

describe('moveUnit and sideOf', () => {
  it('moves a unit to the other team', () => {
    const moved = moveUnit(teams, 'alliance:1');
    expect(moved.a).toEqual(['corporation:2']);
    expect(moved.b).toEqual(['alliance:3', 'alliance:1']);
    expect(sideOf(moved, 'alliance:1')).toBe('b');
  });

  it('returns to the start after two moves and does not mutate', () => {
    const back = moveUnit(moveUnit(teams, 'alliance:3'), 'alliance:3');
    expect(back.a.slice().sort()).toEqual(teams.a.slice().sort());
    expect(back.b).toEqual(teams.b);
    expect(teams.b).toEqual(['alliance:3']);
  });
});

describe('bySide', () => {
  it('splits rows by their unit key', () => {
    const rows = [
      { unitKey: 'alliance:1' },
      { unitKey: 'alliance:3' },
      { unitKey: 'alliance:99' },
    ];
    const split = bySide(rows, teams);
    expect(split.a).toEqual([rows[0]]);
    expect(split.b).toEqual([rows[1]]);
  });
});

describe('battleReportNewUrl', () => {
  it('spans an hour either side of the kill in UTC', () => {
    const url = battleReportNewUrl(30000142, '2026-12-08T13:19:07Z');
    const params = new URL(url, 'http://x').searchParams;
    expect(url.startsWith('/battle-reports/new?')).toBe(true);
    expect(params.get('system')).toBe('30000142');
    expect(params.get('start')).toBe('2026-12-08T12:19:07Z');
    expect(params.get('end')).toBe('2026-12-08T14:19:07Z');
  });

  it('reads a time with milliseconds as UTC and drops them', () => {
    const params = new URL(
      battleReportNewUrl(1, '2026-12-08T00:30:00.000Z'),
      'http://x',
    ).searchParams;
    expect(params.get('start')).toBe('2026-12-07T23:30:00Z');
    expect(params.get('end')).toBe('2026-12-08T01:30:00Z');
  });
});

describe('rangeFromSearchParams', () => {
  it('reads system, start and end', () => {
    const params = new URLSearchParams({
      system: '30000142',
      start: '2026-12-08T12:00:00Z',
      end: '2026-12-08T14:00:00Z',
    });
    expect(rangeFromSearchParams(params)).toEqual({
      systemId: 30000142,
      start: '2026-12-08T12:00:00Z',
      end: '2026-12-08T14:00:00Z',
    });
  });

  it('returns null when a parameter is missing or invalid', () => {
    expect(
      rangeFromSearchParams(new URLSearchParams({ system: '1', start: 'x' })),
    ).toBeNull();
    expect(
      rangeFromSearchParams(
        new URLSearchParams({ system: 'abc', start: 'a', end: 'b' }),
      ),
    ).toBeNull();
  });
});

describe('isoToDisplay', () => {
  it('shows an ISO UTC time as YYYY-MM-DD HH:mm', () => {
    expect(isoToDisplay('2026-12-08T12:05:00Z')).toBe('2026-12-08 12:05');
  });

  it('converts an offset time to UTC', () => {
    expect(isoToDisplay('2026-12-08T14:05:00+02:00')).toBe('2026-12-08 12:05');
  });
});

describe('displayToIso', () => {
  it('turns YYYY-MM-DD HH:mm into a Z-terminated ISO string', () => {
    expect(displayToIso('2026-12-08 12:05')).toBe('2026-12-08T12:05:00Z');
  });

  it('tolerates surrounding whitespace', () => {
    expect(displayToIso(' 2026-12-08 12:05 ')).toBe('2026-12-08T12:05:00Z');
  });

  it('rejects text that is not the expected format', () => {
    expect(displayToIso('2026-12-08')).toBeNull();
    expect(displayToIso('2026-12-08T12:05')).toBeNull();
    expect(displayToIso('08/12/2026 12:05')).toBeNull();
    expect(displayToIso('')).toBeNull();
  });

  it('rejects dates that do not exist', () => {
    expect(displayToIso('2026-13-01 00:00')).toBeNull();
    expect(displayToIso('2026-02-30 00:00')).toBeNull();
    expect(displayToIso('2026-12-08 24:00')).toBeNull();
    expect(displayToIso('2026-12-08 12:60')).toBeNull();
  });
});
