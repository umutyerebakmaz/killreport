import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@services/prisma', () => ({ default: {}, prisma: {} }));
vi.mock('@services/redis', () => ({ default: {}, redis: {} }));

import { characterCorporationHistoryFields as typedFields } from './corporation-history';

const fields = typedFields as Record<string, (...args: any[]) => any>;

const load = vi.fn();
const ctx = { loaders: { corporationHistoryStintStats: { load } } };

beforeEach(() => {
  load.mockReset();
});

describe('CharacterCorporationHistory.killLossTotals', () => {
  it("picks its own record from the character's map", async () => {
    load.mockResolvedValue(
      new Map([
        [7, { kills: 12, losses: 3, iskDestroyed: 12.4e9, iskLost: 1.8e9 }],
        [8, { kills: 1, losses: 0, iskDestroyed: 5e6, iskLost: 0 }],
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

describe('CharacterCorporationHistory.iskTotals', () => {
  it('picks the ISK of its own record', async () => {
    load.mockResolvedValue(
      new Map([
        [7, { kills: 12, losses: 3, iskDestroyed: 12.4e9, iskLost: 1.8e9 }],
      ]),
    );

    expect(
      await fields.iskTotals({ recordId: 7, characterId: 42 }, {}, ctx, {}),
    ).toEqual({ iskDestroyed: 12.4e9, iskLost: 1.8e9 });
    expect(load).toHaveBeenCalledWith(42);
  });

  it('gives 0 / 0 ISK to a record with no killmails', async () => {
    load.mockResolvedValue(new Map());

    expect(
      await fields.iskTotals({ recordId: 9, characterId: 42 }, {}, ctx, {}),
    ).toEqual({ iskDestroyed: 0, iskLost: 0 });
  });
});

describe('CharacterCorporationHistory.soloKills', () => {
  it('picks the solo kills of its own record', async () => {
    load.mockResolvedValue(
      new Map([
        [
          7,
          {
            kills: 12,
            soloKills: 4,
            losses: 3,
            iskDestroyed: 12.4e9,
            iskLost: 1.8e9,
          },
        ],
      ]),
    );

    expect(
      await fields.soloKills({ recordId: 7, characterId: 42 }, {}, ctx, {}),
    ).toBe(4);
  });

  it('gives 0 to a record with no killmails', async () => {
    load.mockResolvedValue(new Map());

    expect(
      await fields.soloKills({ recordId: 9, characterId: 42 }, {}, ctx, {}),
    ).toBe(0);
  });
});
