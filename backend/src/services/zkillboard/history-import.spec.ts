import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * One character's history import: lock, missing months newest first, page by
 * page within the budget, verify. Mirrors
 * `backend-rs/workers/worker-zkillboard/tests/import.rs`, with zKillboard,
 * the page saver and the counts query faked and an in-memory Redis.
 */

const mocks = vi.hoisted(() => ({
  getCharacterStats: vi.fn(),
  getCharacterMonthPage: vi.fn(),
  saveZkillPage: vi.fn(),
  ourCounts: vi.fn(),
  sendToQueue: vi.fn(),
  waitForConfirms: vi.fn(),
  closeChannel: vi.fn(),
  store: new Map<string, string>(),
  redisFails: { value: false },
}));

/** The commands the import uses, over one map. TTLs are recorded, not kept. */
const redis = vi.hoisted(() => {
  const { store, redisFails } = mocks;
  const guard = () => {
    if (redisFails.value) throw new Error('connection refused');
  };
  return {
    ttls: new Map<string, unknown[]>(),
    set: vi.fn(async (key: string, value: string, ...args: unknown[]) => {
      guard();
      if (args.includes('NX') && store.has(key)) return null;
      store.set(key, value);
      redis.ttls.set(key, args);
      return 'OK';
    }),
    get: vi.fn(async (key: string) => {
      guard();
      return store.get(key) ?? null;
    }),
    del: vi.fn(async (key: string) => {
      guard();
      return store.delete(key) ? 1 : 0;
    }),
    mget: vi.fn(async (...keys: string[]) => {
      guard();
      return keys.map((k) => store.get(k) ?? null);
    }),
    eval: vi.fn(
      async (script: string, _n: number, key: string, token: string) => {
        guard();
        if (store.get(key) !== token) return 0;
        if (script.includes("'DEL'")) store.delete(key);
        return 1;
      },
    ),
  };
});

