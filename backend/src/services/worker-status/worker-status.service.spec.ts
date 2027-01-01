import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getAllQueueStats, getRedisMetrics, queryRaw, findUnique } = vi.hoisted(
  () => ({
    getAllQueueStats: vi.fn(),
    getRedisMetrics: vi.fn(),
    queryRaw: vi.fn(),
    findUnique: vi.fn(),
  }),
);
vi.mock('@services/rabbitmq', () => ({ getAllQueueStats }));
vi.mock('@utils/cache-manager', () => ({ CacheManager: { getRedisMetrics } }));
vi.mock('@services/prisma', () => ({
  default: { $queryRaw: queryRaw, streamCursor: { findUnique } },
}));
vi.mock('@services/logger', () => ({ default: { error: vi.fn() } }));

const NOW = new Date('2027-01-01T12:00:00.000Z');
const QUEUE = {
  name: 'esi_alliance_info_queue',
  messageCount: 3,
  consumerCount: 1,
  active: true,
};

/** The loop is module state, so every test gets its own module. */
let service: typeof import('./worker-status.service');

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW });
  vi.resetModules();
  vi.clearAllMocks();
  getAllQueueStats.mockReset().mockResolvedValue([QUEUE]);
  getRedisMetrics.mockReset().mockResolvedValue({ connected: true });
  queryRaw.mockReset().mockResolvedValue([{ size: 2097152n }]);
  findUnique.mockReset().mockResolvedValue({ updated_at: NOW });
  service = await import('./worker-status.service.js');
});
afterEach(() => vi.useRealTimers());

const flush = () => vi.advanceTimersByTimeAsync(0);

/** A queue read that stays open until the test settles it. */
function heldRead() {
  let resolve!: (value: unknown) => void;
  const promise = new Promise((r) => (resolve = r));
  getAllQueueStats.mockReturnValueOnce(promise);
  return () => resolve([QUEUE]);
}

describe('isRedisqRunning', () => {
  const minutesAgo = (n: number) => new Date(NOW.getTime() - n * 60_000);

  it('is running up to 15 minutes after the last progress', () => {
    expect(service.isRedisqRunning(minutesAgo(14), NOW)).toBe(true);
    expect(service.isRedisqRunning(minutesAgo(16), NOW)).toBe(false);
  });

  it('is stopped when it never saved a position', () => {
    expect(service.isRedisqRunning(null, NOW)).toBe(false);
  });
});

describe('getWorkerStatus', () => {
  it('reports queues, redisq, database and redis together', async () => {
    await expect(service.getWorkerStatus()).resolves.toEqual({
      timestamp: NOW.toISOString(),
      queues: [{ ...QUEUE, workerName: 'worker:info:alliances', health: 'OK' }],
      standaloneWorkers: [
        {
          name: 'worker:redisq',
          description: 'Real-time killmail stream from zKillboard RedisQ',
          running: true,
          lastProgressAt: NOW.toISOString(),
        },
      ],
      healthy: true,
      databaseSizeMB: 2,
      redis: { connected: true },
    });
  });

  it('is unhealthy when a queue has messages and no consumer', async () => {
    getAllQueueStats.mockResolvedValue([
      { ...QUEUE, consumerCount: 0, active: false },
    ]);
    const status = await service.getWorkerStatus();
    expect(status.healthy).toBe(false);
    expect(status.queues[0].health).toBe('STALLED');
  });

  it('shows redisq stopped when its position cannot be read', async () => {
    findUnique.mockRejectedValue(new Error('db down'));
    const status = await service.getWorkerStatus();
    expect(status.standaloneWorkers[0]).toMatchObject({
      running: false,
      lastProgressAt: null,
    });
  });

  it('shares one computation between simultaneous calls', async () => {
    const [a, b] = await Promise.all([
      service.getWorkerStatus(),
      service.getWorkerStatus(),
    ]);
    expect(a).toBe(b);
    expect(getAllQueueStats).toHaveBeenCalledTimes(1);
  });

  it('computes again once the result is 5 seconds old', async () => {
    await service.getWorkerStatus();
    await vi.advanceTimersByTimeAsync(4_999);
    await service.getWorkerStatus();
    expect(getAllQueueStats).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await service.getWorkerStatus();
    expect(getAllQueueStats).toHaveBeenCalledTimes(2);
  });

  it('does not keep a failure', async () => {
    getAllQueueStats.mockRejectedValueOnce(new Error('boom'));
    await expect(service.getWorkerStatus()).rejects.toThrow('boom');
    await expect(service.getWorkerStatus()).resolves.toMatchObject({
      healthy: true,
    });
  });
});

