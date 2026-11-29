/**
 * zKillboard's public API for the history import: one month page of a
 * character's killmails, and the character's per-month statistics. Plain
 * HTTP, not ESI; the spacer paces it. The Rust counterpart is
 * `backend-rs/workers/worker-zkillboard/src/zkill.rs`.
 *
 * `getCharacterKillmailsFromZKill` in `../zkillboard.ts` is a different,
 * older walk (every page of the whole history) used by `sync:character`.
 */

import { waitForZkillSlot } from './spacer';

export const ZKILL_BASE_URL = 'https://zkillboard.com/api';
export const ZKILL_USER_AGENT =
  'Killreport - github.com/umutyerebakmaz/killreport';
const TIMEOUT_MS = 30_000;

/** Every killmail of the month, or only its kills or its losses. */
export type Slice = 'all' | 'kills' | 'losses';

export interface MonthStats {
  year: number;
  month: number;
  shipsDestroyed: number;
  shipsLost: number;
}

/**
 * zKillboard throttled us (403, 429, or a 302 to `blocked.json`). Shaped as
 * `{ response: { status: 429 } }` so `handleWorkerError` waits 60 s and
 * requeues without burning an attempt (`workers/worker-error.ts`).
 */
export class ZkillThrottledError extends Error {
  readonly response = { status: 429 };

  constructor(url: string) {
    super(`zKillboard throttled ${url}`);
    this.name = 'ZkillThrottledError';
  }
}

const SEGMENT: Record<Slice, string> = {
  all: '',
  kills: 'kills/',
  losses: 'losses/',
};

/**
 * One spaced GET, or `null` (nothing sent) when its slot would come after
 * `deadline` (epoch ms). Redirects are never followed here.
 */
async function send(url: string, deadline?: number): Promise<Response | null> {
  if (!(await waitForZkillSlot(deadline))) return null;
  const response = await fetch(url, {
    headers: {
      'User-Agent': ZKILL_USER_AGENT,
      'Accept-Encoding': 'gzip',
    },
    redirect: 'manual',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const blocked =
    response.status === 302 &&
    (response.headers.get('location') ?? '').includes('blocked.json');
  if (response.status === 403 || response.status === 429 || blocked) {
    throw new ZkillThrottledError(url);
  }
  return response;
}

async function body(response: Response, url: string): Promise<unknown> {
  if (!response.ok) {
    throw new Error(`${url}: ${response.status}`);
  }
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${url}: body is not JSON`);
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * The character's months with kills or losses; empty when zKillboard has no
 * `months` for it. zKillboard answers this path with a 302 to `.../kills/`,
 * which is followed once. `null` when the spacer would wait past `deadline`
 * for either request.
 */
export async function getCharacterStats(
  characterId: number,
  deadline?: number,
): Promise<MonthStats[] | null> {
  const url = `${ZKILL_BASE_URL}/stats/characterID/${characterId}/`;
  let response = await send(url, deadline);
  if (response === null) return null;
  if (response.status === 302) {
    const location = response.headers.get('location');
    if (!location) throw new Error(`${url}: 302 without Location`);
    response = await send(new URL(location, url).toString(), deadline);
    if (response === null) return null;
  }
  const value = await body(response, url);
  if (!isObject(value)) throw new Error(`${url}: body is not an object`);
  if ('error' in value) {
    throw new Error(`${url}: zKillboard error: ${JSON.stringify(value.error)}`);
  }
  const months = value.months ?? {};
  if (!isObject(months)) throw new Error(`${url}: stats shape`);
  return Object.keys(months)
    .sort()
    .map((key) => {
      const m = months[key];
      // An absent count is zero; a present one must be an integer, as the
      // Rust worker's `i64` with `#[serde(default)]`.
      const count = (v: unknown) => (v === undefined ? 0 : v);
      const destroyed = isObject(m) ? count(m.shipsDestroyed) : undefined;
      const lost = isObject(m) ? count(m.shipsLost) : undefined;
      if (
        !isObject(m) ||
        !Number.isInteger(m.year) ||
        !Number.isInteger(m.month) ||
        !Number.isInteger(destroyed) ||
        !Number.isInteger(lost)
      ) {
        throw new Error(`${url}: stats shape`);
      }
      return {
        year: m.year as number,
        month: m.month as number,
        shipsDestroyed: destroyed as number,
        shipsLost: lost as number,
      };
    });
}

/**
 * One page (up to 200 killmails) of a character's month. `null` when the
 * spacer would wait past `deadline`.
 */
export async function getCharacterMonthPage(
  characterId: number,
  year: number,
  month: number,
  slice: Slice,
  page: number,
  deadline?: number,
): Promise<unknown[] | null> {
  const url = `${ZKILL_BASE_URL}/characterID/${characterId}/${SEGMENT[slice]}year/${year}/month/${month}/page/${page}/`;
  const response = await send(url, deadline);
  if (response === null) return null;
  const value = await body(response, url);
  if (Array.isArray(value)) return value;
  if (isObject(value) && 'error' in value) {
    throw new Error(`${url}: zKillboard error: ${JSON.stringify(value.error)}`);
  }
  throw new Error(`${url}: body is not an array`);
}
