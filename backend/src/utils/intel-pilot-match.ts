import type { DscanLine } from './intel-parser';

/** Shorter names (`yy9`) match too much free text to be worth a guess. */
const MIN_NAME_LENGTH = 4;
const WORD_CHAR = /[A-Za-z0-9]/;

function isBoundary(char: string | undefined): boolean {
  return char === undefined || !WORD_CHAR.test(char);
}

function containsWord(text: string, word: string): boolean {
  for (
    let at = text.indexOf(word);
    at !== -1;
    at = text.indexOf(word, at + 1)
  ) {
    if (isBoundary(text[at - 1]) && isBoundary(text[at + word.length])) {
      return true;
    }
  }
  return false;
}

/**
 * Guesses the pilot of each D-scan ship from its name. EVE names a new ship
 * `<class> - <pilot>`, and many pilots keep their name in it, so a local name
 * found in a ship name, case-sensitive and on a word boundary, is a likely
 * pilot. The longest matching name wins. A hint, not a fact: ship names are
 * free text.
 *
 * Returns one entry per line, in the same order.
 */
export function matchShipPilots(
  lines: DscanLine[],
  localNames: string[],
): (string | null)[] {
  const candidates = localNames
    .filter((name) => name.length >= MIN_NAME_LENGTH)
    .sort((a, b) => b.length - a.length);

  return lines.map((line) => {
    const shipName = line.name;
    if (shipName === null) return null;
    return candidates.find((name) => containsWord(shipName, name)) ?? null;
  });
}
