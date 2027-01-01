import { beforeEach, describe, expect, it, vi } from 'vitest';

const { prisma } = vi.hoisted(() => ({ prisma: { $queryRaw: vi.fn() } }));

vi.mock('@services/prisma', () => ({ default: prisma }));

import { hasLiveScope, isInLiveScope } from './live-killmail.service';

// Rows are remembered by killmail, so every test takes an id of its own.
let id = 1_000;

const ROW = {
  victim_character_id: 11,
  victim_corporation_id: 12,
  victim_alliance_id: 13,
  victim_faction_id: 14,
  attacker_character_ids: [21, 31],
  attacker_corporation_ids: [22, 32],
  attacker_alliance_ids: [23, 33],
  attacker_faction_ids: [24, 34],
  region_id: 41,
  constellation_id: 42,
  solar_system_id: 43,
};

beforeEach(() => {
  id += 1;
  prisma.$queryRaw.mockReset().mockResolvedValue([ROW]);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('hasLiveScope', () => {
  it.each([undefined, null, {}, { allianceId: null }])(
    'is false for %j',
    (scope) => expect(hasLiveScope(scope)).toBe(false),
  );

  it('is true once one field is set', () => {
    expect(hasLiveScope({ regionId: 41 })).toBe(true);
  });
});

describe('isInLiveScope', () => {
  it.each([
    ['characterId', 11],
    ['corporationId', 12],
    ['allianceId', 13],
    ['factionId', 14],
  ])('matches the victim by %s', async (field, value) => {
    expect(await isInLiveScope(id, { [field]: value })).toBe(true);
  });

  it.each([
    ['characterId', 31],
    ['corporationId', 32],
    ['allianceId', 33],
    ['factionId', 34],
  ])('matches any attacker by %s', async (field, value) => {
    expect(await isInLiveScope(id, { [field]: value })).toBe(true);
  });

  it.each([
    ['regionId', 41],
    ['constellationId', 42],
    ['systemId', 43],
  ])('matches the place by %s', async (field, value) => {
    expect(await isInLiveScope(id, { [field]: value })).toBe(true);
  });

  it.each([
    'characterId',
    'corporationId',
    'allianceId',
    'factionId',
    'regionId',
    'constellationId',
    'systemId',
  ])('rejects another %s', async (field) => {
    expect(await isInLiveScope(id, { [field]: 99 })).toBe(false);
  });

  it('needs every field given to match', async () => {
    expect(await isInLiveScope(id, { allianceId: 13, regionId: 41 })).toBe(
      true,
    );
    expect(await isInLiveScope(id, { allianceId: 13, regionId: 99 })).toBe(
      false,
    );
  });

  it('takes a null attacker list as no attackers', async () => {
    prisma.$queryRaw.mockResolvedValue([
      { ...ROW, attacker_alliance_ids: null },
    ]);
    expect(await isInLiveScope(id, { allianceId: 23 })).toBe(false);
  });

  it('reads the row once for subscribers asking at the same time', async () => {
    await Promise.all([
      isInLiveScope(id, { allianceId: 13 }),
      isInLiveScope(id, { regionId: 41 }),
      isInLiveScope(id, { systemId: 99 }),
    ]);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('lets a killmail without a row through to nobody, and asks again', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);
    expect(await isInLiveScope(id, { allianceId: 13 })).toBe(false);
    expect(await isInLiveScope(id, { allianceId: 13 })).toBe(true);
  });

  it('answers false on a failed read, and asks again', async () => {
    prisma.$queryRaw.mockRejectedValueOnce(new Error('connection lost'));
    expect(await isInLiveScope(id, { allianceId: 13 })).toBe(false);
    expect(await isInLiveScope(id, { allianceId: 13 })).toBe(true);
  });

  it('forgets the oldest rows', async () => {
    const first = id;
    for (let i = 0; i <= 100; i++) {
      await isInLiveScope(id, { allianceId: 13 });
      id += 1;
    }
    prisma.$queryRaw.mockClear();
    await isInLiveScope(first, { allianceId: 13 });
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('forgets a row after a minute', async () => {
    vi.useFakeTimers();
    try {
      await isInLiveScope(id, { allianceId: 13 });
      vi.advanceTimersByTime(60_001);
      await isInLiveScope(id, { allianceId: 13 });
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
