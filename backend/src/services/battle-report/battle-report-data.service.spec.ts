import { beforeEach, describe, expect, it, vi } from 'vitest';

const { prisma, redis } = vi.hoisted(() => ({
  prisma: { $queryRaw: vi.fn() },
  redis: { get: vi.fn(), setex: vi.fn() },
}));

vi.mock('@services/prisma', () => ({ default: prisma }));
vi.mock('@services/redis', () => ({ default: redis }));

import { countBattleKills, getBattleRaw } from './battle-report-data.service';
import { rangesHash, type BattleRange } from './ranges';

const NOW = new Date('2026-12-08T12:00:00.000Z');
const RANGES: BattleRange[] = [
  {
    systemId: 30002187,
    start: new Date('2026-12-08T09:00:00.000Z'),
    end: new Date('2026-12-08T11:00:00.000Z'),
  },
];

const ALLIANCE = 99000001;
const CORP = 98000001;
const NPC_CORP = 1000167;

/** One kill-set row as the kills query returns it. */
function kill(id: number, overrides: Record<string, unknown> = {}) {
  return {
    killmail_id: id,
    time: '2026-12-08T10:00:00.000Z',
    value: 1_000_000,
    victim_character_id: 2000 + id,
    victim_corporation_id: CORP,
    victim_alliance_id: null,
    victim_ship_type_id: 587,
    solar_system_id: 30002187,
    victim_damage_taken: 5000,
    ...overrides,
  };
}

/** One attacker row as the attackers query returns it. */
function attacker(killmailId: number, overrides: Record<string, unknown> = {}) {
  return {
    killmail_id: killmailId,
    character_id: 90000001,
    corporation_id: 98000002,
    alliance_id: ALLIANCE,
    ship_type_id: 17738,
    damage_done: 100,
    ...overrides,
  };
}

function answer(kills: unknown[], attackers: unknown[]) {
  prisma.$queryRaw
    .mockResolvedValueOnce(kills)
    .mockResolvedValueOnce(attackers);
}

beforeEach(() => {
  prisma.$queryRaw.mockReset();
  redis.get.mockReset().mockResolvedValue(null);
  redis.setex.mockReset().mockResolvedValue('OK');
});

