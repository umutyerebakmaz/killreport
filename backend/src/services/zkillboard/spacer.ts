/**
 * The pause between two zKillboard requests, shared by every process that
 * talks to it, Node and Rust alike: one Redis key holds the next allowed
 * moment. The Rust counterpart is
 * `backend-rs/workers/worker-zkillboard/src/spacer.rs`.
 */

import logger from '@services/logger';
import redis from '@services/redis';

/** The key every process contends on. */
export const SPACER_KEY = 'zkillboard:api:next';
/** zKillboard's spacing (root `CLAUDE.md`). */
export const GAP_MS = 10_000;
/** Wait when the key has no usable TTL left (expired or gone between calls). */
const FALLBACK_WAIT_MS = 50;

/** The two commands the spacer needs, so tests can hand in a fake. */
export interface SpacerRedis {
  set(
    key: string,
    value: string,
    px: 'PX',
    ms: number,
    nx: 'NX',
  ): Promise<string | null>;
  pttl(key: string): Promise<number>;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Whether a wait of `ms` from now would end after `deadline` (epoch ms). */
function endsAfter(deadline: number | undefined, ms: number): boolean {
  return deadline !== undefined && Date.now() + ms > deadline;
}

/**
 * A wait function: it resolves `true` when the caller may send its request,
 * and books the next slot `gapMs` later. Given a `deadline` (epoch ms), it
 * resolves `false` rather than wait past it: no slot was taken and no
 * request may go. A slot that is free at once is taken even when the
 * deadline has already passed. With no Redis, or when a Redis call fails, it
 * spaces within this process only.
 */
export function createSpacer(
  client: SpacerRedis | null,
  gapMs: number,
  key: string = SPACER_KEY,
): (deadline?: number) => Promise<boolean> {
  const token = `${process.pid}-${process.hrtime.bigint()}`;
  /** The earliest the next request may go, for the local fallback. */
  let localNext = 0;

  async function waitRedis(
    c: SpacerRedis,
    deadline: number | undefined,
  ): Promise<boolean> {
    for (;;) {
      if ((await c.set(key, token, 'PX', gapMs, 'NX')) !== null) return true;
      const ttl = await c.pttl(key);
      const wait = ttl > 0 ? ttl : FALLBACK_WAIT_MS;
      if (endsAfter(deadline, wait)) return false;
      await sleep(wait);
    }
  }

  async function waitLocal(deadline: number | undefined): Promise<boolean> {
    for (;;) {
      const now = Date.now();
      if (localNext <= now) {
        localNext = now + gapMs;
        return true;
      }
      const wait = localNext - now;
      if (endsAfter(deadline, wait)) return false;
      await sleep(wait);
    }
  }

  return async (deadline?: number) => {
    if (client) {
      try {
        return await waitRedis(client, deadline);
      } catch (error) {
        logger.warn(
          `zKillboard spacer: Redis failed, spacing locally: ${(error as Error)?.message ?? error}`,
        );
      }
    }
    return waitLocal(deadline);
  };
}

/** The production spacer: the shared Redis key, 10 seconds apart. */
export const waitForZkillSlot = createSpacer(
  redis as unknown as SpacerRedis,
  GAP_MS,
);
