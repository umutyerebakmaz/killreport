import { beforeEach, describe, expect, it, vi } from 'vitest';

const prismaMock = vi.hoisted(() => ({ $queryRaw: vi.fn() }));

vi.mock('@services/prisma-worker', () => ({ default: prismaMock }));

import { calculateKillmailValues } from './calculate-killmail-values';

const CAPSULE = 670;
const RIFTER = 587;
const AMMO = 178;
const BPC = 999;

type Row = {
  type_id: number;
  price: number;
  settled: boolean;
  group_id: number | null;
  is_blueprint: boolean;
};

const row = (type_id: number, over: Partial<Row> = {}): Row => ({
  type_id,
  price: 0,
  settled: true,
  group_id: null,
  is_blueprint: false,
  ...over,
});

function seed(rows?: Row[]) {
  prismaMock.$queryRaw.mockResolvedValue(
    rows ?? [
      row(RIFTER, { price: 500000, group_id: 25 }),
      row(AMMO, { price: 10, group_id: 83 }),
      row(BPC, { price: 1000000, group_id: 700, is_blueprint: true }),
      row(CAPSULE, { price: 123456, group_id: 29 }),
    ],
  );
}

const TIME = '2026-09-19T14:03:22Z';

beforeEach(() => {
  vi.clearAllMocks();
  seed();
});

describe('calculateKillmailValues', () => {
  it('uses the ship price as destroyed value when there are no items', async () => {
    const result = await calculateKillmailValues({
      killmailTime: TIME,
      victim: { ship_type_id: RIFTER },
    });

    expect(result).toEqual({
      totalValue: 500000,
      destroyedValue: 500000,
      droppedValue: 0,
      settled: true,
    });
  });

  it('splits item value between destroyed and dropped', async () => {
    const result = await calculateKillmailValues({
      killmailTime: TIME,
      victim: { ship_type_id: RIFTER },
      items: [
        { item_type_id: AMMO, quantity_destroyed: 100, quantity_dropped: 50 },
      ],
    });

    expect(result.destroyedValue).toBe(500000 + 100 * 10);
    expect(result.droppedValue).toBe(50 * 10);
    expect(result.totalValue).toBe(500000 + 150 * 10);
  });

  it('values a capsule at the flat 10000 by group', async () => {
    const result = await calculateKillmailValues({
      killmailTime: TIME,
      victim: { ship_type_id: CAPSULE },
    });

    expect(result.totalValue).toBe(10000);
    expect(result.destroyedValue).toBe(10000);
  });

  it('values blueprint copies at 0.01 but originals at their price', async () => {
    const copy = await calculateKillmailValues({
      killmailTime: TIME,
      victim: { ship_type_id: RIFTER },
      items: [{ item_type_id: BPC, quantity_dropped: 1, singleton: 2 }],
    });
    const original = await calculateKillmailValues({
      killmailTime: TIME,
      victim: { ship_type_id: RIFTER },
      items: [{ item_type_id: BPC, quantity_dropped: 1, singleton: 1 }],
    });

    expect(copy.droppedValue).toBe(0.01);
    expect(original.droppedValue).toBe(1000000);
  });

  it('prices a type missing from the result at 0 and unsettled', async () => {
    seed([]);

    const result = await calculateKillmailValues({
      killmailTime: TIME,
      victim: { ship_type_id: 424242 },
      items: [{ item_type_id: 434343, quantity_destroyed: 5 }],
    });

    expect(result).toEqual({
      totalValue: 0,
      destroyedValue: 0,
      droppedValue: 0,
      settled: false,
    });
  });

  it('still prices a type that types does not have (no group)', async () => {
    seed([row(RIFTER, { price: 700 })]);

    const result = await calculateKillmailValues({
      killmailTime: TIME,
      victim: { ship_type_id: RIFTER },
    });

    expect(result.totalValue).toBe(700);
  });

  it('is settled only when the ship and every item are', async () => {
    const items = [{ item_type_id: AMMO, quantity_destroyed: 1 }];

    seed([
      row(RIFTER, { price: 500000 }),
      row(AMMO, { price: 10, settled: false }),
    ]);
    const unsettledItem = await calculateKillmailValues({
      killmailTime: TIME,
      victim: { ship_type_id: RIFTER },
      items,
    });
    expect(unsettledItem.settled).toBe(false);

    seed([
      row(RIFTER, { price: 500000, settled: false }),
      row(AMMO, { price: 10 }),
    ]);
    const unsettledShip = await calculateKillmailValues({
      killmailTime: TIME,
      victim: { ship_type_id: RIFTER },
      items,
    });
    expect(unsettledShip.settled).toBe(false);
  });

  it('rounds to two decimals', async () => {
    seed([row(RIFTER, { price: 0.004 }), row(AMMO, { price: 0.333 })]);

    const result = await calculateKillmailValues({
      killmailTime: TIME,
      victim: { ship_type_id: RIFTER },
      items: [{ item_type_id: AMMO, quantity_destroyed: 3 }],
    });

    expect(result.totalValue).toBe(1);
  });

  it('queries kill_date_prices once, with unique ids and the UTC day', async () => {
    await calculateKillmailValues({
      killmailTime: '2025-03-10T23:59:59Z',
      victim: { ship_type_id: RIFTER },
      items: [
        { item_type_id: AMMO, quantity_destroyed: 1 },
        { item_type_id: AMMO, quantity_dropped: 1 },
      ],
    });

    expect(prismaMock.$queryRaw).toHaveBeenCalledTimes(1);
    const [query] = prismaMock.$queryRaw.mock.calls[0];
    expect(query.sql).toContain('kill_date_prices');
    expect(query.values).toEqual([[RIFTER, AMMO], '2025-03-10']);
  });

  it('takes a Date as killmailTime', async () => {
    await calculateKillmailValues({
      killmailTime: new Date('2025-03-10T23:59:59Z'),
      victim: { ship_type_id: RIFTER },
    });

    expect(prismaMock.$queryRaw.mock.calls[0][0].values[1]).toBe('2025-03-10');
  });
});
