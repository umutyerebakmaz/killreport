import { describe, expect, it } from 'vitest';

import {
  fleetChartHeight,
  fleetChartOption,
  teamOfSeries,
} from './fleetChartOption';

const row = (name: string, counts: number[]) => ({
  name,
  counts,
  total: counts.reduce((a, b) => a + b, 0),
  hulls: counts.map(() => []),
});

type Series = {
  id: string;
  data: unknown[];
  xAxisIndex?: number;
  label?: { position?: string; formatter?: unknown };
};
const series = (option: ReturnType<typeof fleetChartOption>) =>
  option.series as Series[];

describe('fleetChartOption', () => {
  const two = {
    classes: [row('Heavy Assault Cruiser', [10, 4]), row('Logistics', [3, 0])],
    max: 10,
    teamPilots: [13, 4],
  };

  it('draws two teams as a butterfly: A to the left, the classes, B to the right', () => {
    const option = fleetChartOption(two);
    const [a, names, b] = series(option);
    expect(a).toMatchObject({ id: 'team-0', xAxisIndex: 0, data: [10, 3] });
    expect(a.label?.position).toBe('left');
    expect(names.id).toBe('classes');
    expect(b).toMatchObject({ id: 'team-1', xAxisIndex: 2, data: [4, 0] });
    expect(b.label?.position).toBe('right');
    // Team A's axis runs right to left, so its bars grow out of the middle.
    expect((option.xAxis as { inverse?: boolean }[])[0].inverse).toBe(true);
  });

  it('names the classes in the middle column', () => {
    const [, names] = series(fleetChartOption(two));
    const format = names.label?.formatter as (p: {
      dataIndex: number;
    }) => string;
    expect([0, 1].map((dataIndex) => format({ dataIndex }))).toEqual([
      'Heavy Assault Cruiser',
      'Logistics',
    ]);
  });

  it('draws three or more teams as grouped bars on one axis', () => {
    const option = fleetChartOption({
      classes: [row('Logistics', [3, 1, 2])],
      max: 3,
      teamPilots: [3, 1, 2],
    });
    expect(series(option).map((s) => [s.id, s.data])).toEqual([
      ['team-0', [3]],
      ['team-1', [1]],
      ['team-2', [2]],
    ]);
    expect((option.yAxis as { data: string[] }).data).toEqual(['Logistics']);
  });

  it('reads the team back from a series id, and nothing from the names', () => {
    expect(teamOfSeries('team-2')).toBe(2);
    expect(teamOfSeries('classes')).toBeNull();
    expect(teamOfSeries(undefined)).toBeNull();
  });

  it('gives grouped bars more room per class than the butterfly', () => {
    expect(fleetChartHeight(5, 3)).toBeGreaterThan(fleetChartHeight(5, 2));
  });
});

describe('fleetChartOption on a narrow screen', () => {
  it('stands two teams side by side, where the names would not fit between them', () => {
    const option = fleetChartOption(
      {
        classes: [row('Logistics', [3, 1])],
        max: 3,
        teamPilots: [3, 1],
      },
      400,
    );
    expect(series(option).map((s) => s.id)).toEqual(['team-0', 'team-1']);
    expect(fleetChartHeight(5, 2, 400)).toBeGreaterThan(fleetChartHeight(5, 2));
  });
});
