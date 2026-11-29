import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * zKillboard's month pages and per-month stats. Mirrors
 * `backend-rs/workers/worker-zkillboard/tests/zkill_client.rs`.
 */

vi.mock('@config/config', () => ({
  config: { redis: { url: 'redis://unused' } },
}));
const { waitForZkillSlot } = vi.hoisted(() => ({
  waitForZkillSlot: vi.fn(async (_deadline?: number) => true),
}));
vi.mock('./spacer', () => ({ waitForZkillSlot }));

import { getCharacterMonthPage, getCharacterStats } from './client';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

const BASE = 'https://zkillboard.com/api';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function redirect(location: string): Response {
  return new Response(null, { status: 302, headers: { Location: location } });
}

/** The shape `handleWorkerError` reads as a throttle (`worker-error.ts`). */
function isThrottle(error: unknown): boolean {
  return (
    (error as { response?: { status?: number } })?.response?.status === 429
  );
}

async function failure(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected a failure');
}

beforeEach(() => {
  fetchMock.mockReset();
  waitForZkillSlot.mockReset();
  waitForZkillSlot.mockResolvedValue(true);
});

describe('zKillboard client', () => {
  it('month_page_builds_path', async () => {
    fetchMock.mockResolvedValueOnce(json([{ killmail_id: 1 }]));

    const page = await getCharacterMonthPage(7, 2015, 3, 'losses', 2);

    expect(page).toHaveLength(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE}/characterID/7/losses/year/2015/month/3/page/2/`);
    expect(init.headers['User-Agent']).toBe(
      'Killreport - github.com/umutyerebakmaz/killreport',
    );
    expect(init.headers['Accept-Encoding']).toBe('gzip');
    expect(init.redirect).toBe('manual');
  });

  it('month_page_slice_paths', async () => {
    fetchMock.mockImplementation(async () => json([]));

    await getCharacterMonthPage(7, 2015, 3, 'all', 1);
    await getCharacterMonthPage(7, 2015, 3, 'kills', 1);

    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      `${BASE}/characterID/7/year/2015/month/3/page/1/`,
      `${BASE}/characterID/7/kills/year/2015/month/3/page/1/`,
    ]);
  });

  it('stats_reads_months', async () => {
    fetchMock.mockResolvedValueOnce(
      json({
        months: {
          '201503': { year: 2015, month: 3, shipsDestroyed: 4, shipsLost: 2 },
        },
      }),
    );
    fetchMock.mockResolvedValueOnce(json({}));

    expect(await getCharacterStats(7)).toEqual([
      { year: 2015, month: 3, shipsDestroyed: 4, shipsLost: 2 },
    ]);
    expect(await getCharacterStats(8)).toEqual([]);
    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE}/stats/characterID/7/`);
  });

  it('stats_follows_one_redirect', async () => {
    fetchMock.mockResolvedValueOnce(
      redirect('/api/stats/characterID/7/kills/'),
    );
    fetchMock.mockResolvedValueOnce(
      json({
        months: {
          '201503': { year: 2015, month: 3, shipsDestroyed: 1, shipsLost: 0 },
        },
      }),
    );

    expect(await getCharacterStats(7)).toHaveLength(1);
    expect(fetchMock.mock.calls[1][0]).toBe(
      `${BASE}/stats/characterID/7/kills/`,
    );
  });

  it('month_page_does_not_follow_redirects', async () => {
    fetchMock.mockResolvedValueOnce(redirect('/elsewhere/'));

    const error = await failure(getCharacterMonthPage(7, 2015, 3, 'all', 1));

    expect(isThrottle(error)).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('error_body_is_failure', async () => {
    fetchMock.mockResolvedValueOnce(
      json({ error: 'page value > 100 not allowed' }),
    );

    const error = await failure(getCharacterMonthPage(7, 2015, 3, 'all', 101));

    expect(isThrottle(error)).toBe(false);
    expect(String((error as Error).message)).toMatch(/zKillboard error/);
  });

  it('throttles_are_429', async () => {
    for (const response of [
      () => new Response(null, { status: 403 }),
      () => new Response(null, { status: 429 }),
      () => redirect('/api/blocked.json'),
    ]) {
      fetchMock.mockReset();
      fetchMock.mockImplementation(async () => response());

      const page = await failure(getCharacterMonthPage(7, 2015, 3, 'all', 1));
      expect(isThrottle(page)).toBe(true);
      const stats = await failure(getCharacterStats(7));
      expect(isThrottle(stats)).toBe(true);
    }
  });

  it('server_error_and_bad_json_fail', async () => {
    for (const response of [
      () => new Response('down', { status: 503 }),
      () => new Response('<html>oops</html>', { status: 200 }),
      () => json({ x: 1 }),
    ]) {
      fetchMock.mockReset();
      fetchMock.mockImplementation(async () => response());

      const error = await failure(getCharacterMonthPage(7, 2015, 3, 'all', 1));
      expect(error).toBeInstanceOf(Error);
      expect(isThrottle(error)).toBe(false);
    }
  });

  it('stats_error_body_is_failure', async () => {
    for (const body of [{ error: 'something broke' }, []]) {
      fetchMock.mockReset();
      fetchMock.mockResolvedValueOnce(json(body));

      const error = await failure(getCharacterStats(7));
      expect(error).toBeInstanceOf(Error);
      expect(isThrottle(error)).toBe(false);
    }
  });

  it('wait_past_deadline_sends_nothing', async () => {
    waitForZkillSlot.mockResolvedValue(false);
    const deadline = Date.now() + 100;

    expect(
      await getCharacterMonthPage(7, 2015, 3, 'all', 1, deadline),
    ).toBeNull();
    expect(await getCharacterStats(7, deadline)).toBeNull();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(waitForZkillSlot.mock.calls).toEqual([[deadline], [deadline]]);
  });

  it('stats_counts_must_be_integers', async () => {
    for (const counts of [
      { shipsDestroyed: 1.5, shipsLost: 0 },
      { shipsDestroyed: 1, shipsLost: '2' },
      { shipsDestroyed: null },
    ]) {
      fetchMock.mockReset();
      fetchMock.mockResolvedValueOnce(
        json({ months: { '201503': { year: 2015, month: 3, ...counts } } }),
      );

      const error = await failure(getCharacterStats(7));
      expect(String((error as Error).message)).toMatch(/stats shape/);
      expect(isThrottle(error)).toBe(false);
    }
    // Absent counts are zero, as serde's default.
    fetchMock.mockResolvedValueOnce(
      json({ months: { '201503': { year: 2015, month: 3 } } }),
    );
    expect(await getCharacterStats(7)).toEqual([
      { year: 2015, month: 3, shipsDestroyed: 0, shipsLost: 0 },
    ]);
  });
});
