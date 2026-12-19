import { describe, expect, it } from 'vitest';

import {
  fleetComposition,
  battleReportNewUrl,
  addTeam,
  byTeam,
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
  rangesSpan,
  reportSpanLabel,
  uniqueSystems,
  splitForDisplay,
  shipsByTeam,
  sameTeams,
  teamLetter,
  withoutEmptyTeams,
  sortPilots,
  formatDamage,
  isCapsule,
  pilotSummary,
  shownShips,
  destroyedOverTime,
  lossIconSize,
  teamTotals,
  unitLabel,
} from './battleReport';

const teams = [['alliance:1', 'corporation:2'], ['alliance:3']];
const unit = (
  key: string,
  pilots: number,
  iskLost: number,
  shipsLost: number,
  damageDealt: number,
) => ({ key, pilots, iskLost, shipsLost, damageDealt });

const loss = (unitKey: string, value: number, attackerUnitKeys: string[]) => ({
  unitKey,
  value,
  attackerUnitKeys,
});

describe('teamTotals', () => {
  it('sums the units of each team and ignores unplaced units', () => {
    const totals = teamTotals(
      [
        unit('alliance:1', 10, 100, 2, 1000),
        unit('corporation:2', 5, 50, 1, 500),
        unit('alliance:3', 7, 300, 4, 700),
        unit('alliance:99', 9, 999, 9, 999),
      ],
      [],
      teams,
    );
    expect(totals[0]).toMatchObject({
      pilots: 15,
      iskLost: 150,
      shipsLost: 3,
      damageDealt: 1500,
    });
    expect(totals[1]).toMatchObject({
      pilots: 7,
      iskLost: 300,
      shipsLost: 4,
      damageDealt: 700,
    });
  });

  it('credits a loss to every other team that shot it, once per team', () => {
    const totals = teamTotals(
      [],
      [
        loss('alliance:3', 300, ['alliance:1', 'corporation:2']),
        loss('alliance:1', 100, ['alliance:3']),
        loss('corporation:2', 50, ['alliance:3', 'alliance:1']),
      ],
      teams,
    );
    expect(totals.map((t) => t.iskDestroyed)).toEqual([300, 150]);
  });

  it('gives destroyed / (destroyed + lost) as efficiency', () => {
    const totals = teamTotals(
      [unit('alliance:1', 1, 150, 2, 0), unit('alliance:3', 1, 300, 4, 0)],
      [
        loss('alliance:3', 300, ['alliance:1']),
        loss('alliance:1', 150, ['alliance:3']),
      ],
      teams,
    );
    expect(totals[0].efficiency).toBeCloseTo(300 / 450);
    expect(totals[1].efficiency).toBeCloseTo(150 / 450);
  });

  it('gives a team that fought nobody no efficiency, not 100%', () => {
    const three = [['u1'], ['u2'], ['u3'], []];
    const totals = teamTotals(
      [
        unit('u1', 1, 100, 1, 0),
        unit('u2', 1, 300, 1, 0),
        unit('u3', 1, 0, 0, 0),
      ],
      [loss('u1', 100, ['u2']), loss('u2', 300, ['u1'])],
      three,
    );
    expect(totals[0].efficiency).toBeCloseTo(0.75);
    expect(totals[1].efficiency).toBeCloseTo(0.25);
    expect(totals[2].efficiency).toBeNull();
    expect(totals[3].efficiency).toBeNull();
    expect(totals[3].pilots).toBe(0);
  });

  it('credits nobody for friendly fire, NPC-only kills or unplaced shooters', () => {
    const totals = teamTotals(
      [unit('alliance:1', 1, 30, 3, 0)],
      [
        loss('alliance:1', 10, ['corporation:2']),
        loss('alliance:1', 10, []),
        loss('alliance:1', 10, ['alliance:99']),
      ],
      teams,
    );
    expect(totals.map((t) => t.iskDestroyed)).toEqual([0, 0]);
    expect(totals[0].efficiency).toBe(0);
    expect(totals[1].efficiency).toBeNull();
  });
});

