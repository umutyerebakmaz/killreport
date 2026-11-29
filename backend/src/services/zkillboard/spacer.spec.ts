import { describe, expect, it, vi } from 'vitest';

/**
 * The pause between two zKillboard requests, shared by every process through
 * one Redis key. Mirrors `backend-rs/workers/worker-zkillboard/tests/spacer.rs`.
 */

vi.mock('@config/config', () => ({
  config: { redis: { url: 'redis://unused' } },
}));
vi.mock('@services/redis', () => ({ default: {}, redis: {} }));
vi.mock('@services/logger', () => ({
  default: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { createSpacer, SPACER_KEY } from './spacer';

const GAP = 300;

/** SET NX PX and PTTL over one in-memory map, as two processes would see it. */
function fakeRedis() {
  const keys = new Map<string, { value: string; expiresAt: number }>();
  const live = (key: string) => {
    const entry = keys.get(key);
    if (entry && entry.expiresAt <= Date.now()) keys.delete(key);
    return keys.get(key);
  };
  return {
    keys,
    set: vi.fn(
      async (key: string, value: string, _px: 'PX', ms: number, _nx: 'NX') => {
        if (live(key)) return null;
        keys.set(key, { value, expiresAt: Date.now() + ms });
        return 'OK';
      },
    ),
    pttl: vi.fn(async (key: string) => {
      const entry = live(key);
      return entry ? entry.expiresAt - Date.now() : -2;
    }),
  };
}

describe('zKillboard spacer', () => {
  it('local_spacer_spaces_calls', async () => {
    const wait = createSpacer(null, GAP);
    await wait();
    const started = Date.now();
    await wait();
    expect(Date.now() - started).toBeGreaterThanOrEqual(GAP - 5);
  });

  it('two_spacers_share_one_redis_key', async () => {
    const redis = fakeRedis();
    const a = createSpacer(redis, GAP);
    const b = createSpacer(redis, GAP);

    await a();
    const started = Date.now();
    await b();

    expect(Date.now() - started).toBeGreaterThanOrEqual(GAP - 5);
    expect(redis.set.mock.calls[0]).toEqual([
      SPACER_KEY,
      expect.any(String),
      'PX',
      GAP,
      'NX',
    ]);
    expect(SPACER_KEY).toBe('zkillboard:api:next');
  });

  it('waits 50 ms when the key has no TTL left', async () => {
    const redis = fakeRedis();
    redis.set.mockResolvedValueOnce(null);
    redis.pttl.mockResolvedValueOnce(-1);
    const started = Date.now();

    await createSpacer(redis, GAP)();

    expect(Date.now() - started).toBeGreaterThanOrEqual(45);
    expect(redis.set).toHaveBeenCalledTimes(2);
  });

  it('spaces locally when Redis fails', async () => {
    const redis = fakeRedis();
    redis.set.mockRejectedValue(new Error('connection refused'));
    const wait = createSpacer(redis, GAP);

    await wait();
    const started = Date.now();
    await wait();

    expect(Date.now() - started).toBeGreaterThanOrEqual(GAP - 5);
  });

  it('local_wait_past_deadline_takes_no_slot', async () => {
    const wait = createSpacer(null, 5_000);
    await wait();
    const started = Date.now();

    expect(await wait(Date.now() + 100)).toBe(false);

    expect(Date.now() - started).toBeLessThan(1_000);
    // A slot that comes before the deadline is still taken.
    const soon = createSpacer(null, GAP);
    await soon();
    expect(await soon(Date.now() + 5_000)).toBe(true);
  });

  it('held_slot_past_deadline_returns_no_slot', async () => {
    const redis = fakeRedis();
    redis.keys.set(SPACER_KEY, {
      value: 'another-process',
      expiresAt: Date.now() + 5_000,
    });
    const started = Date.now();

    expect(await createSpacer(redis, GAP)(Date.now() + 100)).toBe(false);

    expect(Date.now() - started).toBeLessThan(1_000);
    expect(redis.keys.get(SPACER_KEY)?.value).toBe('another-process');
  });
});
