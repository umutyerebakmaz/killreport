import { describe, expect, it, vi } from 'vitest';

// The real config validates the environment and exits when EVE_* is missing, as in CI.
vi.mock('@config/config', () => ({
  config: { redis: { url: 'redis://localhost:6379' } },
}));

import { TTL_PER_SCHEMA_COORDINATE } from './cache';

describe('TTL_PER_SCHEMA_COORDINATE', () => {
  // useResponseCache skips a result whose TTL is 0, so these are never cached.
  it('never caches an intel analysis or a shared intel report', () => {
    expect(TTL_PER_SCHEMA_COORDINATE['Query.intelAnalysis']).toBe(0);
    expect(TTL_PER_SCHEMA_COORDINATE['Query.intelReport']).toBe(0);
  });

  // The service caches flags in Redis; while Intel is in development the
  // response cache stays off for every Intel query.
  it('never caches character flags in the response cache', () => {
    expect(TTL_PER_SCHEMA_COORDINATE['Query.characterFlags']).toBe(0);
  });

  // The backfill settles a kill's value days after it is saved.
  it('holds a killmail page for five minutes, like the killmail list', () => {
    expect(TTL_PER_SCHEMA_COORDINATE['Query.killmail']).toBe(300_000);
  });

  // Login required; the raw battle data cache already holds what it reads.
  it('never caches a battle report preview in the response cache', () => {
    expect(TTL_PER_SCHEMA_COORDINATE['Query.battleReportPreview']).toBe(0);
  });

  // The status service already shares one result for five seconds.
  it('never caches the worker status in the response cache', () => {
    expect(TTL_PER_SCHEMA_COORDINATE['Query.workerStatus']).toBe(0);
  });
});
