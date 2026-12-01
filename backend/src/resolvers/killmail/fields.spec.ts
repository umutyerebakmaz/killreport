import { describe, expect, it, vi } from 'vitest';

vi.mock('@services/prisma', () => ({ default: {}, prisma: {} }));
vi.mock('@services/redis', () => ({ default: {}, redis: {} }));
// fields.ts → universe-map/queries → universe.service → esi-client → config.ts,
// which exits the process when .env is missing, as it is in CI.
vi.mock('@services/esi-client', () => ({ esiClient: {} }));

import {
  fittingModuleFields as typedFittingModuleFields,
  killmailFields as typedKillmailFields,
  killmailItemFields as typedKillmailItemFields,
  victimFields as typedVictimFields,
} from './fields';

type Resolvers = Record<string, (...args: any[]) => any>;
const killmailFields = typedKillmailFields as Resolvers;
const killmailItemFields = typedKillmailItemFields as Resolvers;
const fittingModuleFields = typedFittingModuleFields as Resolvers;
const victimFields = typedVictimFields as Resolvers;

const KILLMAIL_ID = 130000001;
const RIFTER = 587;
const CAPSULE = 670;
const BLUEPRINT = 1000;
const GUN = 3001;

/** Kill-date price info for KILLMAIL_ID, as the killmailPrices loader gives it. */
const prices = new Map([
  [RIFTER, { price: 500_000, groupId: 25, isBlueprint: false }],
  [CAPSULE, { price: 3_000, groupId: 29, isBlueprint: false }],
  [BLUEPRINT, { price: 90_000_000, groupId: 105, isBlueprint: true }],
  [GUN, { price: 20_000, groupId: 55, isBlueprint: false }],
]);

const ctx = (extra: Record<string, unknown> = {}) => ({
  loaders: {
    killmailPrices: {
      load: vi.fn(async (id: number) =>
        id === KILLMAIL_ID ? prices : new Map(),
      ),
    },
    ...extra,
  },
});

const call = (resolver: (...args: any[]) => any, parent: unknown, c = ctx()) =>
  resolver(parent, {}, c as any, {} as any);

describe('KillmailItem.unitPrice', () => {
  it('is 0.01 for a blueprint copy', async () => {
    expect(
      await call(killmailItemFields.unitPrice, {
        killmail_id: KILLMAIL_ID,
        item_type_id: BLUEPRINT,
        singleton: 2,
      }),
    ).toBe(0.01);
  });

  it('is the kill-date price for a blueprint original', async () => {
    expect(
      await call(killmailItemFields.unitPrice, {
        killmail_id: KILLMAIL_ID,
        item_type_id: BLUEPRINT,
        singleton: 1,
      }),
    ).toBe(90_000_000);
  });

  it('is 0 for a type the price lookup did not return', async () => {
    expect(
      await call(killmailItemFields.unitPrice, {
        killmail_id: KILLMAIL_ID,
        item_type_id: 999999,
        singleton: 0,
      }),
    ).toBe(0);
  });
});

describe('FittingModule.unitPrice', () => {
  it('prices the module on its killmail', async () => {
    expect(
      await call(fittingModuleFields.unitPrice, {
        killmailId: KILLMAIL_ID,
        itemTypeId: GUN,
        singleton: 0,
      }),
    ).toBe(20_000);
  });

  it('is 0.01 for a blueprint copy', async () => {
    expect(
      await call(fittingModuleFields.unitPrice, {
        killmailId: KILLMAIL_ID,
        itemTypeId: BLUEPRINT,
        singleton: 2,
      }),
    ).toBe(0.01);
  });
});

describe('Victim.shipUnitPrice', () => {
  it('is 10000 for a capsule hull', async () => {
    expect(
      await call(victimFields.shipUnitPrice, {
        killmail_id: KILLMAIL_ID,
        ship_type_id: CAPSULE,
      }),
    ).toBe(10000);
  });

  it('is the kill-date price for any other hull', async () => {
    expect(
      await call(victimFields.shipUnitPrice, {
        killmail_id: KILLMAIL_ID,
        ship_type_id: RIFTER,
      }),
    ).toBe(500_000);
  });
});

describe('Killmail value fallbacks', () => {
  const items = [
    {
      killmail_id: KILLMAIL_ID,
      item_type_id: GUN,
      singleton: 0,
      quantity_destroyed: 2,
      quantity_dropped: 1,
    },
    {
      killmail_id: KILLMAIL_ID,
      item_type_id: BLUEPRINT,
      singleton: 2,
      quantity_destroyed: 0,
      quantity_dropped: 1,
    },
  ];
  const valueCtx = () =>
    ctx({
      victim: {
        load: vi.fn(async () => ({
          killmail_id: KILLMAIL_ID,
          ship_type_id: RIFTER,
        })),
      },
      items: { load: vi.fn(async () => items) },
    });
  const uncached = { id: KILLMAIL_ID, totalValue: null };

  it('totals hull and items at kill-date prices', async () => {
    expect(await call(killmailFields.totalValue, uncached, valueCtx())).toBe(
      500_000 + 20_000 * 3 + 0.01,
    );
  });

  it('counts the hull as destroyed', async () => {
    expect(
      await call(
        killmailFields.destroyedValue,
        { id: KILLMAIL_ID, destroyedValue: null },
        valueCtx(),
      ),
    ).toBe(500_000 + 20_000 * 2);
  });

  it('leaves the hull out of the dropped value', async () => {
    expect(
      await call(
        killmailFields.droppedValue,
        { id: KILLMAIL_ID, droppedValue: null },
        valueCtx(),
      ),
    ).toBe(20_000 + 0.01);
  });

  it('returns a stored value without loading prices', async () => {
    const c = valueCtx();
    expect(
      await call(
        killmailFields.totalValue,
        { id: KILLMAIL_ID, totalValue: 42 },
        c,
      ),
    ).toBe(42);
    expect(c.loaders.killmailPrices.load).not.toHaveBeenCalled();
  });
});

