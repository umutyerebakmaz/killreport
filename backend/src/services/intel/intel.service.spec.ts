import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { analyzeDscan, analyzeLocal } = vi.hoisted(() => ({
  analyzeDscan: vi.fn(),
  analyzeLocal: vi.fn(),
}));

vi.mock('./intel-dscan.service', () => ({ analyzeDscan }));
vi.mock('./intel-local.service', () => ({ analyzeLocal }));

import { analyzeIntel } from './intel.service';

const NOW = new Date('2026-12-08T12:00:00.000Z');
const fixture = (name: string) =>
  readFileSync(join(__dirname, '../../utils/__fixtures__', name), 'utf8');

const DSCAN = { total: 1 };
const LOCAL = { pilotCount: 1 };

beforeEach(() => {
  analyzeDscan.mockReset().mockResolvedValue(DSCAN);
  analyzeLocal.mockReset().mockResolvedValue(LOCAL);
});

describe('analyzeIntel', () => {
  it('returns only the d-scan half for a d-scan paste', async () => {
    const result = await analyzeIntel('626\tA\tVexor\t-', NOW);

    expect(result).toEqual({ dscan: DSCAN, local: null, unrecognizedLines: 0 });
    expect(analyzeLocal).not.toHaveBeenCalled();
  });

  it('returns only the local half for a local paste', async () => {
    const result = await analyzeIntel('Ace Hog\nKosler', NOW);

    expect(result).toEqual({ dscan: null, local: LOCAL, unrecognizedLines: 0 });
    expect(analyzeDscan).not.toHaveBeenCalled();
    expect(analyzeLocal).toHaveBeenCalledWith(
      ['Ace Hog', 'Kosler'],
      new Map(),
      NOW,
    );
  });

  it('passes matched pilots to both halves', async () => {
    await analyzeIntel(
      fixture('intel-dscan-spaces.txt') + '\n' + fixture('intel-local.txt'),
      NOW,
    );

    const [lines, pilots] = analyzeDscan.mock.calls[0];
    expect(lines).toHaveLength(53);
    expect(pilots[37]).toBe('Crystal Matilda');
    const [, shipsByPilot] = analyzeLocal.mock.calls[0];
    expect(shipsByPilot.get('Crystal Matilda')).toEqual([671]);
    expect(shipsByPilot.get('imminer1')).toEqual([11198]);
    expect(shipsByPilot.size).toBe(3);
  });

  it('counts unrecognized lines', async () => {
    const result = await analyzeIntel('!!\n<html>\nAce Hog', NOW);

    expect(result.unrecognizedLines).toBe(2);
  });

  it('returns both halves empty for an empty paste', async () => {
    expect(await analyzeIntel('', NOW)).toEqual({
      dscan: null,
      local: null,
      unrecognizedLines: 0,
    });
  });
});
