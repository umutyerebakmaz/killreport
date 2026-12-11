import { describe, expect, it } from 'vitest';

import {
  battleReportNewUrl,
  bySide,
  claimReportView,
  displayToIso,
  durationLabel,
  formatLossTime,
  sortUnits,
  spansMultipleUtcDays,
  isoToDisplay,
  isoToUtcTime,
  lossesByTeam,
  moveUnit,
  killsLabel,
  killTimeLabel,
  rangeFromSearchParams,
  reportSpanLabel,
  splitForDisplay,
  shipsByTeam,
  sideOf,
  sortPilots,
  teamTotals,
  unitLabel,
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

  it('rejects times that do not end in Z', () => {
    for (const [start, end] of [
      ['2026-12-08T12:00:00', '2026-12-08T14:00:00Z'],
      ['2026-12-08T12:00:00Z', '2026-12-08T14:00:00+02:00'],
      ['2026-12-08', '2026-12-09'],
      ['garbageZ', '2026-12-08T14:00:00Z'],
    ]) {
      expect(
        rangeFromSearchParams(new URLSearchParams({ system: '1', start, end })),
      ).toBeNull();
    }
  });
});

describe('killTimeLabel and killsLabel', () => {
  it('formats UTC kill times and kill counts', () => {
    expect(killTimeLabel('2026-12-08T12:05:09Z')).toBe('2026-12-08 12:05 UTC');
    expect(killTimeLabel(null)).toBeNull();
    expect(killsLabel(1)).toBe('1 kill');
    expect(killsLabel(3)).toBe('3 kills');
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

describe('unitLabel', () => {
  it('prefers the entity name and falls back to the key id', () => {
    expect(
      unitLabel({
        key: 'alliance:1',
        alliance: { name: 'Goons', ticker: 'GSF' },
      }),
    ).toEqual({ name: 'Goons', ticker: 'GSF' });
    expect(
      unitLabel({ key: 'character:77', character: { name: 'Bob' } }),
    ).toEqual({ name: 'Bob', ticker: null });
    expect(unitLabel({ key: 'corporation:5' })).toEqual({
      name: 'Corporation 5',
      ticker: null,
    });
  });
});

describe('sortPilots', () => {
  const ship = (damageDealt: number, lossValue: number | null) => ({
    damageDealt,
    lossValue,
  });
  it('sorts by total loss value, then damage, treating null loss as 0', () => {
    const sorted = sortPilots([
      { id: 'low-dmg', ships: [ship(10, null)] },
      { id: 'lost', ships: [ship(0, 100), ship(0, 50)] },
      { id: 'high-dmg', ships: [ship(500, null)] },
    ]);
    expect(sorted.map((p) => p.id)).toEqual(['lost', 'high-dmg', 'low-dmg']);
  });
});

describe('shipsByTeam', () => {
  it('folds units of a side per hull, keeps unknown hulls, drops unplaced', () => {
    const rows = [
      {
        unitKey: 'alliance:1',
        shipType: { id: 1, name: 'Rifter' },
        pilots: 2,
        lost: 1,
        iskLost: 10,
      },
      {
        unitKey: 'corporation:2',
        shipType: { id: 1, name: 'Rifter' },
        pilots: 3,
        lost: 2,
        iskLost: 20,
      },
      { unitKey: 'alliance:3', shipType: null, pilots: 1, lost: 0, iskLost: 0 },
      {
        unitKey: 'alliance:99',
        shipType: { id: 1, name: 'Rifter' },
        pilots: 9,
        lost: 9,
        iskLost: 9,
      },
    ];
    const result = shipsByTeam(rows, teams);
    expect(result.a).toEqual([
      { shipTypeId: 1, name: 'Rifter', pilots: 5, lost: 3, iskLost: 30 },
    ]);
    expect(result.b).toEqual([
      {
        shipTypeId: null,
        name: 'Unknown ship',
        pilots: 1,
        lost: 0,
        iskLost: 0,
      },
    ]);
  });
});

describe('lossesByTeam and time helpers', () => {
  it('orders losses by time per team', () => {
    const result = lossesByTeam(
      [
        { unitKey: 'alliance:1', time: '2026-12-08T12:05:00Z' },
        { unitKey: 'alliance:1', time: '2026-12-08T12:01:00Z' },
        { unitKey: 'alliance:3', time: '2026-12-08T12:02:00Z' },
      ],
      teams,
    );
    expect(result.a.map((l) => l.time)).toEqual([
      '2026-12-08T12:01:00Z',
      '2026-12-08T12:05:00Z',
    ]);
    expect(result.b).toHaveLength(1);
  });
  it('formats UTC time and duration', () => {
    expect(isoToUtcTime('2026-12-08T12:05:09Z')).toBe('12:05:09');
    expect(durationLabel('2026-12-08T12:00:00Z', '2026-12-08T13:05:00Z')).toBe(
      '1h 05m',
    );
    expect(durationLabel('2026-12-08T12:00:00Z', '2026-12-08T12:42:00Z')).toBe(
      '42m',
    );
    expect(durationLabel(null, '2026-12-08T12:42:00Z')).toBeNull();
  });
});

describe('sortUnits', () => {
  it('sorts by ISK lost descending without mutating, ties by pilots', () => {
    const input = [
      { k: 'a', iskLost: 5, pilots: 1 },
      { k: 'b', iskLost: 9, pilots: 1 },
      { k: 'c', iskLost: 5, pilots: 4 },
    ];
    expect(sortUnits(input).map((u) => u.k)).toEqual(['b', 'c', 'a']);
    expect(input[0].k).toBe('a');
  });
});

describe('loss time display', () => {
  it('adds the date only when losses span more than one UTC day', () => {
    expect(
      spansMultipleUtcDays(['2026-12-08T12:00:00Z', '2026-12-08T23:59:59Z']),
    ).toBe(false);
    expect(
      spansMultipleUtcDays(['2026-12-08T23:59:59Z', '2026-12-09T00:00:01Z']),
    ).toBe(true);
    expect(spansMultipleUtcDays([])).toBe(false);
    expect(formatLossTime('2026-12-09T00:00:01Z', false)).toBe('00:00:01');
    expect(formatLossTime('2026-12-09T00:00:01Z', true)).toBe(
      '2026-12-09 00:00:01',
    );
  });
});

describe('reportSpanLabel', () => {
  it('shows one UTC day once', () => {
    expect(
      reportSpanLabel('2026-12-05T15:00:00.000Z', '2026-12-05T17:00:00.000Z'),
    ).toBe('Dec 5, 15:00–17:00 UTC');
  });

  it('names both days when the span crosses midnight UTC', () => {
    expect(
      reportSpanLabel('2026-12-05T23:30:00.000Z', '2026-12-06T00:15:00.000Z'),
    ).toBe('Dec 5, 23:30 – Dec 6, 00:15 UTC');
  });
});

describe('splitForDisplay', () => {
  it('keeps up to four and counts the rest', () => {
    expect(splitForDisplay([1, 2, 3, 4, 5, 6], 4)).toEqual({
      shown: [1, 2, 3, 4],
      hidden: 2,
    });
    expect(splitForDisplay([1, 2], 4)).toEqual({ shown: [1, 2], hidden: 0 });
  });
});

describe('claimReportView', () => {
  const memoryStorage = () => {
    const data = new Map<string, string>();
    return {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    };
  };

  it('claims a report the first time in a session, never again', () => {
    const storage = memoryStorage();
    expect(claimReportView(storage, 'abcDEF1234')).toBe(true);
    expect(claimReportView(storage, 'abcDEF1234')).toBe(false);
    expect(claimReportView(storage, 'xyzXYZ9876')).toBe(true);
  });

  it('still counts when the browser refuses storage', () => {
    const storage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(claimReportView(storage, 'abcDEF1234')).toBe(true);
  });
});
