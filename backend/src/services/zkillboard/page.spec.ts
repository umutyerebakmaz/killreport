import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * One zKillboard page: complete killmails are saved through the killmail
 * writer, the rest wait in `killmail_refs`, unknown entities go to their
 * info queues, nothing is announced. Mirrors
 * `backend-rs/workers/worker-zkillboard/tests/{element,page}.rs`.
 */

const mocks = vi.hoisted(() => ({
  $queryRaw: vi.fn(),
  saveKillmail: vi.fn(),
  recordRefs: vi.fn(),
  findMissingEntities: vi.fn(),
  sendToQueue: vi.fn(),
}));

vi.mock('@config/config', () => ({
  config: { redis: { url: 'redis://unused' } },
}));
vi.mock('@services/prisma-worker', () => ({
  default: { $queryRaw: mocks.$queryRaw },
}));
vi.mock('@services/killmail-writer', () => ({
  saveKillmail: mocks.saveKillmail,
}));
vi.mock('@services/killmail-refs', () => ({ recordRefs: mocks.recordRefs }));
vi.mock('@services/killmail/killmail-entities', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@services/killmail/killmail-entities')
  >()),
  findMissingEntities: mocks.findMissingEntities,
}));
vi.mock('@services/rabbitmq', () => ({
  getRabbitMQChannel: async () => ({ sendToQueue: mocks.sendToQueue }),
}));
vi.mock('@services/logger', () => ({
  default: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { parseElement, REF_SOURCE, saveZkillPage } from './page';

const NOW = new Date('2026-11-29T10:00:00.000Z');
const HASH = '0123456789abcdef0123456789abcdef01234567';

/** A full `/page/N/` element: the ESI killmail at top level plus `zkb`. */
function fixture(): Record<string, any> {
  return {
    killmail_id: 123456789,
    killmail_time: '2026-11-27T12:00:00Z',
    solar_system_id: 30000142,
    victim: {
      character_id: 2001,
      corporation_id: 98000002,
      damage_taken: 200,
      ship_type_id: 17738,
      items: [
        {
          item_type_id: 3001,
          flag: 27,
          quantity_destroyed: 1,
          singleton: 0,
        },
      ],
    },
    attackers: [
      {
        character_id: 1001,
        corporation_id: 98000001,
        damage_done: 150,
        final_blow: true,
        security_status: 0.5,
        ship_type_id: 587,
      },
      {
        character_id: 1002,
        corporation_id: 98000001,
        damage_done: 50,
        final_blow: false,
        security_status: -1,
        ship_type_id: 587,
      },
    ],
    zkb: { hash: HASH, totalValue: 1 },
  };
}

function element(id: number): Record<string, any> {
  return { ...fixture(), killmail_id: id, zkb: { hash: `hash${id}` } };
}

function noMissing() {
  return { alliances: [], corporations: [], characters: [], types: [] };
}

/** (queue, entity ids) of every entity message sent. */
function sent(): [string, number[]][] {
  const byQueue = new Map<string, number[]>();
  for (const [queue, body] of mocks.sendToQueue.mock.calls) {
    const message = JSON.parse(body.toString());
    byQueue.set(queue, [...(byQueue.get(queue) ?? []), message.entityId]);
  }
  return [...byQueue.entries()];
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.$queryRaw.mockResolvedValue([]);
  mocks.saveKillmail.mockResolvedValue(true);
  mocks.recordRefs.mockImplementation(async (refs: unknown[]) => refs.length);
  mocks.findMissingEntities.mockResolvedValue(noMissing());
});

describe('parseElement', () => {
  it('a_full_element_is_a_killmail', () => {
    const parsed = parseElement(fixture());
    expect(parsed.kind).toBe('killmail');
    if (parsed.kind !== 'killmail') return;
    expect(parsed.id).toBe(123456789);
    expect(parsed.hash).toBe(HASH);
    expect(parsed.detail.solar_system_id).toBe(30000142);
    expect(parsed.detail.attackers).toHaveLength(2);
    expect(parsed.detail.victim.ship_type_id).toBe(17738);
    expect(parsed.detail.victim.items?.[0].item_type_id).toBe(3001);
  });

  it('no_zkb_is_invalid_for_want_of_a_hash', () => {
    const v = fixture();
    delete v.zkb;
    const parsed = parseElement(v);
    expect(parsed.kind).toBe('invalid');
    if (parsed.kind === 'invalid') expect(parsed.reason).toMatch(/hash/);
  });

  it('no_killmail_id_is_invalid', () => {
    const v = fixture();
    delete v.killmail_id;
    expect(parseElement(v).kind).toBe('invalid');
  });

  it('a_non_object_is_invalid', () => {
    expect(parseElement(7).kind).toBe('invalid');
  });

  it('no_attackers_is_a_ref', () => {
    const v = fixture();
    v.attackers = [];
    expect(parseElement(v)).toEqual({
      kind: 'ref',
      id: 123456789,
      hash: HASH,
    });
  });

  it('no_victim_is_a_ref', () => {
    const v = fixture();
    delete v.victim;
    expect(parseElement(v)).toMatchObject({ kind: 'ref', id: 123456789 });
  });
});

describe('saveZkillPage', () => {
  it('saves_new_skips_stored', async () => {
    mocks.$queryRaw.mockResolvedValue([{ killmail_id: 1 }]);

    const tally = await saveZkillPage(
      [element(1), element(2), element(3)],
      NOW,
    );

    expect(tally.saved).toBe(2);
    expect(tally.stored).toBe(1);
    expect(mocks.$queryRaw).toHaveBeenCalledTimes(1);
    expect(mocks.$queryRaw.mock.calls[0][1]).toEqual([1, 2, 3]);
    expect(mocks.saveKillmail.mock.calls.map((c) => c[0].killmail_id)).toEqual([
      2, 3,
    ]);
    for (const call of mocks.saveKillmail.mock.calls) {
      expect(call[2]).toEqual({ publish: false });
    }
    expect(mocks.saveKillmail.mock.calls[0][1]).toBe('hash2');
  });

  it('duplicate_in_page_saved_once', async () => {
    mocks.saveKillmail.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

    const tally = await saveZkillPage([element(1), element(1)], NOW);

    expect([tally.saved, tally.stored]).toEqual([1, 1]);
  });

  it('bad_detail_goes_to_refs', async () => {
    const bad = element(5);
    bad.attackers = [];

    const tally = await saveZkillPage([bad], NOW);

    expect(tally.deferred).toBe(1);
    expect(tally.saved).toBe(0);
    expect(mocks.saveKillmail).not.toHaveBeenCalled();
    expect(mocks.recordRefs).toHaveBeenCalledWith(
      [{ killmail_id: 5, killmail_hash: 'hash5' }],
      REF_SOURCE,
      NOW,
    );
    expect(REF_SOURCE).toBe('zkillboard');
    expect(mocks.sendToQueue).not.toHaveBeenCalled();
  });

  it('a save error goes to refs', async () => {
    mocks.saveKillmail.mockRejectedValueOnce(new Error('deadlock'));

    const tally = await saveZkillPage([element(6)], NOW);

    expect(tally.deferred).toBe(1);
    expect(mocks.recordRefs).toHaveBeenCalledWith(
      [{ killmail_id: 6, killmail_hash: 'hash6' }],
      'zkillboard',
      NOW,
    );
  });

  it('unknown_entities_queued_once', async () => {
    mocks.findMissingEntities
      .mockResolvedValueOnce({
        ...noMissing(),
        corporations: [98000001, 98000002],
        types: [587],
      })
      .mockResolvedValueOnce({
        ...noMissing(),
        corporations: [98000001, 98000002],
      });

    const tally = await saveZkillPage([element(1), element(2)], NOW);

    expect(sent()).toEqual([
      ['esi_corporation_info_queue', [98000001, 98000002]],
      ['esi_type_info_queue', [587]],
    ]);
    expect(tally.queuedEntities).toBe(3);
    const [, body, options] = mocks.sendToQueue.mock.calls[0];
    expect(JSON.parse(body.toString())).toEqual({
      entityId: 98000001,
      queuedAt: NOW.toISOString(),
      source: 'worker-zkillboard',
    });
    expect(options).toEqual({ persistent: true });
  });

  it('invalid_element_counted', async () => {
    const noHash = element(7);
    noHash.zkb = {};

    const tally = await saveZkillPage([noHash], NOW);

    expect(tally).toEqual({
      saved: 0,
      stored: 0,
      deferred: 0,
      invalid: 1,
      queuedEntities: 0,
    });
    expect(mocks.saveKillmail).not.toHaveBeenCalled();
    expect(mocks.sendToQueue).not.toHaveBeenCalled();
  });

  it('an empty page queries nothing', async () => {
    const tally = await saveZkillPage([], NOW);
    expect(tally.saved).toBe(0);
    expect(mocks.$queryRaw).not.toHaveBeenCalled();
  });
});