describe('team editing', () => {
  it('names teams by letter', () => {
    expect(teamLetter(0)).toBe('A');
    expect(teamLetter(2)).toBe('C');
  });

  it('moves a unit to the chosen team without mutating', () => {
    expect(moveUnit([['x', 'y'], ['z']], 'y', 1)).toEqual([['x'], ['z', 'y']]);
    expect(moveUnit([['x'], ['z'], []], 'x', 2)).toEqual([[], ['z'], ['x']]);
    expect(teams).toEqual([['alliance:1', 'corporation:2'], ['alliance:3']]);
    moveUnit(teams, 'alliance:3', 0);
    expect(teams[1]).toEqual(['alliance:3']);
  });

  it('adds an empty team, up to four', () => {
    expect(addTeam([['x'], ['y']])).toEqual([['x'], ['y'], []]);
    expect(addTeam([['a'], ['b'], ['c'], ['d']])).toHaveLength(4);
  });

  it('drops empty teams for saving', () => {
    expect(withoutEmptyTeams([['x'], [], ['y']])).toEqual([['x'], ['y']]);
  });

  it('compares teams in order, ignoring order inside a team', () => {
    expect(sameTeams([['x', 'y'], ['z']], [['y', 'x'], ['z']])).toBe(true);
    expect(sameTeams([['x'], ['z']], [['z'], ['x']])).toBe(false);
    expect(sameTeams([['x'], ['z']], [['x'], ['z'], []])).toBe(false);
  });
});