describe('subscribeWorkerStatus', () => {
  it('computes once per round for every subscriber', async () => {
    const a = service.subscribeWorkerStatus();
    const b = service.subscribeWorkerStatus();
    const [first, second] = await Promise.all([a.next(), b.next()]);
    expect(first.value).toBe(second.value);
    expect(getAllQueueStats).toHaveBeenCalledTimes(1);

    const next = Promise.all([a.next(), b.next()]);
    await vi.advanceTimersByTimeAsync(5_000);
    const [third, fourth] = await next;
    expect(third.value).toBe(fourth.value);
    expect(third.value).not.toBe(first.value);
    expect(getAllQueueStats).toHaveBeenCalledTimes(2);
  });

  it('stops with the last subscriber and starts again with a new one', async () => {
    const a = service.subscribeWorkerStatus();
    const b = service.subscribeWorkerStatus();
    await Promise.all([a.next(), b.next()]);
    await a.return!();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(getAllQueueStats).toHaveBeenCalledTimes(2);

    await b.return!();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(getAllQueueStats).toHaveBeenCalledTimes(2);

    const c = service.subscribeWorkerStatus();
    await c.next();
    expect(getAllQueueStats).toHaveBeenCalledTimes(3);
  });

  it('releases a subscriber that leaves while it waits', async () => {
    const a = service.subscribeWorkerStatus();
    await a.next();
    const waiting = a.next();
    await a.return!();
    await expect(waiting).resolves.toEqual({ done: true, value: undefined });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(getAllQueueStats).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps one loop when everyone is replaced during a computation', async () => {
    const release = heldRead();
    const a = service.subscribeWorkerStatus();
    void a.next();
    await a.return!();
    const b = service.subscribeWorkerStatus();
    const first = b.next();
    release();
    await first;
    expect(getAllQueueStats).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(getAllQueueStats).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(getAllQueueStats).toHaveBeenCalledTimes(3);
    expect(vi.getTimerCount()).toBe(1);
  });

  it('does not start a round on top of a slow one', async () => {
    const release = heldRead();
    const a = service.subscribeWorkerStatus();
    const first = a.next();
    await vi.advanceTimersByTimeAsync(9_000);
    expect(getAllQueueStats).toHaveBeenCalledTimes(1);
    release();
    await first;
    await vi.advanceTimersByTimeAsync(4_999);
    expect(getAllQueueStats).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(getAllQueueStats).toHaveBeenCalledTimes(2);
  });

  it('keeps going after a failed round', async () => {
    getAllQueueStats.mockRejectedValueOnce(new Error('boom'));
    const a = service.subscribeWorkerStatus();
    const first = a.next();
    await vi.advanceTimersByTimeAsync(5_000);
    await expect(first).resolves.toMatchObject({ done: false });
  });

  it('gives a slow reader only the newest result', async () => {
    const a = service.subscribeWorkerStatus();
    await a.next();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(getAllQueueStats).toHaveBeenCalledTimes(3);
    const { value } = await a.next();
    expect(value.timestamp).toBe('2027-01-01T12:00:10.000Z');
    let settled = false;
    void a.next().then(() => (settled = true));
    await flush();
    expect(settled).toBe(false);
  });

  it('recovers from a round that never finishes', async () => {
    heldRead();
    const a = service.subscribeWorkerStatus();
    const first = a.next();
    await vi.advanceTimersByTimeAsync(10_000);
    await expect(service.getWorkerStatus()).resolves.toMatchObject({
      healthy: true,
    });
    await vi.advanceTimersByTimeAsync(5_000);
    await expect(first).resolves.toMatchObject({ done: false });
  });

  // Yoga drops the iterator without next() or return() when it refuses the
  // request (a 406), so creating one must cost nothing.
  it('does nothing until it is read', async () => {
    service.subscribeWorkerStatus();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(getAllQueueStats).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('gives a new subscriber the fresh result at once', async () => {
    const a = service.subscribeWorkerStatus();
    const { value } = await a.next();
    await vi.advanceTimersByTimeAsync(2_000);
    const b = service.subscribeWorkerStatus();
    await expect(b.next()).resolves.toEqual({ done: false, value });
    expect(getAllQueueStats).toHaveBeenCalledTimes(1);
  });
});
