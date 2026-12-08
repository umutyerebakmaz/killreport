import { utcTimestamp } from '@helpers/utc-timestamp';
import prismaWorker from '@services/prisma-worker';

/**
 * The R2Z2 stream's durable position: one `stream_cursors` row holding the
 * next sequence to read, and the rule for a file that is not there. Both are
 * the Rust worker's (`backend-rs/workers/worker-redisq/src/{cursor,stream}.rs`)
 * line for line, so the Node and Rust workers can take over from each other
 * without losing a killmail. Never run the two at once: they share the row.
 * See docs/superpowers/specs/2026-11-28-rust-redisq-design.md, §1–§2.
 */

/** This stream's row. */
export const STREAM = 'r2z2';
/** 404s in a row at the same number before sequence.json is asked. */
export const HEAD_EVERY = 10;
/** Skips in a row before jumping to the head. */
export const SKIPS = 10;

export async function loadCursor(): Promise<number | null> {
  const rows = await prismaWorker.$queryRaw<{ sequence: bigint }[]>`
    SELECT sequence FROM stream_cursors WHERE stream = ${STREAM}
  `;
  return rows.length === 0 ? null : Number(rows[0].sequence);
}

/** `now` is stored as UTC. */
export async function saveCursor(sequence: number, now: Date): Promise<void> {
  await prismaWorker.$executeRaw`
    INSERT INTO stream_cursors (stream, sequence, updated_at)
    VALUES (${STREAM}, ${sequence}::bigint, ${utcTimestamp(now)}::timestamp)
    ON CONFLICT (stream) DO UPDATE
    SET sequence = EXCLUDED.sequence, updated_at = EXCLUDED.updated_at
  `;
}

/** The run of misses so far. A found killmail resets it. */
export interface Gap {
  misses: number;
  skipped: number;
}

export type Step =
  | { kind: 'wait' }
  | { kind: 'skip'; next: number }
  | { kind: 'jump'; next: number };

export function emptyGap(): Gap {
  return { misses: 0, skipped: 0 };
}

/**
 * A 404 at our number; `true` when it is time to ask sequence.json and pass
 * the head to `onHead`, otherwise wait. Most 404s only mean nothing new yet,
 * and R2Z2 temporarily blocks an IP for excessive 404s or sequence.json
 * requests, so the head is asked once per `HEAD_EVERY` 404s — about a minute
 * at the 6 s idle wait. The count restarts here, so a sequence.json that
 * fails is not asked again on the very next 404.
 */
export function onNotFound(gap: Gap): boolean {
  gap.misses += 1;
  if (gap.misses < HEAD_EVERY) return false;
  gap.misses = 0;
  return true;
}

/**
 * The head after `HEAD_EVERY` 404s at `current`. A missing file may be a
 * gap, an expired file, or one not readable yet; a skipped number leaves no
 * trace, so it is skipped only when the head is ahead after that minute.
 * `SKIPS` skips in a row mean the saved number has fallen out of what R2Z2
 * keeps: jump to the head.
 */
export function onHead(gap: Gap, current: number, head: number): Step {
  if (head <= current) return { kind: 'wait' };
  gap.skipped += 1;
  if (gap.skipped === SKIPS) {
    gap.skipped = 0;
    return { kind: 'jump', next: head };
  }
  return { kind: 'skip', next: current + 1 };
}

/** A file was there: the misses are over. */
export function onFound(gap: Gap): void {
  gap.misses = 0;
  gap.skipped = 0;
}
