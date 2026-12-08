import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { prisma } = vi.hoisted(() => ({
  prisma: { $queryRaw: vi.fn() },
}));

vi.mock('@services/prisma', () => ({ default: prisma }));

import { parseIntel } from '../../utils/intel-parser';
import { matchShipPilots } from '../../utils/intel-pilot-match';
import { analyzeDscan } from './intel-dscan.service';

const utilsFixture = (name: string) =>
  readFileSync(join(__dirname, '../../utils/__fixtures__', name), 'utf8');

/** `type_id,group_id,group_name,category_id`, exported from the real database. */
const sampleTypeRows = readFileSync(
  join(__dirname, '__fixtures__', 'intel-dscan-types.csv'),
  'utf8',
)
  .trim()
  .split('\n')
  .map((line) => {
    const [typeId, groupId, groupName, categoryId] = line.trim().split(',');
    return {
      type_id: Number(typeId),
      group_id: Number(groupId),
      group_name: groupName,
      category_id: Number(categoryId),
    };
  });

function sample() {
  const { dscan } = parseIntel(utilsFixture('intel-dscan-spaces.txt'));
  const { local } = parseIntel(utilsFixture('intel-local.txt'));
  return { dscan, pilots: matchShipPilots(dscan, local) };
}

beforeEach(() => {
  prisma.$queryRaw.mockReset();
});

describe('analyzeDscan', () => {
  it('counts the sample', async () => {
    prisma.$queryRaw.mockResolvedValueOnce(sampleTypeRows);
    const { dscan, pilots } = sample();

    const result = await analyzeDscan(dscan, pilots);

    expect(result).toMatchObject({
      total: 53,
      onGrid: 44,
      offGrid: 9,
      shipCount: 53,
      capitalCount: 3,
      structureCount: 0,
      otherCount: 0,
      unknownTypeCount: 0,
      solarSystemId: null,
    });
    expect(result.capitals.map((c) => c.typeId)).toEqual([37604, 671, 73790]);
    expect(result.capitals[1].possiblePilot).toBe('Crystal Matilda');
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('groups ships by group', async () => {
    prisma.$queryRaw.mockResolvedValueOnce(sampleTypeRows);
    const { dscan, pilots } = sample();

    const { shipGroups } = await analyzeDscan(dscan, pilots);

    expect(shipGroups[0]).toMatchObject({
      groupName: 'Attack Battlecruiser',
      count: 11,
    });
    expect(shipGroups[0].types[0]).toMatchObject({ typeId: 95630, count: 10 });
    const stiletto = shipGroups
      .flatMap((g) => g.types)
      .find((t) => t.typeId === 11198);
    expect(stiletto?.possiblePilots).toEqual(['imminer1', 'Ahulamumu']);
  });

  it('leaves celestials out of every count and detects the system', async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([
        { type_id: 11, group_id: 7, group_name: 'Planet', category_id: 2 },
        { type_id: 626, group_id: 26, group_name: 'Cruiser', category_id: 6 },
      ])
      .mockResolvedValueOnce([{ name: 'Jita IV', solar_system_id: 30000142 }]);
    const { dscan } = parseIntel(
      '11\tJita IV\tPlanet (Temperate)\t1.2 AU\n626\tA\tVexor\t12 km',
    );

    const result = await analyzeDscan(dscan, [null, null]);

    expect(result.total).toBe(1);
    expect(result.shipCount).toBe(1);
    expect(result.solarSystemId).toBe(30000142);
  });

  it('counts a command carrier as a capital', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      {
        type_id: 1,
        group_id: 5120,
        group_name: 'Command Carrier',
        category_id: 6,
      },
    ]);
    const { dscan } = parseIntel('1\tA\tSalvation\t40 km');

    const result = await analyzeDscan(dscan, [null]);

    expect(result.capitalCount).toBe(1);
  });

  it('counts unknown types apart', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);
    const { dscan } = parseIntel('999999\tA\tMystery\t-');

    const result = await analyzeDscan(dscan, [null]);

    expect(result.unknownTypeCount).toBe(1);
    expect(result.total).toBe(0);
  });

  it('does not query for an empty scan', async () => {
    const result = await analyzeDscan([], []);

    expect(result.total).toBe(0);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});
