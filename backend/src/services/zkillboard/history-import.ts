/**
 * One character's zKillboard history import: take the character's lock, find
 * the months we are missing against zKillboard's stats, walk them newest
 * first page by page within a time budget, then compare the counts again.
 * The Rust counterpart, with the same rules, constants, Redis keys and
 * scripts, is `backend-rs/workers/worker-zkillboard/src/import.rs`; see the
 * spec, `docs/superpowers/specs/2026-11-29-zkillboard-history-import-design.md`.
 *
 * Redis holds the lock, the walked markers and the resume cursor. When a
 * Redis call fails the import still runs: the lock counts as taken and the
 * markers and cursor are neither read nor written, so only the guard against
 * walking the same months twice is lost, and a month cut by the budget
 * restarts at page 1.
 *
 * The budget bounds the spacer's wait too: a request whose slot would come
 * after the budget's end is not sent, and the message stops as if the budget
 * had run out. The first month page alone may wait past the budget, up to the
 * hard ceiling (`HARD_CEILING_MS`, 25 minutes from the start), so every
 * message that got its stats walks at least one page unless that page's slot
 * would come after the ceiling; then it stops the same way, with nothing
 * walked.
 */

import logger from '@services/logger';
import { getRabbitMQConfirmChannel } from '@services/rabbitmq';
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
/**
 * The character lock outlives a whole delivery: RabbitMQ's 30-minute
 * `consumer_timeout`, past the worst case (the 25-minute ceiling, then one page
 * and its save). A renewal cannot bring back a key that has already expired,
 * so the TTL itself must cover the stats wait and the first page's wait;
 * renewing only keeps it full.
 */
const LOCK_TTL_MS = 1_800_000;
const WALKED_TTL_S = 604_800;
const RESUME_TTL_S = 604_800;
/**
 * How long one message may walk before it hands the rest back to the queue:
 * under RabbitMQ's 30-minute `consumer_timeout`.
 */
export const BUDGET_MS = 20 * 60 * 1000;
/**
 * The latest the first page of a message may get its spacer slot, counted
 * from the start like the budget: past the budget, with room for one page and
 * its save under the 30-minute `consumer_timeout`.
 */
export const HARD_CEILING_MS = 25 * 60 * 1000;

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
   * count fewer kills or losses than zKillboard, in walk order: a resumed
   * month first, then newest first.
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

function resumeKey(characterId: number): string {
  return `zkillboard:resume:${characterId}`;
}

/** Where a month's walk stands: the slice, and the next page to fetch. */
interface Position {
  slice: Slice;
  page: number;
}

/** A month walked from the beginning. */
const START: Position = { slice: 'all', page: 1 };

/** A month a budget stop left unfinished, and where to go on. */
interface Cursor {
  month: YearMonth;
  at: Position;
}

/** `{YYYYMM}:{slice}:{page}`. */
function formatCursor({ month, at }: Cursor): string {
  return `${pad(month.year, 4)}${pad(month.month, 2)}:${at.slice}:${at.page}`;
}

function parseCursor(value: string): Cursor | null {
  const match = /^(\d{4})(\d{2}):(all|kills|losses):(\d+)$/.exec(value);
  if (!match) return null;
  const [year, month, page] = [match[1], match[2], match[4]].map(Number);
  if (month < 1 || month > 12 || page < 1 || page > MAX_PAGES) return null;
  return { month: { year, month }, at: { slice: match[3] as Slice, page } };
}

