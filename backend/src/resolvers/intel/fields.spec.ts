import { describe, expect, it, vi } from 'vitest';

import { intelPilotFields } from './fields';

/** A request context whose type loader knows only the given IDs. */
function contextKnowing(...typeIds: number[]) {
  return {
    loaders: {
      type: {
        load: vi.fn(async (id: number) =>
          typeIds.includes(id) ? { id, name: `Type ${id}` } : null,
        ),
      },
    },
  };
}

const resolve = (
  field: 'topShips' | 'dscanShips',
  parent: object,
  ctx: object,
) => (intelPilotFields[field] as any)(parent, {}, ctx, {});

describe('intelPilotFields', () => {
  // Type is non-null in IntelShipUse: one unknown hull must not null the whole Local half.
  it('leaves out top ships whose type Killreport does not know', async () => {
    const topShips = [
      { typeId: 22456, count: 14 },
      { typeId: 999999, count: 3 },
    ];

    const result = await resolve(
      'topShips',
      { topShips },
      contextKnowing(22456),
    );

    expect(result).toEqual([{ typeId: 22456, count: 14 }]);
  });

  it('leaves out d-scan ships whose type Killreport does not know', async () => {
    const result = await resolve(
      'dscanShips',
      { dscanShipTypeIds: [671, 999999] },
      contextKnowing(671),
    );

    expect(result).toEqual([{ id: 671, name: 'Type 671' }]);
  });

  // A report shared before flag counts existed is stored without them.
  it('gives no flag counts for a report stored without them', () => {
    const counts = (intelPilotFields.flagCounts as any)({}, {}, {}, {});
    expect(counts).toEqual([]);
  });
});
