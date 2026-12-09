import { beforeEach, describe, expect, it, vi } from 'vitest';

const { redis } = vi.hoisted(() => ({
  redis: { get: vi.fn(), setex: vi.fn() },
}));

vi.mock('@services/redis', () => ({ default: redis, redis }));

import { loadIntelReport, saveIntelReport } from './intel-share.service';
import type { IntelResult } from './types';

const NOW = new Date('2026-12-08T12:00:00.000Z');
const RESULT: IntelResult = { dscan: null, local: null, unrecognizedLines: 2 };

beforeEach(() => {
  redis.get.mockReset();
  redis.setex.mockReset();
});

describe('saveIntelReport', () => {
  it('saves with the chosen ttl', async () => {
    const report = await saveIntelReport(RESULT, 'ONE_HOUR', NOW);

    expect(report.id).toMatch(/^[0-9A-Za-z]{10}$/);
    expect(report.createdAt).toBe('2026-12-08T12:00:00.000Z');
    expect(report.expiresAt).toBe('2026-12-08T13:00:00.000Z');
    expect(report.result).toEqual(RESULT);
    const [key, ttl, value] = redis.setex.mock.calls[0];
    expect(key).toBe(`intel:report:${report.id}`);
    expect(ttl).toBe(3600);
    expect(JSON.parse(value)).toEqual(report);
  });

  it('defaults are applied by the caller', async () => {
    await saveIntelReport(RESULT, 'ONE_DAY', NOW);
    await saveIntelReport(RESULT, 'ONE_WEEK', NOW);

    expect(redis.setex.mock.calls.map((call) => call[1])).toEqual([
      86400, 604800,
    ]);
  });

  it('gives every report its own id', async () => {
    const a = await saveIntelReport(RESULT, 'ONE_HOUR', NOW);
    const b = await saveIntelReport(RESULT, 'ONE_HOUR', NOW);

    expect(a.id).not.toBe(b.id);
  });
});

describe('loadIntelReport', () => {
  it('loads a saved report', async () => {
    const saved = {
      id: 'Xk3p9Qa1b2',
      createdAt: '2026-12-08T12:00:00.000Z',
      expiresAt: '2026-12-09T12:00:00.000Z',
      result: RESULT,
    };
    redis.get.mockResolvedValueOnce(JSON.stringify(saved));

    expect(await loadIntelReport('Xk3p9Qa1b2')).toEqual(saved);
    expect(redis.get).toHaveBeenCalledWith('intel:report:Xk3p9Qa1b2');
  });

  it('returns null for a missing or malformed id', async () => {
    redis.get.mockResolvedValueOnce(null);
    expect(await loadIntelReport('Xk3p9Qa1b2')).toBeNull();

    expect(await loadIntelReport('../x')).toBeNull();
    expect(await loadIntelReport('*')).toBeNull();
    expect(redis.get).toHaveBeenCalledTimes(1);
  });
});
