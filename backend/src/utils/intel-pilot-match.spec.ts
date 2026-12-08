import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DscanLine, parseIntel } from './intel-parser';
import { matchShipPilots } from './intel-pilot-match';

const fixture = (name: string) =>
  readFileSync(join(__dirname, '__fixtures__', name), 'utf8');

const ship = (name: string | null): DscanLine => ({
  typeId: 1,
  name,
  distanceMeters: null,
});

describe('matchShipPilots', () => {
  it('matches the samples', () => {
    const { dscan } = parseIntel(fixture('intel-dscan-spaces.txt'));
    const { local } = parseIntel(fixture('intel-local.txt'));
    const pilots = matchShipPilots(dscan, local);

    expect(pilots).toHaveLength(dscan.length);
    const matched = Object.fromEntries(
      pilots.flatMap((pilot, i) => (pilot === null ? [] : [[i, pilot]])),
    );
    expect(matched).toEqual({
      37: 'Crystal Matilda',
      19: 'imminer1',
      30: 'Ahulamumu',
    });
  });

  it('skips names shorter than four characters', () => {
    expect(matchShipPilots([ship('yy9 boat')], ['yy9'])).toEqual([null]);
  });

  it('requires a word boundary', () => {
    expect(matchShipPilots([ship('Koslerian')], ['Kosler'])).toEqual([null]);
    expect(matchShipPilots([ship('x - Kosler')], ['Kosler'])).toEqual([
      'Kosler',
    ]);
  });

  it('prefers the longest name', () => {
    expect(
      matchShipPilots(
        [ship('Raven - ckBo3H9k Eto')],
        ['ckBo3H9k', 'ckBo3H9k Eto'],
      ),
    ).toEqual(['ckBo3H9k Eto']);
  });

  it('is case-sensitive', () => {
    expect(matchShipPilots([ship('kosler')], ['Kosler'])).toEqual([null]);
  });

  it('returns nulls when the name column is unknown', () => {
    expect(matchShipPilots([ship(null)], ['Kosler'])).toEqual([null]);
  });
});
