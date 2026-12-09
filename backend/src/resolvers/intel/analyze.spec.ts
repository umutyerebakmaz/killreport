import { describe, expect, it, vi } from 'vitest';

const { analyzeIntel } = vi.hoisted(() => ({ analyzeIntel: vi.fn() }));
vi.mock('@services/intel/intel.service', () => ({ analyzeIntel }));

import { IntelInputError } from '@utils/intel-parser';
import { analyzeOrReject } from './analyze';

describe('analyzeOrReject', () => {
  // Aliases (a0: intelAnalysis … a1: intelAnalysis …) would multiply one
  // request's cost past what the per-request rate limit accounts for.
  it('allows one intel analysis per request', async () => {
    analyzeIntel.mockResolvedValue({
      dscan: null,
      local: null,
      unrecognizedLines: 0,
    });
    const context = {};

    await analyzeOrReject('Ace Hog', context);

    await expect(analyzeOrReject('Ace Hog', context)).rejects.toMatchObject({
      extensions: { code: 'BAD_USER_INPUT' },
    });
    expect(analyzeIntel).toHaveBeenCalledTimes(1);
    await expect(analyzeOrReject('Ace Hog', {})).resolves.toBeTruthy();
  });

  it('turns a paste past the limits into BAD_USER_INPUT', async () => {
    analyzeIntel.mockRejectedValueOnce(new IntelInputError('too big'));

    await expect(analyzeOrReject('x', {})).rejects.toMatchObject({
      message: 'too big',
      extensions: { code: 'BAD_USER_INPUT' },
    });
  });
});