describe('Killmail.fitting', () => {
  it('gives every module and its charge the killmail id', async () => {
    const c = ctx({
      items: {
        load: vi.fn(async () => [
          {
            killmail_id: KILLMAIL_ID,
            item_type_id: GUN,
            flag: 27, // HiSlot0
            singleton: 1,
            quantity_destroyed: 1,
            quantity_dropped: 0,
          },
          {
            killmail_id: KILLMAIL_ID,
            item_type_id: 222,
            flag: 27,
            singleton: 0,
            quantity_destroyed: 0,
            quantity_dropped: 100,
          },
          {
            killmail_id: KILLMAIL_ID,
            item_type_id: 34,
            flag: 5, // Cargo
            singleton: 0,
            quantity_destroyed: 10,
            quantity_dropped: 0,
          },
        ]),
      },
      victim: { load: vi.fn(async () => null) },
      type: { load: vi.fn(async () => null) },
    });

    const fitting = await call(killmailFields.fitting, { id: KILLMAIL_ID }, c);

    const gun = fitting.highSlots.slots[0].module;
    expect(gun.killmailId).toBe(KILLMAIL_ID);
    expect(gun.charge.killmailId).toBe(KILLMAIL_ID);
    expect(fitting.cargo[0].killmailId).toBe(KILLMAIL_ID);
  });
});

describe('container contents', () => {
  const CONTAINER = 3293;
  const rows = [
    {
      id: 1n,
      parent_item_id: null,
      killmail_id: KILLMAIL_ID,
      item_type_id: GUN,
      flag: 27,
      singleton: 1,
      quantity_destroyed: 1,
      quantity_dropped: 0,
    },
    {
      id: 2n,
      parent_item_id: null,
      killmail_id: KILLMAIL_ID,
      item_type_id: CONTAINER,
      flag: 5,
      singleton: 0,
      quantity_destroyed: 1,
      quantity_dropped: 0,
    },
    {
      id: 3n,
      parent_item_id: 2n,
      killmail_id: KILLMAIL_ID,
      item_type_id: GUN,
      flag: 27,
      singleton: 0,
      quantity_destroyed: 2,
      quantity_dropped: 0,
    },
  ];
  const contentsCtx = () =>
    ctx({
      items: { load: vi.fn(async () => rows) },
      victim: {
        load: vi.fn(async () => ({
          killmail_id: KILLMAIL_ID,
          ship_type_id: RIFTER,
        })),
      },
      type: { load: vi.fn(async () => ({ group_id: 55 })) },
    });

  it('items returns top-level rows with contents', async () => {
    const items = await call(
      killmailFields.items,
      { id: KILLMAIL_ID },
      contentsCtx(),
    );

    expect(items.map((i: any) => i.item_type_id)).toEqual([GUN, CONTAINER]);
    expect(
      await call(killmailItemFields.contents, items[1], contentsCtx()),
    ).toEqual([expect.objectContaining({ id: 3n, item_type_id: GUN })]);
  });

  it('values include contents', async () => {
    // Hull 500,000 + gun 20,000 + two guns in the container (the container
    // itself has no price here).
    expect(
      await call(
        killmailFields.totalValue,
        { id: KILLMAIL_ID, totalValue: null },
        contentsCtx(),
      ),
    ).toBe(500_000 + 20_000 + 2 * 20_000);
  });

  it('a content is never a top-level module’s charge', async () => {
    // A hangar ship's ammo (group 83) in flag 27, like the victim's gun.
    const AMMO = 222;
    const withAmmo = [rows[0], { ...rows[2], item_type_id: AMMO }];
    const c = ctx({
      items: { load: vi.fn(async () => withAmmo) },
      type: {
        load: vi.fn(async (id: number) => ({
          group_id: id === AMMO ? 83 : 55,
        })),
      },
    });
    expect(await call(killmailItemFields.charge, rows[0], c)).toBeNull();
  });
});

describe('capsule implants', () => {
  it('carry an empty contents list, as FittingModule.contents is non-null', async () => {
    const IMPLANT = 9899;
    const c = ctx({
      items: {
        load: vi.fn(async () => [
          {
            id: 1n,
            parent_item_id: null,
            killmail_id: KILLMAIL_ID,
            item_type_id: IMPLANT,
            flag: 89,
            singleton: 0,
            quantity_destroyed: 1,
            quantity_dropped: 0,
          },
        ]),
      },
      victim: {
        load: vi.fn(async () => ({
          killmail_id: KILLMAIL_ID,
          ship_type_id: CAPSULE,
        })),
      },
      type: { load: vi.fn(async () => ({ group_id: 29 })) },
      itemGroup: { load: vi.fn(async () => ({ category_id: 6 })) },
      category: { load: vi.fn(async () => ({ name: 'Ship' })) },
      typeDogmaAttributes: {
        load: vi.fn(async (id: number) =>
          id === IMPLANT ? [{ attribute_id: 331, value: 1 }] : [],
        ),
      },
    });
    vi.spyOn(console, 'log').mockImplementation(() => {});

    const fitting = await call(killmailFields.fitting, { id: KILLMAIL_ID }, c);

    expect(fitting.implants.slots[0].module).toEqual(
      expect.objectContaining({ itemTypeId: IMPLANT, contents: [] }),
    );
  });
});
