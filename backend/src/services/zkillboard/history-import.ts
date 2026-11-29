/**
 * One character's zKillboard history import: take the character's lock, find
 * the months we are missing against zKillboard's stats, walk them newest
 * first page by page within a time budget, then compare the counts again.
 * The Rust counterpart, with the same rules, constants, Redis keys and
 * scripts, is `backend-rs/workers/worker-zkillboard/src/import.rs`; see the
 * spec, `docs/superpowers/specs/2026-11-29-zkillboard-history-import-design.md`.
 *
 * Redis holds the lock and the walked markers. When a Redis call fails the
 * import still runs: the lock counts as taken and the markers are neither
 * read nor written, so only the guard against walking the same months twice
 * is lost.
 */

import logger from '@services/logger';
import { getRabbitMQChannel } from '@services/rabbitmq';
import redis from '@services/redis';
import {
  getCharacterMonthPage,
  getCharacterStats,
  type MonthStats,
  type Slice,
} from './client';
import { missingMonths, monthKey, ourCounts, type YearMonth } from './months';
import { emptyTally, type PageTally, saveZkillPage } from './page';

export const QUEUE_NAME = 'zkillboard_character_queue';
/** `source` of the republished message. */
const SOURCE = 'worker-zkillboard';
/** A login's history is bulk work: below anything interactive. */
const REPUBLISH_PRIORITY = 1;
/** zKillboard's page size, and the most pages it serves for one listing. */
const PAGE_SIZE = 200;
const MAX_PAGES = 100;
const LOCK_TTL_MS = 600_000;
const WALKED_TTL_S = 604_800;
/**
 * How long one message may walk before it hands the rest back to the queue:
 * under RabbitMQ's 30-minute `consumer_timeout`.
 */
export const BUDGET_MS = 20 * 60 * 1000;

const RENEW =
  "if redis.call('GET', KEYS[1]) == ARGV[1] then " +
  "return redis.call('PEXPIRE', KEYS[1], ARGV[2]) else return 0 end";
const RELEASE =
  "if redis.call('GET', KEYS[1]) == ARGV[1] then " +
  "return redis.call('DEL', KEYS[1]) else return 0 end";

/** What one import came to. */
export type ImportResult =
  /** Another import of the same character holds the lock. */
  | { kind: 'locked' }
  /** zKillboard lists no months for the character, or the ID is not one. */
  | { kind: 'no-history' }
  /**
   * Every missing month was walked. `short` are the walked months that still
   * count fewer kills or losses than zKillboard, newest first.
   */
  | { kind: 'done'; months: number; tally: PageTally; short: YearMonth[] }
  /** The budget ran out; the character was republished. */
  | { kind: 'out-of-budget'; months: number };

function message(error: unknown): string {
  return String((error as Error)?.message ?? error);
}

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

function lockKey(characterId: number): string {
  return `zkillboard:import:${characterId}`;
}

function walkedKey(characterId: number, { year, month }: YearMonth): string {
  return `zkillboard:walked:${characterId}:${pad(year, 4)}${pad(month, 2)}`;
}

let nextToken = 0;
/** Unique per lock taken: the process, the moment, and a counter. */
function token(): string {
  return `${process.pid}-${process.hrtime.bigint()}-${nextToken++}`;
}

/** The character's lock. `held` is false when taking it failed: unlocked. */
interface Lock {
  key: string;
  token: string;
  held: boolean;
}

/** `null` when another import holds it. */
async function acquire(characterId: number): Promise<Lock | null> {
  const lock = { key: lockKey(characterId), token: token(), held: true };
  try {
    const set = await redis.set(lock.key, lock.token, 'PX', LOCK_TTL_MS, 'NX');
    return set === null ? null : lock;
  } catch (error) {
    logger.warn(
      `   ⚠️  Redis failed, importing character ${characterId} without a lock: ${message(error)}`,
    );
    return { ...lock, held: false };
  }
}

async function renew(lock: Lock): Promise<void> {
  if (!lock.held) return;
  try {
    const renewed = await redis.eval(
      RENEW,
      1,
      lock.key,
      lock.token,
      LOCK_TTL_MS,
    );
    if (renewed !== 1) {
      logger.warn(`   ⚠️  ${lock.key} expired before it was renewed`);
    }
  } catch (error) {
    logger.warn(`   ⚠️  ${lock.key} not renewed: ${message(error)}`);
  }
}

