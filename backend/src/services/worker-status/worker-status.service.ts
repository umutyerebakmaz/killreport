import logger from '@services/logger';
import prisma from '@services/prisma';
import {
  queueHealth,
  systemHealthy,
  type QueueHealth,
} from '@services/queue-health';
import { getAllQueueStats } from '@services/rabbitmq';
import { CacheManager } from '@utils/cache-manager';
import { QUEUE_WORKER_NAMES } from './queue-workers';

/**
 * The status behind the public /workers page: computed once per round and
 * handed to every visitor, so the cost does not grow with open tabs.
 * See docs/superpowers/specs/2027-01-01-worker-status-shared-loop-design.md.
 */

/** From the end of one round to the start of the next, and how long a result
 *  counts as fresh. */
const ROUND_MS = 5_000;

/**
 * A computation that hangs is given up after this long. Everyone waits on the
 * same one, so without a limit a single stuck read would freeze the page for
 * every visitor until the API restarts.
 */
const COMPUTE_TIMEOUT_MS = 10_000;

/**
 * redisq has no queue, so no consumer count: it runs while its saved stream
 * position keeps moving. In December 2026 killmails were more than 10 minutes
 * apart 15 times, mostly at the 11:00 UTC downtime, and more than 15 minutes
 * apart 5 times.
 */
const REDISQ_SILENCE_MS = 15 * 60_000;

/** The `stream_cursors` row worker-redisq moves. */
const REDISQ_STREAM = 'r2z2';

export interface WorkerStatusSnapshot {
  timestamp: string;
  queues: Array<{
    name: string;
    messageCount: number;
    consumerCount: number;
    active: boolean;
    workerName?: string;
    health: QueueHealth;
  }>;
  standaloneWorkers: Array<{
    name: string;
    description: string;
    running: boolean;
    lastProgressAt: string | null;
  }>;
  healthy: boolean;
  databaseSizeMB: number;
  redis: Awaited<ReturnType<typeof CacheManager.getRedisMetrics>>;
}

export function isRedisqRunning(lastProgress: Date | null, now: Date): boolean {
  return (
    lastProgress !== null &&
    now.getTime() - lastProgress.getTime() <= REDISQ_SILENCE_MS
  );
}

async function getDatabaseSizeMB(): Promise<number> {
  try {
    const rows = await prisma.$queryRaw<Array<{ size: bigint }>>`
      SELECT pg_database_size(current_database()) AS size
    `;
    return Number(rows[0]?.size ?? 0) / (1024 * 1024);
  } catch (error) {
    logger.error('error getting database size:', error);
    return 0;
  }
}

async function getRedisqProgress(): Promise<Date | null> {
  try {
    const cursor = await prisma.streamCursor.findUnique({
      where: { stream: REDISQ_STREAM },
      select: { updated_at: true },
    });
    return cursor?.updated_at ?? null;
  } catch (error) {
    logger.error('error reading the redisq position:', error);
    return null;
  }
}

async function computeStatus(): Promise<WorkerStatusSnapshot> {
  const [queueStats, databaseSizeMB, redis, redisqProgress] = await Promise.all(
    [
      getAllQueueStats(),
      getDatabaseSizeMB(),
      CacheManager.getRedisMetrics(),
      getRedisqProgress(),
    ],
  );
  const now = new Date();

  return {
    timestamp: now.toISOString(),
    queues: queueStats.map((queue) => ({
      ...queue,
      workerName: QUEUE_WORKER_NAMES[queue.name],
      health: queueHealth(queue),
    })),
    standaloneWorkers: [
      {
        name: 'worker:redisq',
        description: 'Real-time killmail stream from zKillboard RedisQ',
        running: isRedisqRunning(redisqProgress, now),
        lastProgressAt: redisqProgress?.toISOString() ?? null,
      },
    ],
    healthy: systemHealthy(queueStats),
    databaseSizeMB,
    redis,
  };
}

