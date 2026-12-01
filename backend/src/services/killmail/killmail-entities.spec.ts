import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The entities a killmail names that the database lacks, and whether an
 * embedded killmail is complete enough to save. Shared by the R2Z2 stream
 * worker and the zKillboard history import; the Rust counterpart is
 * `backend-rs/crates/killmail-writer/src/missing.rs`.
 */

const { prisma } = vi.hoisted(() => ({
  prisma: {
    character: { findMany: vi.fn() },
    corporation: { findMany: vi.fn() },
    alliance: { findMany: vi.fn() },
    type: { findMany: vi.fn() },
  },
}));
vi.mock('@services/prisma-worker', () => ({ default: prisma }));

import type { KillmailDetail } from './killmail.service';
import {
  findMissingEntities,
  isUsableKillmailDetail,
} from './killmail-entities';

function detail(): KillmailDetail {
  return {
    killmail_id: 1,
    killmail_time: '2026-11-27T12:00:00Z',
    solar_system_id: 30000142,
    victim: {
      character_id: 2001,
      corporation_id: 98000002,
      alliance_id: 99000001,
      ship_type_id: 587,
      damage_taken: 200,
      items: [{ item_type_id: 3001, flag: 27, singleton: 0 }],
    },
    attackers: [
      {
        character_id: 1001,
        corporation_id: 98000001,
        ship_type_id: 587,
        weapon_type_id: 2873,
        damage_done: 200,
        final_blow: true,
        security_status: 0.5,
      },
      {
        corporation_id: 98000001,
        damage_done: 0,
        final_blow: false,
        security_status: 0,
      },
    ],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  for (const model of Object.values(prisma))
    model.findMany.mockResolvedValue([]);
});

describe('findMissingEntities', () => {
  it('collects every named id and returns the absent ones sorted', async () => {
    prisma.character.findMany.mockResolvedValue([{ id: 1001 }]);
    prisma.type.findMany.mockResolvedValue([{ id: 587 }]);

    const missing = await findMissingEntities(detail());

    expect(missing).toEqual({
      alliances: [99000001],
      corporations: [98000001, 98000002],
      characters: [2001],
      types: [2873, 3001],
    });
    expect(prisma.type.findMany.mock.calls[0][0].where.id.in).toEqual([
      587, 2873, 3001,
    ]);
  });

  // Mirrors backend-rs/workers/worker-redisq/tests/enrich.rs
  // missing_includes_types_inside_containers.
  it('includes types inside containers', async () => {
    const d = detail();
    d.victim.items = [
      {
        item_type_id: 3293,
        flag: 5,
        singleton: 0,
        items: [{ item_type_id: 32014, flag: 0, singleton: 0 }],
      },
    ];

    const missing = await findMissingEntities(d);

    expect(missing.types).toContain(32014);
  });

  it('queries nothing for an empty list', async () => {
    const d = detail();
    delete d.victim.alliance_id;
    await findMissingEntities(d);
    expect(prisma.alliance.findMany).not.toHaveBeenCalled();
  });
});

describe('isUsableKillmailDetail', () => {
  it('accepts a complete killmail', () => {
    expect(isUsableKillmailDetail(detail())).toBe(true);
  });

  it('rejects one with no attackers or no victim', () => {
    expect(isUsableKillmailDetail({ ...detail(), attackers: [] })).toBe(false);
    expect(isUsableKillmailDetail({ ...detail(), victim: undefined })).toBe(
      false,
    );
    expect(isUsableKillmailDetail(7)).toBe(false);
  });
});