async function release(lock: Lock): Promise<void> {
  if (!lock.held) return;
  try {
    await redis.eval(RELEASE, 1, lock.key, lock.token);
  } catch (error) {
    logger.warn(
      `   ⚠️  ${lock.key} not released, it expires on its own: ${message(error)}`,
    );
  }
}

/**
 * The months among `months` with a walked marker; empty when Redis fails, so
 * every missing month is walked.
 */
async function walked(
  characterId: number,
  months: YearMonth[],
): Promise<Set<string>> {
  if (months.length === 0) return new Set();
  try {
    const marks = await redis.mget(
      ...months.map((m) => walkedKey(characterId, m)),
    );
    return new Set(
      months
        .filter((_, i) => marks[i] !== null && marks[i] !== undefined)
        .map((m) => monthKey(m.year, m.month)),
    );
  } catch (error) {
    logger.warn(
      `   ⚠️  walked markers not read, walking every missing month: ${message(error)}`,
    );
    return new Set();
  }
}

async function markWalked(
  characterId: number,
  month: YearMonth,
): Promise<void> {
  const key = walkedKey(characterId, month);
  try {
    await redis.set(key, '1', 'EX', WALKED_TTL_S);
  } catch (error) {
    logger.warn(`   ⚠️  ${key} not set: ${message(error)}`);
  }
}

function add(total: PageTally, page: PageTally): void {
  total.saved += page.saved;
  total.stored += page.stored;
  total.deferred += page.deferred;
  total.invalid += page.invalid;
  total.queuedEntities += page.queuedEntities;
}

/** How one walk of a slice ended. */
type SliceEnd =
  /** An empty or short page: the slice is complete. */
  | 'ended'
  /** 100 full pages: zKillboard serves no more. */
  | 'capped'
  | 'out-of-budget';

/** The state of one message's walk. */
class Walk {
  readonly tally = emptyTally();
  /** At least one page is always walked, however late the message starts. */
  private fetched = false;

  constructor(
    private readonly characterId: number,
    private readonly startedAt: number,
    private readonly lock: Lock,
  ) {}

  private outOfBudget(): boolean {
    return this.fetched && Date.now() - this.startedAt >= BUDGET_MS;
  }

  private async slice(
    year: number,
    month: number,
    slice: Slice,
  ): Promise<SliceEnd> {
    for (let page = 1; page <= MAX_PAGES; page++) {
      if (this.outOfBudget()) return 'out-of-budget';
      const elements = await getCharacterMonthPage(
        this.characterId,
        year,
        month,
        slice,
        page,
      );
      this.fetched = true;
      add(this.tally, await saveZkillPage(elements, new Date()));
      await renew(this.lock);
      if (elements.length < PAGE_SIZE) return 'ended';
    }
    return 'capped';
  }

  /** `false` when the budget ran out before the month was complete. */
  async month(year: number, month: number): Promise<boolean> {
    const all = await this.slice(year, month, 'all');
    if (all === 'ended') return true;
    if (all === 'out-of-budget') return false;
    // Over 20,000 killmails: zKillboard lists no further, so the kills and
    // the losses are walked apart.
    for (const slice of ['kills', 'losses'] as const) {
      const end = await this.slice(year, month, slice);
      if (end === 'out-of-budget') return false;
      if (end === 'capped') {
        logger.warn(
          `   ⚠️  character ${this.characterId} ${pad(year, 4)}-${pad(month, 2)}: ${slice} also hit ${MAX_PAGES} pages, the rest is not listed`,
        );
      }
    }
    return true;
  }
}

/**
 * Import the character's missing months. `startedAt` (epoch ms) is when the
 * message's budget began.
 */
