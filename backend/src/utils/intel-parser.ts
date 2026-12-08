/**
 * Splits a pasted EVE text into D-scan lines and Local pilot names.
 *
 * Every line is classified on its own, so a paste that mixes a D-scan with a
 * Local list works. A D-scan line is trusted only at its two ends: the leading
 * type ID and the trailing distance. The name in between is free text in any
 * language, so it is read only when the columns are split by a tab or by two
 * or more spaces; otherwise it is null.
 */

export interface DscanLine {
  typeId: number;
  name: string | null;
  /** null for `-`, which means the object is off grid. */
  distanceMeters: number | null;
}

export interface ParsedIntel {
  dscan: DscanLine[];
  /** In paste order, without repeats. */
  local: string[];
  unrecognized: number;
}

export class IntelInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'IntelInputError';
  }
}

export const INTEL_LIMITS = {
  maxBytes: 200_000,
  maxDscanLines: 2000,
  maxLocalNames: 1500,
} as const;

const AU_METERS = 149_597_870_700;
const DSCAN_LINE = /^(\d+)\s+.*\s+(-|[\d.,]+\s*(?:m|km|AU))$/;
const LOCAL_NAME = /^[A-Za-z0-9 '.-]{3,37}$/;
const COLUMN_SPLIT = /\t|\s{2,}/;

/**
 * EVE shows m and km as whole numbers, so `.` and `,` there are thousands
 * separators (`26.963 km` is 26 963 km). In AU they are the decimal point.
 */
function parseDistance(raw: string): number | null {
  if (raw === '-') return null;
  const match = /^([\d.,]+)\s*(m|km|AU)$/.exec(raw);
  if (!match) return null;
  const [, value, unit] = match;
  if (unit === 'AU') return Number(value.replace(',', '.')) * AU_METERS;
  const whole = Number(value.replace(/[.,]/g, ''));
  return unit === 'km' ? whole * 1000 : whole;
}

function readName(line: string): string | null {
  const columns = line.split(COLUMN_SPLIT);
  if (columns.length < 4) return null;
  const name = columns[1].trim();
  return name === '' ? null : name;
}

export function parseIntel(text: string): ParsedIntel {
  if (Buffer.byteLength(text, 'utf8') > INTEL_LIMITS.maxBytes) {
    throw new IntelInputError(
      `The text is larger than ${INTEL_LIMITS.maxBytes / 1000} KB.`,
    );
  }

  const dscan: DscanLine[] = [];
  const local = new Set<string>();
  let unrecognized = 0;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === '') continue;

    const dscanMatch = DSCAN_LINE.exec(line);
    if (dscanMatch) {
      dscan.push({
        typeId: Number(dscanMatch[1]),
        name: readName(line),
        distanceMeters: parseDistance(dscanMatch[2]),
      });
    } else if (LOCAL_NAME.test(line)) {
      local.add(line);
    } else {
      unrecognized++;
    }
  }

  if (dscan.length > INTEL_LIMITS.maxDscanLines) {
    throw new IntelInputError(
      `A D-scan can have at most ${INTEL_LIMITS.maxDscanLines} lines.`,
    );
  }
  if (local.size > INTEL_LIMITS.maxLocalNames) {
    throw new IntelInputError(
      `A Local list can have at most ${INTEL_LIMITS.maxLocalNames} names.`,
    );
  }

  return { dscan, local: [...local], unrecognized };
}