vi.mock('@config/config', () => ({
  config: { redis: { url: 'redis://unused' } },
}));
vi.mock('@services/redis', () => ({ default: redis, redis }));
vi.mock('@services/rabbitmq', () => ({
  getRabbitMQConfirmChannel: async () => ({
    sendToQueue: mocks.sendToQueue,
    waitForConfirms: mocks.waitForConfirms,
    close: mocks.closeChannel,
  }),
}));
vi.mock('@services/logger', () => ({
  default: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock('./client', () => ({
  getCharacterStats: mocks.getCharacterStats,
  getCharacterMonthPage: mocks.getCharacterMonthPage,
}));
vi.mock('./page', () => ({
  saveZkillPage: mocks.saveZkillPage,
  emptyTally: () => ({
    saved: 0,
    stored: 0,
    deferred: 0,
    invalid: 0,
    queuedEntities: 0,
  }),
}));
vi.mock('./months', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./months')>()),
  ourCounts: mocks.ourCounts,
}));

import {
  BUDGET_MS,
  HARD_CEILING_MS,
  describeImport,
  importCharacterHistory,
  parseCharacterId,
} from './history-import';
import { monthKey } from './months';

const ID = 365974960;
const RESUME = `zkillboard:resume:${ID}`;

function month(year: number, m: number, destroyed: number, lost: number) {
  return { year, month: m, shipsDestroyed: destroyed, shipsLost: lost };
}

/** 200 elements: a full page. The faked saver counts each as invalid. */
function fullPage(): unknown[] {
  return Array.from({ length: 200 }, () => ({}));
}

/** zKillboard pages by path; anything not listed is empty. */
function pages(
  byPath: Record<string, unknown[]> = {},
  fallback: unknown[] = [],
) {
  mocks.getCharacterMonthPage.mockImplementation(
    async (id: number, year: number, m: number, slice: string, page: number) =>
      byPath[pagePath(id, year, m, slice, page)] ?? fallback,
  );
}

function pagePath(
  id: number,
  year: number,
  m: number,
  slice: string,
  page: number,
): string {
  const segment = slice === 'all' ? '' : `${slice}/`;
  return `/characterID/${id}/${segment}year/${year}/month/${m}/page/${page}/`;
}

/** The pages zKillboard was asked for, in order. */
function pageRequests(): string[] {
  return mocks.getCharacterMonthPage.mock.calls.map((c) =>
    pagePath(...(c as [number, number, number, string, number])),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.store.clear();
  redis.ttls.clear();
  mocks.redisFails.value = false;
  mocks.waitForConfirms.mockResolvedValue(undefined);
  mocks.closeChannel.mockResolvedValue(undefined);
  mocks.ourCounts.mockResolvedValue(new Map());
  mocks.saveZkillPage.mockImplementation(async (elements: unknown[]) => ({
    saved: 0,
    stored: 0,
    deferred: 0,
    invalid: elements.length,
    queuedEntities: 0,
  }));
  pages();
});

describe('importCharacterHistory', () => {
  it('walks_only_missing_months_newest_first', async () => {
    mocks.getCharacterStats.mockResolvedValue([
      month(2026, 9, 2, 0),
      month(2026, 10, 1, 0),
      month(2026, 11, 3, 1),
    ]);
    mocks.ourCounts.mockResolvedValue(
      new Map([[monthKey(2026, 10), { kills: 1, losses: 0 }]]),
    );

    const result = await importCharacterHistory(ID, Date.now());

    expect(result).toMatchObject({ kind: 'done', months: 2 });
    if (result.kind !== 'done') return;
    // Empty pages saved nothing, so both months are still short.
    expect(result.short).toEqual([
      { year: 2026, month: 11 },
      { year: 2026, month: 9 },
    ]);
    expect(pageRequests()).toEqual([
      `/characterID/${ID}/year/2026/month/11/page/1/`,
      `/characterID/${ID}/year/2026/month/9/page/1/`,
    ]);
    expect(mocks.sendToQueue).not.toHaveBeenCalled();
    expect(mocks.store.get(`zkillboard:walked:${ID}:202611`)).toBeDefined();
    expect(mocks.store.get(`zkillboard:walked:${ID}:202609`)).toBeDefined();
    expect(mocks.store.has(`zkillboard:walked:${ID}:202610`)).toBe(false);
    expect(redis.ttls.get(`zkillboard:walked:${ID}:202611`)).toEqual([
      'EX',
      604800,
    ]);
    expect(redis.ttls.get(`zkillboard:import:${ID}`)).toEqual([
      'PX',
      1800000,
      'NX',
    ]);
    expect(mocks.store.has(`zkillboard:import:${ID}`)).toBe(false);
  });

  it('stops_on_empty_page_after_full_one', async () => {
    mocks.getCharacterStats.mockResolvedValue([month(2026, 11, 300, 0)]);
    const base = `/characterID/${ID}/year/2026/month/11/page`;
    pages({ [`${base}/1/`]: fullPage(), [`${base}/3/`]: fullPage() });

    const result = await importCharacterHistory(ID, Date.now());

    expect(result).toMatchObject({ kind: 'done', months: 1 });
    if (result.kind === 'done') expect(result.tally.invalid).toBe(200);
    expect(pageRequests()).toEqual([`${base}/1/`, `${base}/2/`]);
  });

  it('renews the lock after the stats and after every page', async () => {
    mocks.getCharacterStats.mockResolvedValue([month(2026, 11, 300, 0)]);
    const base = `/characterID/${ID}/year/2026/month/11/page`;
    pages({ [`${base}/1/`]: fullPage() });

    await importCharacterHistory(ID, Date.now());

    const scripts = redis.eval.mock.calls.map((c) => c[0] as string);
    expect(scripts.filter((s) => s.includes("'PEXPIRE'"))).toHaveLength(3);
    expect(scripts.filter((s) => s.includes("'DEL'"))).toHaveLength(1);
    const renew = redis.eval.mock.calls[0];
    expect(renew.slice(1)).toEqual([
      1,
      `zkillboard:import:${ID}`,
      expect.any(String),
      1800000,
    ]);
  });

  it('full_hundred_pages_split_by_kills_and_losses', async () => {
    mocks.getCharacterStats.mockResolvedValue([month(2026, 11, 30_000, 10)]);
    mocks.getCharacterMonthPage.mockImplementation(
      async (_id: number, _y: number, _m: number, slice: string) =>
        slice === 'all' ? fullPage() : [],
    );

    const result = await importCharacterHistory(ID, Date.now());

    expect(result).toMatchObject({ kind: 'done', months: 1 });
    const expected = Array.from(
      { length: 100 },
      (_, n) => `/characterID/${ID}/year/2026/month/11/page/${n + 1}/`,
    );
    expected.push(`/characterID/${ID}/kills/year/2026/month/11/page/1/`);
    expected.push(`/characterID/${ID}/losses/year/2026/month/11/page/1/`);
    expect(pageRequests()).toEqual(expected);
  });

  it('no_months_is_no_history', async () => {
    mocks.getCharacterStats.mockResolvedValue([]);

    expect(await importCharacterHistory(ID, Date.now())).toEqual({
      kind: 'no-history',
    });
    expect(pageRequests()).toEqual([]);

    // No character at all: not even the stats request.
    expect(await importCharacterHistory(0, Date.now())).toEqual({
      kind: 'no-history',
    });
    expect(mocks.getCharacterStats).toHaveBeenCalledTimes(1);
  });

  it('second_message_is_locked', async () => {
    const lock = `zkillboard:import:${ID}`;
    mocks.store.set(lock, 'another-import');
    mocks.getCharacterStats.mockResolvedValue([month(2026, 11, 3, 0)]);

    expect(await importCharacterHistory(ID, Date.now())).toEqual({
      kind: 'locked',
    });
    expect(mocks.getCharacterStats).not.toHaveBeenCalled();
    // Someone else's lock is left alone.
    expect(mocks.store.get(lock)).toBe('another-import');
  });

  it('out_of_budget_republishes', async () => {
    mocks.getCharacterStats.mockResolvedValue([month(2026, 11, 300, 0)]);
    const base = `/characterID/${ID}/year/2026/month/11/page`;
    pages({ [`${base}/1/`]: fullPage() });

    const result = await importCharacterHistory(ID, Date.now() - BUDGET_MS);

    expect(result).toEqual({ kind: 'out-of-budget', months: 0 });
    expect(pageRequests()).toEqual([`${base}/1/`]);
    expect(mocks.sendToQueue).toHaveBeenCalledTimes(1);
    const [queue, body, options] = mocks.sendToQueue.mock.calls[0];
    expect(queue).toBe('zkillboard_character_queue');
    expect(JSON.parse(body.toString())).toEqual({
      entityId: ID,
      queuedAt: expect.any(String),
      source: 'worker-zkillboard',
    });
    expect(options).toEqual({ persistent: true, priority: 1 });
    expect(mocks.store.has(`zkillboard:walked:${ID}:202611`)).toBe(false);
    expect(mocks.store.has(`zkillboard:import:${ID}`)).toBe(false);
  });

  it('republish_finds_the_lock_released', async () => {
    mocks.getCharacterStats.mockResolvedValue([month(2026, 11, 300, 0)]);
    pages({}, fullPage());
    const seen: (string | undefined)[] = [];
    mocks.sendToQueue.mockImplementation(() => {
      seen.push(mocks.store.get(`zkillboard:import:${ID}`));
      return true;
    });

    const result = await importCharacterHistory(ID, Date.now() - BUDGET_MS);

    expect(result).toEqual({ kind: 'out-of-budget', months: 0 });
    // The republished message, delivered at once, must not find the lock
    // still held and be dropped as locked.
    expect(seen).toEqual([undefined]);
  });

  it('walked_month_skipped', async () => {
    mocks.store.set(`zkillboard:walked:${ID}:202611`, '1');
    mocks.getCharacterStats.mockResolvedValue([month(2026, 11, 3, 0)]);

    const result = await importCharacterHistory(ID, Date.now());

    expect(result).toMatchObject({ kind: 'done', months: 0 });
    expect(pageRequests()).toEqual([]);
  });

  it('imports unlocked when Redis fails', async () => {
    mocks.redisFails.value = true;
    mocks.getCharacterStats.mockResolvedValue([month(2026, 11, 3, 0)]);

    const result = await importCharacterHistory(ID, Date.now());

    expect(result).toMatchObject({ kind: 'done', months: 1 });
    expect(pageRequests()).toEqual([
      `/characterID/${ID}/year/2026/month/11/page/1/`,
    ]);
  });

  it('a failure releases the lock and is thrown', async () => {
    mocks.getCharacterStats.mockResolvedValue([month(2026, 11, 3, 0)]);
    const throttled = Object.assign(new Error('throttled'), {
      response: { status: 429 },
    });
    mocks.getCharacterMonthPage.mockRejectedValue(throttled);

    await expect(importCharacterHistory(ID, Date.now())).rejects.toBe(
      throttled,
    );
    expect(mocks.store.has(`zkillboard:import:${ID}`)).toBe(false);
    expect(mocks.sendToQueue).not.toHaveBeenCalled();
  });

  it('out_of_budget_saves_the_resume_cursor', async () => {
    mocks.getCharacterStats.mockResolvedValue([month(2026, 11, 300, 0)]);
    const base = `/characterID/${ID}/year/2026/month/11/page`;
    pages({ [`${base}/1/`]: fullPage() });

    await importCharacterHistory(ID, Date.now() - BUDGET_MS);

    // The next message resumes at page 2 rather than page 1.
    expect(mocks.store.get(RESUME)).toBe('202611:all:2');
    expect(redis.ttls.get(RESUME)).toEqual(['EX', 604800]);
  });

  it('resumes_the_cursor_month_first', async () => {
    mocks.store.set(RESUME, '202609:all:3');
    mocks.getCharacterStats.mockResolvedValue([
      month(2026, 9, 2, 0),
      month(2026, 10, 1, 0),
      month(2026, 11, 3, 1),
    ]);

    const result = await importCharacterHistory(ID, Date.now());

    expect(result).toMatchObject({ kind: 'done', months: 3 });
    expect(pageRequests()).toEqual([
      `/characterID/${ID}/year/2026/month/9/page/3/`,
      `/characterID/${ID}/year/2026/month/11/page/1/`,
      `/characterID/${ID}/year/2026/month/10/page/1/`,
    ]);
    expect(mocks.store.has(RESUME)).toBe(false);
    expect(mocks.store.has(`zkillboard:walked:${ID}:202609`)).toBe(true);
  });

  it('kills_cursor_continues_with_losses', async () => {
    mocks.store.set(RESUME, '202611:kills:4');
    mocks.getCharacterStats.mockResolvedValue([month(2026, 11, 30_000, 10)]);

    const result = await importCharacterHistory(ID, Date.now());

    expect(result).toMatchObject({ kind: 'done', months: 1 });
    expect(pageRequests()).toEqual([
      `/characterID/${ID}/kills/year/2026/month/11/page/4/`,
      `/characterID/${ID}/losses/year/2026/month/11/page/1/`,
    ]);
    expect(mocks.store.has(RESUME)).toBe(false);
  });

  it('stale_cursor_is_ignored_and_deleted', async () => {
    // August is no longer missing: zKillboard does not even list it.
    mocks.store.set(RESUME, '202608:all:5');
    mocks.getCharacterStats.mockResolvedValue([month(2026, 11, 3, 0)]);

    expect(await importCharacterHistory(ID, Date.now())).toMatchObject({
      kind: 'done',
      months: 1,
    });
    expect(pageRequests()).toEqual([
      `/characterID/${ID}/year/2026/month/11/page/1/`,
    ]);
    expect(mocks.store.has(RESUME)).toBe(false);

    // An unreadable cursor goes the same way; November is walked now.
    mocks.store.set(RESUME, 'nonsense');
    expect(await importCharacterHistory(ID, Date.now())).toMatchObject({
      kind: 'done',
      months: 0,
    });
    expect(mocks.store.has(RESUME)).toBe(false);
  });

  it('spacer_wait_past_budget_is_out_of_budget', async () => {
    mocks.getCharacterStats.mockResolvedValue([month(2026, 11, 300, 0)]);
    const base = `/characterID/${ID}/year/2026/month/11/page`;
    // Page 2's slot would come after the budget's end.
    mocks.getCharacterMonthPage.mockImplementation(
      async (...args: unknown[]) => (args[4] === 1 ? fullPage() : null),
    );
    const startedAt = Date.now();

    const result = await importCharacterHistory(ID, startedAt);

    expect(result).toEqual({ kind: 'out-of-budget', months: 0 });
    expect(pageRequests()).toEqual([`${base}/1/`, `${base}/2/`]);
    const deadline = startedAt + BUDGET_MS;
    expect(mocks.getCharacterStats).toHaveBeenCalledWith(ID, deadline);
    // The first page waits up to the hard ceiling; the rest to the deadline.
    expect(mocks.getCharacterMonthPage.mock.calls[0][5]).toBe(
      startedAt + HARD_CEILING_MS,
    );
    expect(mocks.getCharacterMonthPage.mock.calls[1][5]).toBe(deadline);
    expect(mocks.store.get(RESUME)).toBe('202611:all:2');
    expect(mocks.store.has(`zkillboard:import:${ID}`)).toBe(false);
    expect(mocks.sendToQueue).toHaveBeenCalledTimes(1);
  });

  it('first_page_wait_past_ceiling_is_out_of_budget', async () => {
    mocks.getCharacterStats.mockResolvedValue([month(2026, 11, 300, 0)]);
    // Page 1's slot would come after the hard ceiling: no slot, no request.
    mocks.getCharacterMonthPage.mockResolvedValue(null);
    // The budget is long spent; only the ceiling bounds the first page.
    const startedAt = Date.now() - BUDGET_MS;

    const result = await importCharacterHistory(ID, startedAt);

    expect(result).toEqual({ kind: 'out-of-budget', months: 0 });
    expect(mocks.getCharacterMonthPage).toHaveBeenCalledTimes(1);
    expect(mocks.getCharacterMonthPage.mock.calls[0][5]).toBe(
      startedAt + HARD_CEILING_MS,
    );
    expect(HARD_CEILING_MS).toBe(25 * 60 * 1000);
    expect(mocks.saveZkillPage).not.toHaveBeenCalled();
    // Nothing walked: no cursor at `all:1`, and the lock is free.
    expect(mocks.store.has(RESUME)).toBe(false);
    expect(mocks.store.has(`zkillboard:import:${ID}`)).toBe(false);
    expect(mocks.sendToQueue).toHaveBeenCalledTimes(1);
  });

  it('lock_renewed_after_stats', async () => {
    mocks.getCharacterStats.mockResolvedValue([month(2026, 11, 3, 0)]);

    await importCharacterHistory(ID, Date.now());

    const renewals = redis.eval.mock.calls
      .map((c, i) => ({
        script: c[0] as string,
        order: redis.eval.mock.invocationCallOrder[i],
      }))
      .filter((c) => c.script.includes("'PEXPIRE'"));
    // Once after the stats, once after the one page.
    expect(renewals).toHaveLength(2);
    expect(renewals[0].order).toBeGreaterThan(
      mocks.getCharacterStats.mock.invocationCallOrder[0],
    );
    expect(renewals[0].order).toBeLessThan(
      mocks.getCharacterMonthPage.mock.invocationCallOrder[0],
    );
  });
  it('stats_wait_past_budget_is_out_of_budget', async () => {
    mocks.getCharacterStats.mockResolvedValue(null);

    const result = await importCharacterHistory(ID, Date.now());

    expect(result).toEqual({ kind: 'out-of-budget', months: 0 });
    expect(pageRequests()).toEqual([]);
    expect(mocks.sendToQueue).toHaveBeenCalledTimes(1);
    expect(mocks.store.has(RESUME)).toBe(false);
  });

  it('republish_is_confirmed', async () => {
    mocks.getCharacterStats.mockResolvedValue([month(2026, 11, 300, 0)]);
    pages({}, fullPage());

    await importCharacterHistory(ID, Date.now() - BUDGET_MS);
    expect(mocks.waitForConfirms).toHaveBeenCalledTimes(1);
    expect(mocks.closeChannel).toHaveBeenCalledTimes(1);

    const nack = new Error('nacked');
    mocks.waitForConfirms.mockRejectedValueOnce(nack);
    await expect(
      importCharacterHistory(ID, Date.now() - BUDGET_MS),
    ).rejects.toBe(nack);
    expect(mocks.closeChannel).toHaveBeenCalledTimes(2);
  });
});

describe('parseCharacterId', () => {
  it('message_parse', () => {
    const login = `{"userId":null,"characterId":${ID},"characterName":"x","queuedAt":"2026-11-29T10:00:00.000Z"}`;
    expect(parseCharacterId(Buffer.from(login))).toBe(ID);
    expect(parseCharacterId(Buffer.from(`{"entityId":${ID}}`))).toBe(ID);
    expect(() => parseCharacterId(Buffer.from('{"userId":1}'))).toThrow();
    expect(() => parseCharacterId(Buffer.from('not json'))).toThrow();
  });
});

describe('describeImport', () => {
  it('says what each outcome came to', () => {
    expect(describeImport(7, { kind: 'locked' })).toBe(
      ' character 7 (another import holds the lock)',
    );
    expect(describeImport(7, { kind: 'no-history' })).toBe(
      ' character 7 (no zKillboard history)',
    );
    expect(
      describeImport(7, {
        kind: 'done',
        months: 2,
        tally: {
          saved: 3,
          stored: 4,
          deferred: 1,
          invalid: 0,
          queuedEntities: 5,
        },
        short: [{ year: 2026, month: 11 }],
      }),
    ).toBe(
      ' character 7: 2 month(s) walked, 3 saved, 4 stored, 1 deferred, 0 invalid, 1 still short',
    );
    expect(describeImport(7, { kind: 'out-of-budget', months: 1 })).toBe(
      ' character 7: 1 month(s) walked, budget spent, requeued',
    );
  });
});
