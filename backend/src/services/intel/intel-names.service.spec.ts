import { beforeEach, describe, expect, it, vi } from 'vitest';

const { prisma } = vi.hoisted(() => ({
  prisma: { $queryRaw: vi.fn() },
}));

vi.mock('@services/prisma', () => ({ default: prisma }));

import { findCharacterIds } from './intel-names.service';

beforeEach(() => {
  prisma.$queryRaw.mockReset();
});

describe('findCharacterIds', () => {
  it('maps found names to ids', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      { id: 2113983724, name: 'Crystal Matilda' },
      { id: 41401, name: '41401' },
    ]);

    const ids = await findCharacterIds(['Crystal Matilda', '41401']);

    expect(ids).toEqual(
      new Map([
        ['Crystal Matilda', 2113983724],
        ['41401', 41401],
      ]),
    );
  });

  it('leaves unknown names out', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ id: 1, name: 'Ace Hog' }]);

    const ids = await findCharacterIds(['Ace Hog', 'Fleet up in 5']);

    expect(ids.has('Fleet up in 5')).toBe(false);
    expect(ids.size).toBe(1);
  });

  it('does not query for an empty list', async () => {
    expect(await findCharacterIds([])).toEqual(new Map());
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});
