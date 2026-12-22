import { describe, expect, it } from 'vitest';
import {
  deserializeRanges,
  parseRanges,
  rangesHash,
  serializeRanges,
} from './ranges';

const SYSTEM = 30004798;
const at = (time: string) => `2026-12-08T${time}:00.000Z`;
const range = (start: string, end: string, systemId = SYSTEM) => ({
  systemId,
  start: at(start),
  end: at(end),
});

describe('parseRanges', () => {
  it('merges overlapping ranges in one system', () => {
    const ranges = parseRanges([
      range('13:00', '14:00'),
      range('13:30', '15:00'),
    ]);

    expect(serializeRanges(ranges)).toEqual([range('13:00', '15:00')]);
  });

  it('merges ranges that touch end to start', () => {
    const ranges = parseRanges([
      range('13:00', '14:00'),
      range('14:00', '15:00'),
    ]);

    expect(ranges).toHaveLength(1);
  });

  it('keeps the same system at separate times apart', () => {
    const ranges = parseRanges([
      range('14:00', '15:00'),
      range('12:00', '13:00'),
    ]);

    expect(serializeRanges(ranges)).toEqual([
      range('14:00', '15:00'),
      range('12:00', '13:00'),
    ]);
  });

  it('keeps the ranges in the order they were added', () => {
    const ranges = parseRanges([
      range('14:00', '15:00'),
      range('13:00', '13:30', 30004799),
      range('12:00', '12:30', 30004799),
      range('12:00', '12:30'),
    ]);

    expect(serializeRanges(ranges)).toEqual([
      range('14:00', '15:00'),
      range('13:00', '13:30', 30004799),
      range('12:00', '12:30', 30004799),
      range('12:00', '12:30'),
    ]);
  });

  it('puts a merged range where the first of its ranges was added', () => {
    const ranges = parseRanges([
      range('13:30', '15:00'),
      range('12:00', '13:00', 30004799),
      range('13:00', '14:00'),
    ]);

    expect(serializeRanges(ranges)).toEqual([
      range('13:00', '15:00'),
      range('12:00', '13:00', 30004799),
    ]);
  });

  // The cached raw data holds its per-range totals by position, so two orders
  // must never share a cache entry.
  it('hashes the same ranges in another order differently', () => {
    const a = [range('12:00', '13:00', 30004799), range('14:00', '15:00')];

    expect(rangesHash(parseRanges(a))).not.toBe(
      rangesHash(parseRanges([...a].reverse())),
    );
  });

  it('hashes ranges that merge into the same one equally', () => {
    const overlapping = [range('13:00', '14:00'), range('13:30', '15:00')];

    expect(rangesHash(parseRanges(overlapping))).toBe(
      rangesHash(parseRanges([range('13:00', '15:00')])),
    );
    expect(rangesHash(parseRanges(overlapping))).toMatch(/^[0-9a-f]{64}$/);
  });

  it('hashes seconds with and without milliseconds equally', () => {
    const plain = [
      {
        systemId: SYSTEM,
        start: '2026-12-08T12:00:00Z',
        end: '2026-12-08T13:00:00Z',
      },
    ];
    const millis = [
      {
        systemId: SYSTEM,
        start: '2026-12-08T12:00:00.000Z',
        end: '2026-12-08T13:00:00.000Z',
      },
    ];
    expect(rangesHash(parseRanges(plain))).toBe(
      rangesHash(parseRanges(millis)),
    );
  });
  it('hashes different ranges differently', () => {
    expect(rangesHash(parseRanges([range('12:00', '13:00')]))).not.toBe(
      rangesHash(parseRanges([range('12:00', '13:01')])),
    );
  });

  it('accepts ten ranges', () => {
    expect(() =>
      parseRanges(
        Array.from({ length: 10 }, (_, i) =>
          range('01:00', '02:00', 30000001 + i),
        ),
      ),
    ).not.toThrow();
  });

  it('accepts one 13-hour window across eight systems: the window counts, not the sum', () => {
    expect(() =>
      parseRanges(
        Array.from({ length: 8 }, (_, i) => ({
          systemId: 30000001 + i,
          start: '2026-12-09T10:00:00Z',
          end: '2026-12-09T23:00:00Z',
        })),
      ),
    ).not.toThrow();
  });

  it('accepts exactly 24 hours', () => {
    expect(() =>
      parseRanges([
        {
          systemId: SYSTEM,
          start: '2026-12-08T00:00:00Z',
          end: '2026-12-09T00:00:00Z',
        },
      ]),
    ).not.toThrow();
  });

  it('accepts 24 hours whose last minute is included whole', () => {
    expect(() =>
      parseRanges([
        {
          systemId: SYSTEM,
          start: '2026-12-08T00:00:00Z',
          end: '2026-12-09T00:00:59.999Z',
        },
      ]),
    ).not.toThrow();
  });

  describe('rejects', () => {
    const badInput = (input: Parameters<typeof parseRanges>[0]) => {
      try {
        parseRanges(input);
      } catch (error) {
        return error as { extensions?: { code?: string } };
      }
      throw new Error('expected parseRanges to throw');
    };

    it.each([
      ['no ranges', []],
      [
        'eleven ranges',
        Array.from({ length: 11 }, (_, i) =>
          range('01:00', '02:00', 30000001 + i),
        ),
      ],
      [
        'two short ranges more than 24 hours apart',
        [
          {
            systemId: SYSTEM,
            start: '2026-12-08T00:00:00Z',
            end: '2026-12-08T01:00:00Z',
          },
          {
            systemId: SYSTEM + 1,
            start: '2026-12-08T23:30:00Z',
            end: '2026-12-09T00:01:00Z',
          },
        ],
      ],
      ['start equal to end', [range('13:00', '13:00')]],
      ['start after end', [range('14:00', '13:00')]],
      [
        'a time without Z',
        [{ systemId: SYSTEM, start: '2026-12-08T12:00', end: at('13:00') }],
      ],
      [
        'a time with an offset',
        [
          {
            systemId: SYSTEM,
            start: '2026-12-08T12:00:00+03:00',
            end: at('13:00'),
          },
        ],
      ],
      [
        'an impossible calendar date',
        [
          {
            systemId: SYSTEM,
            start: '2026-02-30T12:00:00Z',
            end: '2026-03-03T12:00:00Z',
          },
        ],
      ],
      ['a non-integer system id', [range('12:00', '13:00', 1.5)]],
      ['a non-positive system id', [range('12:00', '13:00', 0)]],
      [
        'an invalid date',
        [{ systemId: SYSTEM, start: '2026-13-45T12:00:00Z', end: at('13:00') }],
      ],
      [
        '24 hours and one minute merged',
        [
          {
            systemId: SYSTEM,
            start: '2026-12-08T00:00:00Z',
            end: '2026-12-08T20:00:00Z',
          },
          {
            systemId: SYSTEM,
            start: '2026-12-08T19:00:00Z',
            end: '2026-12-09T00:01:00Z',
          },
        ],
      ],
    ])('%s', (_name, input) => {
      expect(badInput(input).extensions?.code).toBe('BAD_USER_INPUT');
    });
  });
});

describe('serializeRanges / deserializeRanges', () => {
  it('round-trips', () => {
    const ranges = parseRanges([range('12:00', '13:00')]);

    expect(deserializeRanges(serializeRanges(ranges))).toEqual(ranges);
  });

  it('keeps the saved order', () => {
    const saved = [range('14:00', '15:00'), range('12:00', '13:00', 30004799)];

    expect(serializeRanges(deserializeRanges(saved))).toEqual(saved);
  });
});
