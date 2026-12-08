import { describe, expect, it } from 'vitest';
import { TTL_PER_SCHEMA_COORDINATE } from './cache';

describe('TTL_PER_SCHEMA_COORDINATE', () => {
  // useResponseCache skips a result whose TTL is 0, so these are never cached.
  it('never caches an intel analysis or a shared intel report', () => {
    expect(TTL_PER_SCHEMA_COORDINATE['Query.intelAnalysis']).toBe(0);
    expect(TTL_PER_SCHEMA_COORDINATE['Query.intelReport']).toBe(0);
  });
});
