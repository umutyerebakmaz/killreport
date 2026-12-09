import { beforeEach, describe, expect, it, vi } from 'vitest';

const { prisma, findCharacterIds, getPilotStats } = vi.hoisted(() => ({
  prisma: { $queryRaw: vi.fn() },
  findCharacterIds: vi.fn(),
  getPilotStats: vi.fn(),
}));

vi.mock('@services/prisma', () => ({ default: prisma }));
vi.mock('./intel-names.service', () => ({ findCharacterIds }));
vi.mock('./intel-pilot-stats.service', () => ({ getPilotStats }));

import type { PilotStats } from './intel-pilot-stats.service';
import { analyzeLocal } from './intel-local.service';

const NOW = new Date('2026-12-08T12:00:00.000Z');

function stats(characterId: number, overrides: Partial<PilotStats> = {}) {
  return {
    characterId,
    corporationId: 1000,
    allianceId: null,
    lastActivity: null,
    kills30d: 0,
    losses30d: 0,
    iskEfficiency30d: null,
    iskDestroyed30d: 0,
    iskLost30d: 0,
    soloRatio30d: null,
    topShips: [],
    flags: [],
    flagCounts: [],
    ...overrides,
  } satisfies PilotStats;
}

/** Wires the two mocked services from `name → stats`. */
function pilots(entries: [string, PilotStats][]) {
  findCharacterIds.mockResolvedValueOnce(
    new Map(entries.map(([name, s]) => [name, s.characterId])),
  );
  getPilotStats.mockResolvedValueOnce(
    new Map(entries.map(([, s]) => [s.characterId, s])),
  );
}

beforeEach(() => {
  prisma.$queryRaw.mockReset();
  findCharacterIds.mockReset();
  getPilotStats.mockReset();
});

describe('analyzeLocal', () => {
  it('groups pilots by alliance then corporation', async () => {
    pilots([
      ['A One', stats(1, { allianceId: 99, corporationId: 10 })],
      ['A Two', stats(2, { allianceId: 99, corporationId: 11 })],
      ['C One', stats(3, { allianceId: null, corporationId: 20 })],
    ]);
    prisma.$queryRaw.mockResolvedValueOnce([
      { kind: 'alliance', id: 99, kills: 120n, losses: 15n },
      { kind: 'corporation', id: 20, kills: 7n, losses: 0n },
    ]);

    const result = await analyzeLocal(
      ['A One', 'A Two', 'C One'],
      new Map(),
      NOW,
    );

    expect(result.groups).toEqual([
      {
        allianceId: 99,
        corporationId: null,
        pilotCount: 2,
        kills30d: 120,
        losses30d: 15,
      },
      {
        allianceId: null,
        corporationId: 20,
        pilotCount: 1,
        kills30d: 7,
        losses30d: 0,
      },
    ]);
    expect(result.pilotCount).toBe(3);
  });

  it('orders pilots by flags then kills, unknown last', async () => {
    pilots([
      ['Busy', stats(1, { kills30d: 50 })],
      ['Cyno Alt', stats(2, { kills30d: 0, flags: ['CYNO'] })],
      ['Quiet', stats(3, { kills30d: 5 })],
    ]);
    prisma.$queryRaw.mockResolvedValueOnce([]);

    const result = await analyzeLocal(
      ['Zed Unknown', 'Quiet', 'Busy', 'Abe Unknown', 'Cyno Alt'],
      new Map(),
      NOW,
    );

    expect(result.pilots.map((p) => [p.name, p.status])).toEqual([
      ['Cyno Alt', 'FOUND'],
      ['Busy', 'FOUND'],
      ['Quiet', 'FOUND'],
      ['Zed Unknown', 'UNKNOWN'],
      ['Abe Unknown', 'UNKNOWN'],
    ]);
    expect(result.pilots[3]).toMatchObject({
      characterId: null,
      corporationId: null,
      kills30d: 0,
      flags: [],
      flagCounts: [],
    });
  });

  it('counts unknown pilots apart and keeps them out of groups', async () => {
    findCharacterIds.mockResolvedValueOnce(new Map());
    getPilotStats.mockResolvedValueOnce(new Map());

    const result = await analyzeLocal(['Nobody', 'No One'], new Map(), NOW);

    expect(result.groups).toEqual([]);
    expect(result.unknownCount).toBe(2);
    expect(result.pilotCount).toBe(2);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('adds the d-scan ships a pilot was matched to', async () => {
    pilots([['Crystal Matilda', stats(2113983724)]]);
    prisma.$queryRaw.mockResolvedValueOnce([]);

    const result = await analyzeLocal(
      ['Crystal Matilda'],
      new Map([['Crystal Matilda', [671]]]),
      NOW,
    );

    expect(result.pilots[0].dscanShipTypeIds).toEqual([671]);
  });

  it('gives a group with no killmails 0 kills and 0 losses', async () => {
    pilots([['A One', stats(1, { allianceId: 99 })]]);
    prisma.$queryRaw.mockResolvedValueOnce([]);

    const result = await analyzeLocal(['A One'], new Map(), NOW);

    expect(result.groups[0]).toMatchObject({ kills30d: 0, losses30d: 0 });
  });

  it('reads group kills and losses from the UTC day 30 days back', async () => {
    pilots([['A One', stats(1, { allianceId: 99 })]]);
    prisma.$queryRaw.mockResolvedValueOnce([]);

    await analyzeLocal(['A One'], new Map(), NOW);

    const [, ...values] = prisma.$queryRaw.mock.calls[0];
    expect(values).toContain('2026-11-08');
  });
});