describe('byTeam', () => {
  it('splits rows by their unit key', () => {
    const rows = [
      { unitKey: 'alliance:1' },
      { unitKey: 'alliance:3' },
      { unitKey: 'alliance:99' },
    ];
    const split = byTeam(rows, teams);
    expect(split[0]).toEqual([rows[0]]);
    expect(split[1]).toEqual([rows[1]]);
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
  it('folds units of a side per hull, drops unknown hulls and unplaced', () => {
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
    expect(result[0]).toEqual([
      {
        shipTypeId: 1,
        name: 'Rifter',
        shipType: { id: 1, name: 'Rifter' },
        pilots: 5,
        lost: 3,
        iskLost: 30,
      },
    ]);
    // A killmail that left an attacker's hull out says nothing of the fleet;
    // that pilot is counted under the hull they are known to have flown.
    expect(result[1]).toEqual([]);
  });

  it('puts the most flown hull first, the costlier loss on a tie', () => {
    const row = (id: number, pilots: number, iskLost: number) => ({
      unitKey: 'alliance:1',
      shipType: { id, name: `Ship ${id}` },
      pilots,
      lost: 1,
      iskLost,
    });
    const [team] = shipsByTeam(
      [row(1, 2, 900), row(2, 72, 10), row(3, 2, 5_000)],
      teams,
    );
    expect(team.map((s) => s.shipTypeId)).toEqual([2, 3, 1]);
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
    expect(result[0].map((l) => l.time)).toEqual([
      '2026-12-08T12:01:00Z',
      '2026-12-08T12:05:00Z',
    ]);
    expect(result[1]).toHaveLength(1);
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
  it('sorts by pilots descending without mutating, ties by ISK lost', () => {
    const input = [
      { k: 'a', iskLost: 5, pilots: 1 },
      { k: 'b', iskLost: 9, pilots: 1 },
      { k: 'c', iskLost: 5, pilots: 4 },
    ];
    expect(sortUnits(input).map((u) => u.k)).toEqual(['c', 'b', 'a']);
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

describe('rangesSpan', () => {
  it('runs from the earliest start to the latest end', () => {
    expect(
      rangesSpan([
        { start: '2026-12-09T12:00:00.000Z', end: '2026-12-09T14:00:00.000Z' },
        { start: '2026-12-09T10:00:00.000Z', end: '2026-12-09T11:00:00.000Z' },
        { start: '2026-12-09T13:00:00.000Z', end: '2026-12-09T23:00:00.000Z' },
      ]),
    ).toEqual({
      start: '2026-12-09T10:00:00.000Z',
      end: '2026-12-09T23:00:00.000Z',
    });
  });

  it('is null without ranges', () => {
    expect(rangesSpan([])).toBeNull();
  });
});

describe('uniqueSystems', () => {
  it('names each system once, in saved order', () => {
    const system = (id: number) => ({ id, name: `S${id}` });
    const ranges = [
      { solarSystem: system(2) },
      { solarSystem: system(1) },
      { solarSystem: system(2) },
    ];
    expect(uniqueSystems(ranges).map((s) => s.id)).toEqual([2, 1]);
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

describe('isCapsule', () => {
  it('knows both capsule hulls and nothing else', () => {
    expect(isCapsule(670)).toBe(true);
    expect(isCapsule(33328)).toBe(true);
    expect(isCapsule(17738)).toBe(false);
    expect(isCapsule(null)).toBe(false);
  });
});

describe('formatDamage', () => {
  it('reads like a fight report: 412, 32.3k, 384k, 1.28M', () => {
    expect(formatDamage(411.6)).toBe('412');
    expect(formatDamage(32_340)).toBe('32.3k');
    expect(formatDamage(384_000)).toBe('384k');
    expect(formatDamage(1_280_000)).toBe('1.28M');
  });
});

describe('pilotSummary', () => {
  const ship = (
    id: number,
    damageDealt: number,
    loss?: { killmailId: number; value: number; taken: number },
  ) => ({
    shipType: { id, name: `Ship ${id}` },
    damageDealt,
    kills: damageDealt > 0 ? 1 : 0,
    lossValue: loss?.value ?? null,
    lossKillmailId: loss?.killmailId ?? null,
    damageTaken: loss?.taken ?? null,
  });

  it('leads with the hull that did the most damage, never a capsule', () => {
    const summary = pilotSummary([
      ship(670, 900, { killmailId: 3, value: 10_000, taken: 1_000 }),
      ship(17738, 100),
      ship(11987, 400, { killmailId: 2, value: 2e8, taken: 62_800 }),
    ]);
    expect(summary.primary?.shipType?.id).toBe(11987);
    expect(summary.damage).toBe(1400);
    expect(summary.kills).toBe(3);
    expect(summary.lossValue).toBe(2e8 + 10_000);
    // Tanked counts hulls only: a pod's damage says nothing of the fight.
    expect(summary.tanked).toBe(62_800);
    expect(summary.lostShip).toBe(true);
    expect(summary.lostPod).toBe(true);
    // Two losses: no single killmail to link the row to.
    expect(summary.lossKillmailId).toBeNull();
  });

  it('prefers a named hull over the unnamed one a killmail left out', () => {
    const unnamed = { ...ship(0, 5_000), shipType: null };
    const summary = pilotSummary([
      unnamed,
      ship(670, 0, { killmailId: 4, value: 10_000, taken: 900 }),
      ship(17738, 0, { killmailId: 3, value: 2e8, taken: 60_000 }),
    ]);
    expect(summary.primary?.shipType?.id).toBe(17738);

    // With nothing but a capsule named, the capsule still beats no name.
    const podOnly = pilotSummary([
      unnamed,
      ship(670, 0, { killmailId: 4, value: 10_000, taken: 900 }),
    ]);
    expect(podOnly.primary?.shipType?.id).toBe(670);
  });

  it('links a single loss and reports no tanked damage without one', () => {
    const lost = pilotSummary([
      ship(17738, 0, { killmailId: 7, value: 1, taken: 5 }),
    ]);
    expect(lost.lossKillmailId).toBe(7);

    const survived = pilotSummary([ship(17738, 50)]);
    expect(survived.tanked).toBeNull();
    expect(survived.lostShip).toBe(false);
    expect(survived.lostPod).toBe(false);
  });
});

describe('shownShips', () => {
  const named = (id: number) => ({ shipType: { id, name: `Ship ${id}` } });
  const unnamed = { shipType: null };

  it('hides the unnamed hull when a named ship is there', () => {
    expect(shownShips([unnamed, named(17738), named(670)])).toEqual([
      named(17738),
      named(670),
    ]);
  });

  it('keeps it when nothing is named', () => {
    expect(shownShips([unnamed])).toEqual([unnamed]);
  });
});

describe('destroyedOverTime', () => {
  const at = (minute: number) =>
    `2026-12-08T13:${String(19 + minute).padStart(2, '0')}:00.000Z`;
  const loss = (
    unitKey: string,
    minute: number,
    value: number,
    by: string[],
  ) => ({
    unitKey,
    time: at(minute),
    value,
    attackerUnitKeys: by,
  });

  it('steps each team up by the losses it had a shooter on', () => {
    const series = destroyedOverTime(
      [
        loss('alliance:3', 1, 100, ['alliance:1']),
        loss('alliance:1', 2, 40, ['alliance:3']),
        // Friendly fire does not count: only team B scores this one.
        loss('corporation:2', 3, 7, ['alliance:1', 'alliance:3']),
        loss('alliance:3', 4, 60, ['alliance:1', 'corporation:2']),
      ],
      teams,
    );
    const ms = (minute: number) => Date.parse(at(minute));
    // Both lines start at the first kill and end at the last one.
    expect(series[0]).toEqual([
      [ms(1), 0],
      [ms(1), 100],
      [ms(4), 160],
    ]);
    expect(series[1]).toEqual([
      [ms(1), 0],
      [ms(2), 40],
      [ms(3), 47],
      [ms(4), 47],
    ]);
  });

  it('is empty without losses', () => {
    expect(destroyedOverTime([], teams)).toEqual([[], []]);
  });
});

describe('lossIconSize', () => {
  it('draws every hull at 32px and a capsule at half that', () => {
    expect(lossIconSize(17738)).toBe(32);
    expect(lossIconSize(23919)).toBe(32);
    expect(lossIconSize(670)).toBe(16);
    expect(lossIconSize(33328)).toBe(16);
    expect(lossIconSize(null)).toBe(32);
  });
});

describe('fleetComposition', () => {
  const hull = (id: number, group: string | null, pilots: number) => ({
    shipTypeId: id,
    pilots,
    shipType: {
      id,
      name: `Hull ${id}`,
      group: group === null ? null : { name: group },
    },
  });
  /** Each team's hulls of a class as [id, pilots]. */
  const flown = (row: {
    hulls: { hull: { id: number }; pilots: number }[][];
  }) =>
    row.hulls.map((team) => team.map(({ hull, pilots }) => [hull.id, pilots]));

  it('counts pilots per ship class per team, the biggest class first', () => {
    const result = fleetComposition([
      [hull(1, 'Logistics', 3), hull(2, 'Heavy Assault Cruiser', 10)],
      [hull(3, 'Heavy Assault Cruiser', 4), hull(4, 'Interdictor', 1)],
    ]);
    expect(
      result.classes.map(({ name, counts, total }) => [name, counts, total]),
    ).toEqual([
      ['Heavy Assault Cruiser', [10, 4], 14],
      ['Logistics', [3, 0], 3],
      ['Interdictor', [0, 1], 1],
    ]);
    expect(result.max).toBe(10);
    expect(result.teamPilots).toEqual([13, 5]);
  });

  it("lists each team's hulls under their class, the most flown first", () => {
    const [hac] = fleetComposition([
      [
        hull(2, 'Heavy Assault Cruiser', 4),
        hull(5, 'Heavy Assault Cruiser', 6),
      ],
      [hull(2, 'Heavy Assault Cruiser', 1)],
    ]).classes;
    expect(flown(hac)).toEqual([
      [
        [5, 6],
        [2, 4],
      ],
      [[2, 1]],
    ]);
  });

  it('leaves capsules out and folds the long tail into Other, hulls and all', () => {
    const result = fleetComposition(
      [
        [
          hull(670, 'Capsule', 9),
          hull(1, 'A', 5),
          hull(2, 'B', 4),
          hull(3, 'C', 2),
          hull(4, null, 1),
        ],
      ],
      2,
    );
    expect(result.classes.map((c) => [c.name, c.counts[0]])).toEqual([
      ['A', 5],
      ['B', 4],
      ['Other', 3],
    ]);
    expect(flown(result.classes[2])).toEqual([
      [
        [3, 2],
        [4, 1],
      ],
    ]);
  });
});
