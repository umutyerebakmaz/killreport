import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Kill-date unit prices for the killmail page: every type a killmail names,
 * priced on that killmail's own UTC day by `kill_date_prices`, for many
 * killmails in one query.
 */

const { prisma } = vi.hoisted(() => ({
  prisma: { $queryRaw: vi.fn() },
}));

vi.mock('@services/prisma', () => ({ default: prisma }));

import { getKillmailPriceInfo } from './unit-prices.service';

describe('getKillmailPriceInfo', () => {
  beforeEach(() => {
    prisma.$queryRaw.mockReset();
  });

  it('prices the same type differently on two kill days, in one query', async () => {
    prisma.$queryRaw.mockResolvedValue([
      {
        killmail_id: 1,
        type_id: 587,
        price: 400_000,
        group_id: 25,
        is_blueprint: false,
      },
      {
        killmail_id: 2,
        type_id: 587,
        price: 550_000,
        group_id: 25,
        is_blueprint: false,
      },
      {
        killmail_id: 2,
        type_id: 1000,
        price: 9,
        group_id: null,
        is_blueprint: true,
      },
    ]);

    const result = await getKillmailPriceInfo([1, 2]);

    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(result.get(1)?.get(587)).toEqual({
      price: 400_000,
      groupId: 25,
      isBlueprint: false,
    });
    expect(result.get(2)?.get(587)).toEqual({
      price: 550_000,
      groupId: 25,
      isBlueprint: false,
    });
    expect(result.get(2)?.get(1000)).toEqual({
      price: 9,
      groupId: null,
      isBlueprint: true,
    });
  });

  it('turns a numeric price that arrives as a string into a number', async () => {
    prisma.$queryRaw.mockResolvedValue([
      {
        killmail_id: 1,
        type_id: 34,
        price: '4.5',
        group_id: 18,
        is_blueprint: false,
      },
    ]);

    const result = await getKillmailPriceInfo([1]);

    expect(result.get(1)?.get(34)?.price).toBe(4.5);
  });

  it('does not query for an empty list', async () => {
    const result = await getKillmailPriceInfo([]);

    expect(result.size).toBe(0);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});
