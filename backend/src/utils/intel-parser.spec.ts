import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { IntelInputError, parseIntel } from './intel-parser';

const fixture = (name: string) =>
  readFileSync(join(__dirname, '__fixtures__', name), 'utf8');

const AU = 149_597_870_700;

describe('parseIntel', () => {
  it('parses the sample d-scan', () => {
    const result = parseIntel(fixture('intel-dscan.txt'));
    expect(result.dscan).toHaveLength(53);
    expect(result.dscan.filter((d) => d.distanceMeters === null)).toHaveLength(
      9,
    );
    expect(result.dscan.filter((d) => d.typeId === 95630)).toHaveLength(10);
    expect(result.dscan[0]).toMatchObject({
      typeId: 73790,
      name: '我是小萌新',
    });
    expect(result.local).toHaveLength(0);
    expect(result.unrecognized).toBe(0);
  });

  it('reads the ship name when columns are split by two or more spaces', () => {
    const result = parseIntel(fixture('intel-dscan-spaces.txt'));
    expect(result.dscan[37].name).toBe('俄洛巴斯级* - Crystal Matilda');
  });

  it('leaves the name null when columns are split by single spaces', () => {
    expect(parseIntel('626 Some Name Vexor 12 km').dscan[0]).toEqual({
      typeId: 626,
      name: null,
      distanceMeters: 12000,
    });
  });

  it('parses distances', () => {
    const distance = (line: string) => parseIntel(line).dscan[0].distanceMeters;
    expect(distance('1 a b 26.963 km')).toBe(26_963_000);
    expect(distance('1 a b 26,963 km')).toBe(26_963_000);
    expect(distance('1 a b 125 km')).toBe(125_000);
    expect(distance('1 a b 6.549 m')).toBe(6549);
    expect(distance('1 a b 2,5 AU')).toBeCloseTo(2.5 * AU);
    expect(distance('1 a b 2.5 AU')).toBeCloseTo(2.5 * AU);
  });

  it('parses the sample local', () => {
    const result = parseIntel(fixture('intel-local.txt'));
    expect(result.local).toHaveLength(230);
    expect(result.local[0]).toBe('41401');
    expect(result.dscan).toHaveLength(0);
  });

  it('parses a mixed paste', () => {
    const result = parseIntel(
      fixture('intel-dscan.txt') + '\n' + fixture('intel-local.txt'),
    );
    expect(result.dscan).toHaveLength(53);
    expect(result.local).toHaveLength(230);
  });

  it('handles CRLF and trailing spaces', () => {
    const result = parseIntel('626\tA\tVexor\t-\r\nAce Hog  \r\n');
    expect(result.dscan).toHaveLength(1);
    expect(result.local).toEqual(['Ace Hog']);
  });

  it('drops repeated local names', () => {
    expect(parseIntel('Ace Hog\nAce Hog\n').local).toEqual(['Ace Hog']);
  });

  it('counts lines it cannot read', () => {
    const result = parseIntel('!!\n<html>\nAce Hog');
    expect(result.unrecognized).toBe(2);
    expect(result.local).toEqual(['Ace Hog']);
  });

  it('ignores empty lines', () => {
    expect(parseIntel('\n\n  \n')).toEqual({
      dscan: [],
      local: [],
      unrecognized: 0,
    });
  });

  it('rejects input past the limits', () => {
    expect(() => parseIntel('x'.repeat(200_001))).toThrow(IntelInputError);
    expect(() =>
      parseIntel(Array(2001).fill('626\tA\tVexor\t-').join('\n')),
    ).toThrow(IntelInputError);
    expect(() =>
      parseIntel(
        Array.from({ length: 1501 }, (_, i) => `Pilot ${i}`).join('\n'),
      ),
    ).toThrow(IntelInputError);
  });
});