export async function importCharacterHistory(
  characterId: number,
  startedAt: number,
): Promise<ImportResult> {
  if (!Number.isInteger(characterId) || characterId <= 0) {
    logger.warn(`   ⚠️  ${characterId} is not a character ID`);
    return { kind: 'no-history' };
  }
  const lock = await acquire(characterId);
  if (!lock) return { kind: 'locked' };
  let result: ImportResult;
  try {
    result = await walk(characterId, startedAt, lock);
  } finally {
    // Released before the republish: the continuation can be delivered, to
    // this process or another, at once, and it must find the lock free
    // rather than be acked as locked.
    await release(lock);
  }
  if (result.kind === 'out-of-budget') {
    const channel = await getRabbitMQChannel();
    channel.sendToQueue(
      QUEUE_NAME,
      Buffer.from(
        JSON.stringify({
          entityId: characterId,
          queuedAt: new Date().toISOString(),
          source: SOURCE,
        }),
      ),
      { persistent: true, priority: REPUBLISH_PRIORITY },
    );
  }
  return result;
}

async function walk(
  characterId: number,
  startedAt: number,
  lock: Lock,
): Promise<ImportResult> {
  const stats = await getCharacterStats(characterId);
  if (stats.length === 0) return { kind: 'no-history' };
  const ours = await ourCounts(characterId);
  const missing = missingMonths(stats, ours);
  const skipped = await walked(characterId, missing);
  const months = missing.filter((m) => !skipped.has(monthKey(m.year, m.month)));

  const w = new Walk(characterId, startedAt, lock);
  const done: YearMonth[] = [];
  for (const m of months) {
    if (!(await w.month(m.year, m.month))) {
      // `importCharacterHistory` republishes once the lock is released.
      return { kind: 'out-of-budget', months: done.length };
    }
    await markWalked(characterId, m);
    done.push(m);
  }

  const short = await verify(characterId, stats, done);
  return { kind: 'done', months: done.length, tally: w.tally, short };
}

/**
 * Count the walked months again and log them against zKillboard's numbers;
 * the ones still short are returned and logged as warnings.
 */
async function verify(
  characterId: number,
  stats: MonthStats[],
  walkedMonths: YearMonth[],
): Promise<YearMonth[]> {
  if (walkedMonths.length === 0) return [];
  const ours = await ourCounts(characterId);
  const zkill = new Map(stats.map((s) => [monthKey(s.year, s.month), s]));
  const short: YearMonth[] = [];
  for (const m of walkedMonths) {
    const key = monthKey(m.year, m.month);
    const destroyed = zkill.get(key)?.shipsDestroyed ?? 0;
    const lost = zkill.get(key)?.shipsLost ?? 0;
    const kills = ours.get(key)?.kills ?? 0;
    const losses = ours.get(key)?.losses ?? 0;
    const line = `${pad(m.year, 4)}${pad(m.month, 2)} | zkill ${destroyed}/${lost} | ours ${kills}/${losses}`;
    if (kills < destroyed || losses < lost) {
      logger.warn(`   ⚠️  character ${characterId} ${line} short`);
      short.push(m);
    } else {
      logger.info(`   character ${characterId} ${line}`);
    }
  }
  return short;
}

/**
 * The character of a queue message: a login publishes
 * `{userId, characterId, characterName, queuedAt}`, the republish
 * `{entityId, queuedAt, source}`. Every other field is ignored; `users` is
 * never read. A body with neither throws, down the shared failure path.
 */
export function parseCharacterId(body: Buffer): number {
  const parsed = JSON.parse(body.toString()) as {
    characterId?: unknown;
    entityId?: unknown;
  };
  const id = parsed?.characterId ?? parsed?.entityId;
  if (typeof id !== 'number' || !Number.isInteger(id)) {
    throw new Error('message has no characterId or entityId');
  }
  return id;
}

/** What the worker logs for one import, after its `[n]` counter. */
export function describeImport(
  characterId: number,
  result: ImportResult,
): string {
  switch (result.kind) {
    case 'locked':
      return ` character ${characterId} (another import holds the lock)`;
    case 'no-history':
      return ` character ${characterId} (no zKillboard history)`;
    case 'done': {
      const t = result.tally;
      return ` character ${characterId}: ${result.months} month(s) walked, ${t.saved} saved, ${t.stored} stored, ${t.deferred} deferred, ${t.invalid} invalid, ${result.short.length} still short`;
    }
    case 'out-of-budget':
      return ` character ${characterId}: ${result.months} month(s) walked, budget spent, requeued`;
  }
}
