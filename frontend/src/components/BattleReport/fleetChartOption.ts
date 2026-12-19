import type { EChartsOption } from 'echarts';

import type { FleetClass } from '@/utils/battleReport';

import { TEAM_HEX } from './teamColors';

/** The page's colours, resolved: ECharts draws on a canvas and reads no CSS. */
const MUTED = '#a3a3a3';
const FONT = 'Roboto Condensed, ui-sans-serif, system-ui, sans-serif';

/** A class's row: the bar, and the room around it. */
const BUTTERFLY_ROW = 34;
const GROUPED_BAR = 12;
const GROUPED_GAP = 22;

/**
 * Two teams face each other only where the middle column can hold a class
 * name: below this width they stand side by side, as three teams do.
 */
export const BUTTERFLY_MIN_WIDTH = 640;

const isButterfly = (teams: number, width: number) =>
  teams === 2 && width >= BUTTERFLY_MIN_WIDTH;

/** The chart's height for `rows` classes and `teams` teams at `width`, in px. */
export function fleetChartHeight(
  rows: number,
  teams: number,
  width = BUTTERFLY_MIN_WIDTH,
): number {
  const perRow = isButterfly(teams, width)
    ? BUTTERFLY_ROW
    : teams * GROUPED_BAR + GROUPED_GAP;
  return 16 + rows * perRow;
}

const SERIES_PREFIX = 'team-';

/** The team a bar series draws, from its id; null for anything else. */
export function teamOfSeries(id: string | undefined): number | null {
  if (!id?.startsWith(SERIES_PREFIX)) return null;
  return Number(id.slice(SERIES_PREFIX.length));
}

/**
 * Moves slide the bars to their new length (200ms ease-out, as the team rows
 * move). The series ids stay the same across renders, so ECharts animates the
 * change rather than redrawing.
 */
const MOTION = {
  animationDuration: 300,
  animationDurationUpdate: 200,
  animationEasingUpdate: 'cubicOut',
} as const;

const valueLabel = (position: 'left' | 'right') => ({
  show: true,
  position,
  color: MUTED,
  fontFamily: FONT,
  fontSize: 12,
  // A zero bar says nothing; the class's row already shows it is empty.
  formatter: ({ value }: { value: unknown }) => (value ? String(value) : ''),
});

const teamBar = (team: number, counts: number[]) => ({
  id: `${SERIES_PREFIX}${team}`,
  type: 'bar' as const,
  data: counts,
  itemStyle: { color: TEAM_HEX[team] },
  // The tooltip is the page's own; a hovered bar keeps its colour.
  emphasis: { disabled: true },
});

/**
 * The fleet composition as an ECharts option, one bar per team and class on a
 * shared scale, coloured by team only. Two teams face each other as a
 * butterfly: team A's bars grow left out of the middle, team B's right, the
 * class names between them, so a row reads as a match-up. Three or four
 * teams cannot face each other, so they stand side by side in each class on
 * one axis, and so do two on a narrow screen, where the middle column could
 * not hold the names. Every bar is flat, as the site draws them. No tooltip
 * of its own: the tab draws one from the hovered bar's series and row.
 */
export function fleetChartOption(
  {
    classes,
    max,
    teamPilots,
  }: {
    classes: FleetClass[];
    max: number;
    teamPilots: number[];
  },
  width = BUTTERFLY_MIN_WIDTH,
): EChartsOption {
  const names = classes.map((row) => row.name);
  const counts = (team: number) => classes.map((row) => row.counts[team]);
  // Room past the longest bar for its number.
  const reach = max * 1.15;
  const common = {
    ...MOTION,
    textStyle: { fontFamily: FONT },
    tooltip: { show: false },
  };

  if (isButterfly(teamPilots.length, width)) {
    const categories = (gridIndex: number) => ({
      gridIndex,
      type: 'category' as const,
      inverse: true,
      data: names,
      show: false,
    });
    return {
      ...common,
      grid: [
        { left: 8, right: '60%', top: 8, bottom: 8 },
        { left: '40%', right: '40%', top: 8, bottom: 8 },
        { left: '60%', right: 8, top: 8, bottom: 8 },
      ],
      xAxis: [
        { gridIndex: 0, type: 'value', max: reach, inverse: true, show: false },
        { gridIndex: 1, type: 'value', min: 0, max: 1, show: false },
        { gridIndex: 2, type: 'value', max: reach, show: false },
      ],
      yAxis: [categories(0), categories(1), categories(2)],
      series: [
        {
          ...teamBar(0, counts(0)),
          xAxisIndex: 0,
          yAxisIndex: 0,
          barWidth: 14,
          label: valueLabel('left'),
        },
        {
          // The class names, centred between the teams: a bar as wide as
          // the middle column, invisible, with its name inside it.
          id: 'classes',
          type: 'bar',
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: names.map(() => 1),
          barWidth: '100%',
          silent: true,
          itemStyle: { color: 'transparent' },
          label: {
            show: true,
            position: 'inside',
            color: MUTED,
            fontFamily: FONT,
            fontSize: 13,
            overflow: 'truncate',
            formatter: ({ dataIndex }: { dataIndex: number }) =>
              names[dataIndex],
          },
        },
        {
          ...teamBar(1, counts(1)),
          xAxisIndex: 2,
          yAxisIndex: 2,
          barWidth: 14,
          label: valueLabel('right'),
        },
      ],
    } as EChartsOption;
  }

  return {
    ...common,
    grid: { left: 8, right: 32, top: 8, bottom: 8, containLabel: true },
    xAxis: { type: 'value', max: reach, show: false },
    yAxis: {
      type: 'category',
      inverse: true,
      data: names,
      axisTick: { show: false },
      axisLine: { show: false },
      axisLabel: { color: MUTED, fontFamily: FONT, fontSize: 13, margin: 16 },
    },
    series: teamPilots.map((_, team) => ({
      ...teamBar(team, counts(team)),
      barWidth: 10,
      barGap: '20%',
      label: valueLabel('right'),
    })),
  } as EChartsOption;
}