/** `computeStatus`, rejecting after `COMPUTE_TIMEOUT_MS`. */
async function computeWithinLimit(): Promise<WorkerStatusSnapshot> {
  let limit: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      computeStatus(),
      new Promise<never>((_, reject) => {
        limit = setTimeout(
          () =>
            reject(
              new Error(`worker status took over ${COMPUTE_TIMEOUT_MS} ms`),
            ),
          COMPUTE_TIMEOUT_MS,
        );
      }),
    ]);
  } finally {
    clearTimeout(limit);
  }
}

let latest: { snapshot: WorkerStatusSnapshot; at: number } | null = null;
let inFlight: Promise<WorkerStatusSnapshot> | null = null;

function freshSnapshot(): WorkerStatusSnapshot | null {
  return latest && Date.now() - latest.at < ROUND_MS ? latest.snapshot : null;
}

/** Compute, or join the computation already running. */
function refresh(): Promise<WorkerStatusSnapshot> {
  inFlight ??= computeWithinLimit()
    .then((snapshot) => {
      latest = { snapshot, at: Date.now() };
      return snapshot;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** The current status: the shared result while it is fresh. */
export async function getWorkerStatus(): Promise<WorkerStatusSnapshot> {
  return freshSnapshot() ?? refresh();
}

const subscribers = new Set<(snapshot: WorkerStatusSnapshot) => void>();
let timer: NodeJS.Timeout | null = null;
let roundRunning = false;

async function runRound(): Promise<void> {
  timer = null;
  roundRunning = true;
  try {
    const snapshot = await refresh();
    for (const deliver of subscribers) deliver(snapshot);
  } catch (error) {
    logger.error('worker status round failed:', error);
  } finally {
    roundRunning = false;
    if (subscribers.size > 0) scheduleRound(ROUND_MS);
  }
}

function scheduleRound(delay: number): void {
  timer = setTimeout(() => void runRound(), delay);
}

/** Start the loop unless a round is running or already scheduled. */
function ensureLoop(): void {
  if (roundRunning || timer) return;
  if (freshSnapshot()) scheduleRound(latest!.at + ROUND_MS - Date.now());
  else void runRound();
}

/**
 * The status now and after every round. The first subscriber starts the loop
 * and the last one to leave stops it. A subscriber counts from its first
 * `next()`: Yoga can drop an iterator it never read without calling
 * `return()`, and that one must not keep the loop alive.
 *
 * Not an `async function*`: a generator waiting for the next result runs its
 * cleanup only once that result arrives, so a closed tab would keep the loop
 * alive. A reader that falls behind gets only the newest result.
 */
export function subscribeWorkerStatus(): AsyncIterableIterator<WorkerStatusSnapshot> {
  type Result = IteratorResult<WorkerStatusSnapshot>;
  const DONE: Result = { done: true, value: undefined };

  let pending: WorkerStatusSnapshot | null = null;
  let waiting: Array<(result: Result) => void> = [];
  let started = false;
  let closed = false;

  const deliver = (snapshot: WorkerStatusSnapshot) => {
    const readers = waiting;
    waiting = [];
    if (readers.length === 0) pending = snapshot;
    for (const resolve of readers) resolve({ done: false, value: snapshot });
  };

  const close = () => {
    closed = true;
    pending = null;
    subscribers.delete(deliver);
    if (subscribers.size === 0 && timer) {
      clearTimeout(timer);
      timer = null;
    }
    for (const resolve of waiting) resolve(DONE);
    waiting = [];
  };

  const start = () => {
    started = true;
    pending = freshSnapshot();
    subscribers.add(deliver);
    ensureLoop();
  };

  return {
    [Symbol.asyncIterator]() {
      return this;
    },
    next() {
      if (closed) return Promise.resolve(DONE);
      if (!started) start();
      if (pending) {
        const value = pending;
        pending = null;
        return Promise.resolve({ done: false, value });
      }
      return new Promise((resolve) => waiting.push(resolve));
    },
    return() {
      close();
      return Promise.resolve(DONE);
    },
    throw(error) {
      close();
      return Promise.reject(error);
    },
  };
}
