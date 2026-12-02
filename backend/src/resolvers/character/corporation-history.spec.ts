import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@services/prisma', () => ({ default: {}, prisma: {} }));
vi.mock('@services/redis', () => ({ default: {}, redis: {} }));

import { characterCorporationHistoryFields as typedFields } from './corporation-history';

const fields = typedFields as Record<string, (...args: any[]) => any>;

const load = vi.fn();
const ctx = { loaders: { corporationHistoryKillLossTotals: { load } } };

beforeEach(() => {
  load.mockReset();
});

describe('CharacterCorporationHistory.killLossTotals', () => {
  it("picks its own record from the character's map", async () => {
    load.mockResolvedValue(
      new Map([
        [7, { kills: 12, losses: 3 }],
        [8, { kills: 1, losses: 0 }],
      ]),
    );

    expect(
      await fields.killLossTotals(
        { recordId: 7, characterId: 42 },
        {},
        ctx,
        {},
      ),
    ).toEqual({ kills: 12, losses: 3 });
    expect(load).toHaveBeenCalledWith(42);
  });

  it('gives 0 / 0 to a record with no counts', async () => {
    load.mockResolvedValue(new Map());

    expect(
      await fields.killLossTotals(
        { recordId: 9, characterId: 42 },
        {},
        ctx,
        {},
      ),
    ).toEqual({ kills: 0, losses: 0 });
  });
});
