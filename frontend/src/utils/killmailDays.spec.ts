import { describe, expect, it } from 'vitest';

import { addToDay, dayTotalsOf, isLossOf } from './killmailDays';

const FETCHED = [
  { date: '2026-12-22', count: 755, iskDestroyed: 1_000, iskLost: 0 },
  { date: '2026-12-21', count: 10, iskDestroyed: 500, iskLost: 70 },
];

describe('dayTotalsOf', () => {
  it('maps each day to its count and ISK', () => {
    expect(dayTotalsOf(FETCHED).get('2026-12-21')).toEqual({
      count: 10,
      iskDestroyed: 500,
      iskLost: 70,
    });
  });

  it('is empty before the counts arrive', () => {
    expect(dayTotalsOf(undefined).size).toBe(0);
  });

  it('adds live kills to both the count and the ISK of their day', () => {
    let live = addToDay(new Map(), '2026-12-22T10:00:00Z', 200);
    live = addToDay(live, '2026-12-22T10:00:05Z', 50);
    const totals = dayTotalsOf(FETCHED, live);

    expect(totals.get('2026-12-22')).toEqual({
      count: 757,
      iskDestroyed: 1_250,
      iskLost: 0,
    });
    expect(totals.get('2026-12-21')).toEqual({
      count: 10,
      iskDestroyed: 500,
      iskLost: 70,
    });
  });

  it('opens a day the fetched counts do not have yet', () => {
    const live = addToDay(new Map(), '2026-12-23T00:00:01Z', 300);
    expect(dayTotalsOf(FETCHED, live).get('2026-12-23')).toEqual({
      count: 1,
      iskDestroyed: 300,
      iskLost: 0,
    });
  });
});

describe('isLossOf', () => {
  const victim = {
    character: { id: 11 },
    corporation: { id: 12 },
    alliance: { id: 13 },
    factionId: 14,
  };

  it.each([
    ['characterId', 11],
    ['corporationId', 12],
    ['allianceId', 13],
    ['factionId', 14],
  ])('is a loss when the victim is the %s', (field, id) => {
    expect(isLossOf(victim, { [field]: id })).toBe(true);
    expect(isLossOf(victim, { [field]: 99 })).toBe(false);
  });

  it('goes by the narrowest entity, as the fetched totals do', () => {
    expect(isLossOf(victim, { characterId: 99, allianceId: 13 })).toBe(false);
  });

  it('is never a loss for a place, or without a scope', () => {
    expect(isLossOf(victim, { regionId: 11 })).toBe(false);
    expect(isLossOf(victim, undefined)).toBe(false);
  });

  it('is no loss without a victim', () => {
    expect(isLossOf(null, { allianceId: 13 })).toBe(false);
  });
});

describe('addToDay', () => {
  it("puts the page's own loss under iskLost", () => {
    const after = addToDay(new Map(), '2026-12-22T10:00:00Z', 200, true);
    expect(after.get('2026-12-22')).toEqual({
      count: 1,
      iskDestroyed: 0,
      iskLost: 200,
    });
  });

  it('counts a kill without a value and leaves the given map alone', () => {
    const before = new Map();
    const after = addToDay(before, '2026-12-22T10:00:00Z', null);
    expect(after.get('2026-12-22')).toEqual({
      count: 1,
      iskDestroyed: 0,
      iskLost: 0,
    });
    expect(before.size).toBe(0);
  });
});