function sameMonth(a: YearMonth, b: YearMonth): boolean {
  return a.year === b.year && a.month === b.month;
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

/**
 * The cursor, when it names one of `months`. One that does not (the month is
 * no longer missing, or walked) or cannot be read is deleted. `null` when
 * Redis fails: the walk starts at page 1.
 */
async function takeCursor(
  characterId: number,
  months: YearMonth[],
): Promise<Cursor | null> {
  const key = resumeKey(characterId);
  let value: string | null;
  try {
    value = await redis.get(key);
  } catch (error) {
    logger.warn(
      `   ⚠️  ${key} not read, walking from page 1: ${message(error)}`,
    );
    return null;
  }
  if (value === null) return null;
  const cursor = parseCursor(value);
  if (cursor && months.some((m) => sameMonth(m, cursor.month))) return cursor;
  await deleteCursor(characterId);
  return null;
}

async function saveCursor(characterId: number, cursor: Cursor): Promise<void> {
  const key = resumeKey(characterId);
  try {
    await redis.set(key, formatCursor(cursor), 'EX', RESUME_TTL_S);
  } catch (error) {
    logger.warn(
      `   ⚠️  ${key} not set, the month restarts at page 1: ${message(error)}`,
    );
  }
}

async function deleteCursor(characterId: number): Promise<void> {
  const key = resumeKey(characterId);
  try {
    await redis.del(key);
  } catch (error) {
    logger.warn(`   ⚠️  ${key} not deleted: ${message(error)}`);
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
  | { kind: 'ended' }
  /** 100 full pages: zKillboard serves no more. */
  | { kind: 'capped' }
  /** The budget ran out before `page` was fetched. */
  | { kind: 'out-of-budget'; page: number };

/** The state of one message's walk. */
class Walk {
  readonly tally = emptyTally();
  /**
   * At least one page is walked however late the message starts, unless its
   * slot would come after the hard ceiling.
   */
  private fetched = false;

  constructor(
    private readonly characterId: number,
    /** The budget's end (epoch ms). */
    private readonly deadline: number,
    /** The hard ceiling (epoch ms): the latest the first page may get its slot. */
    private readonly ceiling: number,
    private readonly lock: Lock,
  ) {}

  private outOfBudget(): boolean {
    return this.fetched && Date.now() >= this.deadline;
  }

  private async slice(
    year: number,
    month: number,
    slice: Slice,
    first: number,
  ): Promise<SliceEnd> {
    for (let page = first; page <= MAX_PAGES; page++) {
      if (this.outOfBudget()) return { kind: 'out-of-budget', page };
      // The first page waits for its slot up to the hard ceiling, past the
      // budget; every later page only to the budget's end.
      const elements = await getCharacterMonthPage(
        this.characterId,
        year,
        month,
        slice,
        page,
        this.fetched ? this.deadline : this.ceiling,
      );
      if (elements === null) return { kind: 'out-of-budget', page };
      this.fetched = true;
      add(this.tally, await saveZkillPage(elements, new Date()));
      await renew(this.lock);
      if (elements.length < PAGE_SIZE) return { kind: 'ended' };
    }
    return { kind: 'capped' };
  }

  /**
   * Walk the month from `from` on. A position is where the budget stopped it
   * before it was complete; `null` when it is complete.
   */
  async month(
    year: number,
    month: number,
    from: Position,
  ): Promise<Position | null> {
    // A month over 20,000 killmails fills 100 pages of `all`, the most
    // zKillboard lists, so its kills and its losses are walked apart. A
    // cursor in `kills` or `losses` means `all` already hit that cap.
    const slices: Slice[] =
      from.slice === 'all'
        ? ['all', 'kills', 'losses']
        : from.slice === 'kills'
          ? ['kills', 'losses']
          : ['losses'];
    for (const [i, slice] of slices.entries()) {
      const end = await this.slice(year, month, slice, i === 0 ? from.page : 1);
      if (end.kind === 'out-of-budget') return { slice, page: end.page };
      if (end.kind === 'ended' && slice === 'all') return null;
      if (end.kind === 'capped' && slice !== 'all') {
        logger.warn(
          `   ⚠️  character ${this.characterId} ${pad(year, 4)}-${pad(month, 2)}: ${slice} also hit ${MAX_PAGES} pages, the rest is not listed`,
        );
      }
    }
    return null;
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
  if (result.kind === 'out-of-budget') await republish(characterId);
  return result;
}

/** Hand the rest back to the queue; a nack or a lost channel throws. */
async function republish(characterId: number): Promise<void> {
  const channel = await getRabbitMQConfirmChannel();
  try {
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
    await channel.waitForConfirms();
  } finally {
    // On a channel that has already died, close() rejects as well; letting
    // that through would replace the confirm error, which is the real cause.
    await channel.close().catch(() => {});
  }
}

async function walk(
  characterId: number,
  startedAt: number,
  lock: Lock,
): Promise<ImportResult> {
  const deadline = startedAt + BUDGET_MS;
  const stats = await getCharacterStats(characterId, deadline);
  // No slot for the stats within the budget: nothing walked, nothing to
  // resume; `importCharacterHistory` republishes.
  if (stats === null) return { kind: 'out-of-budget', months: 0 };
  // Back to the full TTL before the walk, as after every page. The TTL
  // already outlives a delivery, so this only keeps the margin.
  await renew(lock);
  if (stats.length === 0) return { kind: 'no-history' };
  const ours = await ourCounts(characterId);
  const missing = missingMonths(stats, ours);
  const skipped = await walked(characterId, missing);
  let months = missing.filter((m) => !skipped.has(monthKey(m.year, m.month)));
  // The month a budget stop cut goes first, from where it stopped; the rest
  // stay newest first.
  const resume = await takeCursor(characterId, months);
  if (resume) {
    months = [
      resume.month,
      ...months.filter((m) => !sameMonth(m, resume.month)),
    ];
  }

  const w = new Walk(characterId, deadline, startedAt + HARD_CEILING_MS, lock);
  const done: YearMonth[] = [];
  for (const m of months) {
    const resumed = resume !== null && sameMonth(m, resume.month);
    const at = await w.month(m.year, m.month, resumed ? resume.at : START);
    if (at !== null) {
      // Cut in the middle: the next message goes on from `at`.
      if (at.slice !== START.slice || at.page !== START.page) {
        await saveCursor(characterId, { month: m, at });
      }
      // `importCharacterHistory` republishes once the lock is released.
      return { kind: 'out-of-budget', months: done.length };
    }
    await markWalked(characterId, m);
    if (resumed) await deleteCursor(characterId);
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