describe('getBattleRaw', () => {
  it('unit key: alliance, then player corp, then NPC-corp pilot', async () => {
    answer(
      [
        kill(1, { victim_alliance_id: ALLIANCE, victim_corporation_id: CORP }),
        kill(2, { victim_corporation_id: CORP }),
        kill(3, {
          victim_character_id: 95000003,
          victim_corporation_id: NPC_CORP,
        }),
      ],
      [],
    );

    const raw = await getBattleRaw(RANGES, NOW);

    expect(raw.losses.map((l) => l.unitKey)).toEqual([
      `alliance:${ALLIANCE}`,
      `corporation:${CORP}`,
      'character:95000003',
    ]);
    expect(raw.units.find((u) => u.key === `alliance:${ALLIANCE}`)).toEqual(
      expect.objectContaining({
        allianceId: ALLIANCE,
        corporationId: null,
        characterId: null,
      }),
    );
    expect(raw.units.find((u) => u.key === 'character:95000003')).toEqual(
      expect.objectContaining({
        allianceId: null,
        corporationId: null,
        characterId: 95000003,
      }),
    );
  });

  it('lists the attacker units of each loss, sorted, without rats', async () => {
    answer(
      [kill(1), kill(2)],
      [
        attacker(1, { alliance_id: 99000009 }),
        attacker(1, { character_id: 90000002 }),
        attacker(1, { character_id: null, corporation_id: NPC_CORP }),
        attacker(2, {
          character_id: 90000003,
          corporation_id: CORP,
          alliance_id: null,
        }),
      ],
    );

    const raw = await getBattleRaw(RANGES, NOW);

    expect(raw.losses.map((l) => l.attackerUnitKeys)).toEqual([
      [`alliance:${ALLIANCE}`, 'alliance:99000009'],
      [`corporation:${CORP}`],
    ]);
  });

  it('places each loss in its system, with the damage the ship took', async () => {
    answer(
      [
        kill(1, { solar_system_id: 30002187, victim_damage_taken: 62_800 }),
        kill(2, { solar_system_id: 30002188, victim_damage_taken: 5_830 }),
      ],
      [],
    );

    const raw = await getBattleRaw(RANGES, NOW);

    expect(
      raw.losses.map(({ systemId, damageTaken }) => ({
        systemId,
        damageTaken,
      })),
    ).toEqual([
      { systemId: 30002187, damageTaken: 62_800 },
      { systemId: 30002188, damageTaken: 5_830 },
    ]);
  });

  it('structure loss counts for the corp but adds no pilot', async () => {
    answer(
      [
        kill(1, {
          victim_character_id: null,
          victim_ship_type_id: 35832,
          value: 3e9,
        }),
      ],
      [attacker(1)],
    );

    const raw = await getBattleRaw(RANGES, NOW);

    expect(raw.killCount).toBe(1);
    expect(raw.units.find((u) => u.key === `corporation:${CORP}`)).toEqual({
      key: `corporation:${CORP}`,
      allianceId: null,
      corporationId: CORP,
      characterId: null,
      pilots: 0,
      iskLost: 3e9,
      shipsLost: 1,
      damageDealt: 0,
      involvedKills: 1,
    });
    expect(raw.losses).toEqual([
      expect.objectContaining({
        killmailId: 1,
        unitKey: `corporation:${CORP}`,
        characterId: null,
        shipTypeId: 35832,
        value: 3e9,
      }),
    ]);
    expect(raw.pilots.map((p) => p.characterId)).toEqual([90000001]);
    expect(raw.ships).toContainEqual({
      unitKey: `corporation:${CORP}`,
      shipTypeId: 35832,
      pilots: 0,
      lost: 1,
      iskLost: 3e9,
    });
  });

  it('drops a kill whose victim is a rat', async () => {
    answer(
      [
        kill(1),
        kill(2, { victim_character_id: null, victim_corporation_id: NPC_CORP }),
      ],
      [attacker(1), attacker(2)],
    );

    const raw = await getBattleRaw(RANGES, NOW);

    expect(raw.killCount).toBe(1);
    expect(raw.losses.map((l) => l.killmailId)).toEqual([1]);
    expect(
      raw.units.find((u) => u.key === `alliance:${ALLIANCE}`)?.involvedKills,
    ).toBe(1);
  });

  it('npc attackers are ignored, structure attackers add damage only', async () => {
    answer(
      [kill(1)],
      [
        attacker(1, { damage_done: 100 }),
        // A rat, and an attacker with neither character nor corporation.
        attacker(1, {
          character_id: null,
          corporation_id: NPC_CORP,
          alliance_id: null,
          damage_done: 5000,
        }),
        attacker(1, {
          character_id: null,
          corporation_id: null,
          alliance_id: null,
          damage_done: 7000,
        }),
        // A player structure in an alliance corp.
        attacker(1, {
          character_id: null,
          corporation_id: 98000002,
          ship_type_id: 35832,
          damage_done: 900,
        }),
      ],
    );

    const raw = await getBattleRaw(RANGES, NOW);

    expect(raw.units.map((u) => u.key).sort()).toEqual([
      `alliance:${ALLIANCE}`,
      `corporation:${CORP}`,
    ]);
    const shooters = raw.units.find((u) => u.key === `alliance:${ALLIANCE}`);
    expect(shooters).toEqual(
      expect.objectContaining({ damageDealt: 1000, pilots: 1 }),
    );
    expect(raw.pilots.map((p) => p.characterId).sort()).toEqual([
      2001, 90000001,
    ]);
    expect(raw.ships.some((s) => s.shipTypeId === 35832)).toBe(false);
  });

  it('pilot flying two ships has two ship entries', async () => {
    answer(
      [
        kill(1),
        kill(2),
        kill(3, {
          victim_character_id: 90000001,
          victim_corporation_id: 98000002,
          victim_alliance_id: ALLIANCE,
          victim_ship_type_id: 17738,
          value: 2e8,
          victim_damage_taken: 62800,
        }),
      ],
      [
        attacker(1, { ship_type_id: 17738, damage_done: 100 }),
        attacker(2, { ship_type_id: 17738, damage_done: 50 }),
        attacker(2, { ship_type_id: 11987, damage_done: 30 }),
      ],
    );

    const raw = await getBattleRaw(RANGES, NOW);

    const pilot = raw.pilots.find((p) => p.characterId === 90000001);
    expect(pilot).toEqual({
      characterId: 90000001,
      unitKey: `alliance:${ALLIANCE}`,
      corporationId: 98000002,
      allianceId: ALLIANCE,
      ships: [
        {
          shipTypeId: 11987,
          damageDealt: 30,
          kills: 1,
          lossValue: null,
          lossKillmailId: null,
          damageTaken: null,
        },
        {
          shipTypeId: 17738,
          damageDealt: 150,
          kills: 2,
          lossValue: 2e8,
          lossKillmailId: 3,
          damageTaken: 62800,
        },
      ],
    });
    expect(raw.ships).toContainEqual({
      unitKey: `alliance:${ALLIANCE}`,
      shipTypeId: 17738,
      pilots: 1,
      lost: 1,
      iskLost: 2e8,
    });
  });

  it('edges skip same-unit pairs', async () => {
    answer(
      [
        kill(1),
        kill(2),
        kill(3, {
          victim_alliance_id: ALLIANCE,
          victim_character_id: 90000009,
        }),
      ],
      [
        attacker(1),
        attacker(1, { character_id: 90000002 }),
        attacker(2),
        // Awox: a corp mate on the corp's own loss.
        attacker(2, {
          character_id: 90000003,
          corporation_id: CORP,
          alliance_id: null,
        }),
        attacker(3),
      ],
    );

    const raw = await getBattleRaw(RANGES, NOW);

    expect(raw.edges).toEqual([
      { a: `alliance:${ALLIANCE}`, b: `corporation:${CORP}`, weight: 2 },
    ]);
  });

  it('bigint columns become numbers', async () => {
    answer(
      [
        kill(1, {
          killmail_id: 1n,
          victim_character_id: 2001n,
          victim_corporation_id: BigInt(CORP),
          victim_ship_type_id: 587n,
        }),
      ],
      [
        attacker(1, {
          killmail_id: 1n,
          character_id: 90000001n,
          corporation_id: 98000002n,
          alliance_id: BigInt(ALLIANCE),
          ship_type_id: 17738n,
          damage_done: 100n,
        }),
      ],
    );

    const raw = await getBattleRaw(RANGES, NOW);

    expect(() => JSON.stringify(raw)).not.toThrow();
    expect(raw.losses[0].killmailId).toBe(1);
    expect(redis.setex).toHaveBeenCalledOnce();
  });

  it('reports the kill window and systems', async () => {
    answer(
      [
        kill(1, { time: '2026-12-08T09:05:00.000Z' }),
        kill(2, { time: '2026-12-08T10:55:00.000Z' }),
      ],
      [],
    );

    const raw = await getBattleRaw(RANGES, NOW);

    expect(raw).toEqual(
      expect.objectContaining({
        killCount: 2,
        firstKillAt: '2026-12-08T09:05:00.000Z',
        lastKillAt: '2026-12-08T10:55:00.000Z',
        systemIds: [30002187],
      }),
    );
  });

  it('totals each range: kills, pilots, ISK and its kill window', async () => {
    const OTHER = 30002188;
    const ranges: BattleRange[] = [
      RANGES[0],
      {
        systemId: OTHER,
        start: new Date('2026-12-08T09:00:00.000Z'),
        end: new Date('2026-12-08T10:00:00.000Z'),
      },
      {
        systemId: OTHER,
        start: new Date('2026-12-08T11:00:00.000Z'),
        end: new Date('2026-12-08T12:00:00.000Z'),
      },
    ];
    answer(
      [
        kill(1, { time: '2026-12-08T09:10:00.000Z', value: 100 }),
        kill(2, { time: '2026-12-08T09:40:00.000Z', value: 200 }),
        kill(3, {
          time: '2026-12-08T09:30:00.000Z',
          value: 50,
          solar_system_id: OTHER,
        }),
      ],
      [
        // Same pilot on both kills of the first range: counted once.
        attacker(1, { character_id: 90000001 }),
        attacker(2, { character_id: 90000001 }),
        attacker(2, { character_id: 90000002 }),
        // A structure is no pilot; an NPC is ignored.
        attacker(1, { character_id: null }),
        attacker(3, { character_id: null, corporation_id: NPC_CORP }),
        attacker(3, { character_id: 90000003 }),
      ],
    );

    const raw = await getBattleRaw(ranges, NOW);

    expect(raw.ranges).toEqual([
      {
        killCount: 2,
        // victims 2001, 2002 and attackers 90000001, 90000002
        pilotCount: 4,
        iskLost: 300,
        firstKillAt: '2026-12-08T09:10:00.000Z',
        lastKillAt: '2026-12-08T09:40:00.000Z',
      },
      {
        killCount: 1,
        pilotCount: 2,
        iskLost: 50,
        firstKillAt: '2026-12-08T09:30:00.000Z',
        lastKillAt: '2026-12-08T09:30:00.000Z',
      },
      {
        killCount: 0,
        pilotCount: 0,
        iskLost: 0,
        firstKillAt: null,
        lastKillAt: null,
      },
    ]);
  });

  it('credits a kill to every range it falls in, for the unmerged preview rows', async () => {
    // Two preview rows as typed: the same system, overlapping. Saved reports
    // merge these; the Analyze step must count each row on its own.
    const ranges: BattleRange[] = [
      {
        systemId: 30002187,
        start: new Date('2026-12-08T09:00:00.000Z'),
        end: new Date('2026-12-08T10:00:00.000Z'),
      },
      {
        systemId: 30002187,
        start: new Date('2026-12-08T09:30:00.000Z'),
        end: new Date('2026-12-08T10:30:00.000Z'),
      },
    ];
    answer(
      [
        kill(1, { time: '2026-12-08T09:10:00.000Z', value: 100 }),
        kill(2, { time: '2026-12-08T09:40:00.000Z', value: 200 }),
      ],
      [attacker(2, { character_id: 90000001 })],
    );

    const raw = await getBattleRaw(ranges, NOW);

    expect(raw.killCount).toBe(2);
    expect(
      raw.ranges.map((r) => [r.killCount, r.iskLost, r.pilotCount]),
    ).toEqual([
      [2, 300, 3],
      [1, 200, 2],
    ]);
  });

  it('serves from cache', async () => {
    const cached = { killCount: 7 };
    redis.get.mockResolvedValueOnce(JSON.stringify(cached));

    const raw = await getBattleRaw(RANGES, NOW);

    expect(raw).toEqual(cached);
    expect(redis.get).toHaveBeenCalledWith(
      `battle-report:raw:v4:${rangesHash(RANGES)}`,
    );
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('ttl 300 when last range ended within 24h, else 3600', async () => {
    answer([], []);
    await getBattleRaw(RANGES, NOW);
    expect(redis.setex).toHaveBeenLastCalledWith(
      `battle-report:raw:v4:${rangesHash(RANGES)}`,
      300,
      expect.any(String),
    );

    answer([], []);
    await getBattleRaw(RANGES, new Date('2026-12-09T11:00:00.001Z'));
    expect(redis.setex).toHaveBeenLastCalledWith(
      expect.any(String),
      3600,
      expect.any(String),
    );
  });

  it('binds range bounds as UTC text', async () => {
    answer([], []);

    await getBattleRaw(RANGES, NOW);

    const [, ...values] = prisma.$queryRaw.mock.calls[0];
    expect(JSON.stringify(values)).toContain('2026-12-08 09:00:00.000');
    expect(JSON.stringify(values)).toContain('2026-12-08 11:00:00.000');
  });
});

describe('countBattleKills', () => {
  it('returns the count as a number', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ count: 42n }]);

    await expect(countBattleKills(RANGES)).resolves.toBe(42);
  });
});
