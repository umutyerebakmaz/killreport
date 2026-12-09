import { describe, expect, it } from 'vitest';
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
});
