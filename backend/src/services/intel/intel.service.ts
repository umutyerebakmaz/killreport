import { parseIntel } from '@utils/intel-parser';
import { matchShipPilots } from '@utils/intel-pilot-match';
import { analyzeDscan } from './intel-dscan.service';
import { analyzeLocal } from './intel-local.service';
import type { IntelResult } from './types';

/**
 * The single entry point of an intel report: reads a pasted D-scan, Local
 * list or both, and analyses each half present. Stores nothing. Throws
 * `IntelInputError` for a paste past the size limits.
 */
export async function analyzeIntel(
  text: string,
  now: Date,
): Promise<IntelResult> {
  const parsed = parseIntel(text);
  const pilots = matchShipPilots(parsed.dscan, parsed.local);

  const shipsByPilot = new Map<string, number[]>();
  pilots.forEach((pilot, i) => {
    if (pilot === null) return;
    shipsByPilot.set(pilot, [
      ...(shipsByPilot.get(pilot) ?? []),
      parsed.dscan[i].typeId,
    ]);
  });

  const [dscan, local] = await Promise.all([
    parsed.dscan.length > 0 ? analyzeDscan(parsed.dscan, pilots) : null,
    parsed.local.length > 0
      ? analyzeLocal(parsed.local, shipsByPilot, now)
      : null,
  ]);

  return { dscan, local, unrecognizedLines: parsed.unrecognized };
}
