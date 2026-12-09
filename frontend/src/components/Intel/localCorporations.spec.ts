import { describe, expect, it } from 'vitest';

import { corporationsByAlliance } from './localCorporations';

const pilot = (
  corporation: { id: number; name: string } | null,
  alliance: { id: number } | null,
) => ({ corporation, alliance });

describe('corporationsByAlliance', () => {
  it('counts each alliance member corporation, largest first', () => {
    const result = corporationsByAlliance([
      pilot({ id: 1, name: 'Small' }, { id: 10 }),
      pilot({ id: 2, name: 'Big' }, { id: 10 }),
      pilot({ id: 2, name: 'Big' }, { id: 10 }),
      pilot({ id: 3, name: 'Elsewhere' }, { id: 20 }),
    ]);

    expect(result.get(10)).toEqual([
      { id: 2, name: 'Big', count: 2 },
      { id: 1, name: 'Small', count: 1 },
    ]);
    expect(result.get(20)).toEqual([{ id: 3, name: 'Elsewhere', count: 1 }]);
  });

  it('leaves out pilots without an alliance or a corporation', () => {
    const result = corporationsByAlliance([
      pilot({ id: 1, name: 'Independent' }, null),
      pilot(null, { id: 10 }),
    ]);

    expect(result.size).toBe(0);
  });
});
