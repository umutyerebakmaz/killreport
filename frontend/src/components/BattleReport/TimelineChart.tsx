'use client';

import type { EChartsType } from 'echarts';
import dynamic from 'next/dynamic';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import {
  formatDamage,
  isoToUtcTime,
  lossIconSize,
  teamLetter,
  UNKNOWN_SHIP,
} from '@/utils/battleReport';
import { eveImageUrl, servedSize } from '@/utils/eveImageUrl';
import { formatISK } from '@/utils/formatISK';
import { getShipTier, type ShipTier } from '@/utils/shipTier';
import { SHIP_TIER_ICONS } from '@/components/ShipTierBadge/ShipTierBadge';
import { TIER_CORNER_VAR } from '@/components/ShipTierCorner/ShipTierCorner';

import SecurityStatus from '@/components/SecurityStatus/SecurityStatus';
import EveImage from '@/components/ui/EveImage';

import ShipImage, {
  type ShipImageType,
} from '@/components/ShipImage/ShipImage';
import { TEAM_HEX } from './teamColors';

// ECharts cannot render on the server; the growth charts load it the same way.
const ReactECharts = dynamic(() => import('echarts-for-react'), { ssr: false });

export interface TimelineChartLoss {
  killmailId: number;
  /** ms since the epoch, UTC. */
  at: number;
  team: number;
  pilot: string;
  /** The pilot, for the portrait; null for a structure. */
  characterId: number | null;
  corporation: { id: number; name: string } | null;
  alliance: { id: number; name: string } | null;
  hull: (ShipImageType & { group?: string | null }) | null;
  system: string;
  security: number | null;
  value: number;
  damageTaken: number;
}

/**
 * The page's own colours, resolved: ECharts draws on a canvas and reads no
 * CSS. popover is the ground of everything that floats over the page.
 */
const INK = '#f3f4f6';
const MUTED = '#a3a3a3';
const POPOVER = '#212121';
const ORANGE = '#fb923c';
/** text-isk (--color-isk). */
const ISK = '#e7b815';
const GRID_LINE = 'rgba(255,255,255,0.06)';
const FONT = 'Roboto Condensed, ui-sans-serif, system-ui, sans-serif';

/**
 * A hull's render, as the killmail row draws it: sharper than the type icon,
 * which the server serves no larger than 64px. Asked for at the display's
 * pixel density, at least 2x for the canvas, so it stays crisp on retina.
 */
const pixelRatio = () =>
  typeof window === 'undefined' ? 2 : Math.max(2, window.devicePixelRatio);
const hullUrl = (id: number, size: number, ratio = pixelRatio()) =>
  eveImageUrl({ kind: 'ship', id, size, fetch: servedSize(size * ratio) });

const hhmm = (ms: number) =>
  isoToUtcTime(new Date(ms).toISOString()).slice(0, 5);
const hhmmss = (ms: number) => isoToUtcTime(new Date(ms).toISOString());

/**
 * One loss, read top to bottom: when and where in a strip marked with the
 * team's colour, then who (the pilot, their corporation and alliance), then
 * what (the hull with its tier corner), and what it tanked beside the ISK
 * lost, one step above the rest (text-sm on text-xs), where the eye ends.
 * Our own component rather than ECharts' HTML string, so it is built from the
 * page's parts like any other popover.
 */
function LossTooltip({ loss }: { loss: TimelineChartLoss }) {
  return (
    <div className="float w-60 text-xs shadow-none">
      <div className="flex items-center justify-between gap-2 px-2.5 py-1 border-b border-white/10 bg-white/[0.04] text-ink-faint tabular-nums">
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="size-2"
            style={{ backgroundColor: TEAM_HEX[loss.team] }}
          />
          Team {teamLetter(loss.team)} · {hhmmss(loss.at)}
        </span>
        {/* Orange with its security status, as every system on the site. */}
        <span className="flex items-baseline min-w-0 gap-1.5">
          <span className="text-orange-400 truncate">{loss.system}</span>
          <SecurityStatus securityStatus={loss.security} size="inherit" />
        </span>
      </div>
      {/* Aligned to the top: stretched to the three lines beside it, the
          portrait stopped being square. */}
      <div className="flex items-start gap-2.5 px-2.5 pt-2.5">
        {loss.characterId !== null ? (
          <EveImage
            kind="character"
            id={loss.characterId}
            name={loss.pilot}
            size={40}
            className="size-10 shrink-0"
          />
        ) : (
          <div className="size-10 shrink-0 bg-white/5" />
        )}
        <div className="min-w-0 space-y-0.5 leading-tight">
          <div className="truncate text-ink-muted">{loss.pilot}</div>
          {loss.corporation && (
            <Entity
              kind="corporation"
              id={loss.corporation.id}
              name={loss.corporation.name}
            />
          )}
          {loss.alliance && (
            <Entity
              kind="alliance"
              id={loss.alliance.id}
              name={loss.alliance.name}
            />
          )}
        </div>
      </div>
      <div className="flex items-center gap-2.5 px-2.5 py-2.5">
        <ShipImage shipType={loss.hull} size={40} />
        <div className="min-w-0 leading-tight">
          <div className="truncate text-orange-400">
            {loss.hull?.name ?? UNKNOWN_SHIP}
          </div>
          {loss.hull?.group && (
            <div className="truncate text-ink-faint">{loss.hull.group}</div>
          )}
        </div>
      </div>
      <div className="flex items-baseline justify-between gap-2 px-2.5 py-2 text-sm border-t border-white/10 tabular-nums">
        <span className="text-ink-faint">
          {formatDamage(loss.damageTaken)} tanked
        </span>
        <span className="text-destroyed">{formatISK(loss.value)}</span>
      </div>
    </div>
  );
}

/** A corporation or alliance: its 16px logo, then its name. */
function Entity({
  kind,
  id,
  name,
}: {
  kind: 'corporation' | 'alliance';
  id: number;
  name: string;
}) {
  return (
    <div className="flex items-center gap-1.5 min-w-0">
      <EveImage
        kind={kind}
        id={id}
        name={name}
        size={16}
        className="size-4 shrink-0"
      />
      <span className="truncate text-ink-faint">{name}</span>
    </div>
  );
}

/**
 * A tier's corner colour, resolved from the same CSS variable the corner's
 * class reads, with the value it had when this was written as a fallback for
 * a page whose stylesheet has not loaded the variable.
 */
const FALLBACK: Record<string, string> = {
  '--color-tier-faction-line': '#1fb35f',
  '--color-tier-t2': '#db7c28',
  '--color-tier-t3': '#c00f0c',
  '--color-amber-800': '#973c00',
  '--color-tier-unknown': '#52525b',
};
/**
 * Any CSS colour as rgb() for the chart. Tailwind v4 writes its palette in
 * oklch(), which ECharts' renderer does not parse: read as is, amber-800 —
 * every Tech I corner — drew nothing. The browser paints the colour onto one
 * pixel and the pixel is read back in sRGB, whatever notation it came in.
 */
function toRgb(color: string): string | null {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
  return a === 0 ? null : `rgb(${r},${g},${b})`;
}

const tierColors = new Map<string, string>();
function tierColor(tier: ShipTier): string {
  const variable = TIER_CORNER_VAR[tier];
  let color = tierColors.get(variable);
  if (!color) {
    const value =
      typeof document === 'undefined'
        ? ''
        : getComputedStyle(document.documentElement)
            .getPropertyValue(variable)
            .trim();
    color = (value && toRgb(value)) || FALLBACK[variable];
    tierColors.set(variable, color);
  }
  return color;
}

/** A 1px line fading from the tier colour at the corner, as ShipTierCorner. */
const fade = (color: string, horizontal: boolean) => ({
  type: 'linear',
  x: 0,
  y: 0,
  x2: horizontal ? 1 : 0,
  y2: horizontal ? 0 : 1,
  colorStops: [
    { offset: 0, color },
    { offset: 1, color: 'rgba(0,0,0,0)' },
  ],
});

/**
 * One loss on its lane: the hull's icon on the tile ground, its tier corner,
 * the tier icon at 3/8 of the tile as on the killmail row, and a ring that
 * shows only while the loss is highlighted, in that same tier colour.
 */
export function drawLoss(
  loss: TimelineChartLoss,
  api: {
    value: (dimension: number) => number;
    coord: (point: number[]) => number[];
  },
) {
  const size = lossIconSize(loss.hull?.id);
  const [cx, cy] = api.coord([api.value(0), api.value(1)]);
  const x = cx - size / 2;
  const y = cy - size / 2;
  const tier = getShipTier(loss.hull);
  const tierIcon = SHIP_TIER_ICONS[tier];
  const color = tierColor(tier);
  const badge = Math.round((size * 3) / 8);
  const children: object[] = [
    {
      type: 'rect',
      shape: { x, y, width: size, height: size },
      style: { fill: 'rgba(255,255,255,0.05)' },
    },
  ];
  if (loss.hull)
    children.push(
      {
        type: 'image',
        style: {
          image: hullUrl(loss.hull.id, size, pixelRatio()),
          x,
          y,
          width: size,
          height: size,
        },
      },
      {
        type: 'rect',
        shape: { x, y, width: size, height: 1 },
        style: { fill: fade(color, true) },
      },
      {
        type: 'rect',
        shape: { x, y, width: 1, height: size },
        style: { fill: fade(color, false) },
      },
    );
  // A missing hull is ShipImage's question-mark tile, with no tier corner.
  else
    children.push({
      type: 'text',
      style: {
        text: '?',
        x: cx,
        y: cy,
        align: 'center',
        verticalAlign: 'middle',
        fill: MUTED,
        font: `${Math.round(size / 2)}px ${FONT}`,
      },
    });
  if (tierIcon)
    children.push({
      type: 'image',
      style: {
        image: tierIcon.src,
        x,
        y,
        width: badge,
        height: badge,
      },
    });
  children.push({
    type: 'rect',
    shape: { x: x - 1, y: y - 1, width: size + 2, height: size + 2 },
    style: { fill: 'none', stroke: 'rgba(0,0,0,0)', lineWidth: 1 },
    // The hover ring takes the hull's own tier colour, as its corner does.
    emphasis: { style: { stroke: color } },
  });
  return { type: 'group', children };
}

interface TimelineChartProps {
  losses: TimelineChartLoss[];
  teamCount: number;
  /** Each team's ISK destroyed as [ms, total] steps (destroyedOverTime). */
  destroyed: [number, number][][];
  /** The loss the list points at, ringed on the chart; null for none. */
  highlighted: number | null;
  /** The span the slider or wheel narrowed the chart to; null is all of it. */
  onRange: (range: [number, number] | null) => void;
  /** A click on a loss. */
  onPick: (killmailId: number) => void;
  /** Bumped to zoom back out to the whole fight. */
  resetSignal: number;
}

/**
 * The fight over time, on one shared time axis: above, each team's ISK
 * destroyed as a step line, so the moment it turned shows where the lines
 * part; below, a lane per team with every ship it lost, drawn as the hull at
 * a size set by its value. A slider and the wheel zoom both.
 */
export default function TimelineChart({
  losses,
  teamCount,
  destroyed,
  highlighted,
  onRange,
  onPick,
  resetSignal,
}: TimelineChartProps) {
  const chart = useRef<EChartsType | null>(null);
  const [tip] = useState(createTipStore);
  const first = losses[0]?.at ?? 0;
  const last = losses[losses.length - 1]?.at ?? 0;
  // Memoised with the option below: a new option object every render would,
  // with notMerge, throw the reader's zoom away each time the list updates.
  const lanes = useMemo(
    () => Array.from({ length: teamCount }, (_, i) => `Team ${teamLetter(i)}`),
    [teamCount],
  );
  const laneHeight = 48;

  const option = useMemo(() => {
    const axisText = { color: MUTED, fontFamily: FONT };
    const lanesTop = 220;
    return {
      backgroundColor: 'transparent',
      textStyle: { fontFamily: FONT },
      animationDuration: 500,
      axisPointer: {
        link: [{ xAxisIndex: 'all' }],
        lineStyle: { color: 'rgba(255,255,255,0.35)' },
      },
      tooltip: {
        backgroundColor: POPOVER,
        borderColor: 'rgba(255,255,255,0.15)',
        borderRadius: 0,
        padding: [8, 10],
        textStyle: { color: INK, fontFamily: FONT, fontSize: 13 },
        extraCssText: 'box-shadow:none',
      },
      grid: [
        { left: 64, right: 24, top: 16, height: 172 },
        { left: 64, right: 24, top: lanesTop, height: laneHeight * teamCount },
      ],
      xAxis: [0, 1].map((index) => ({
        type: 'time',
        gridIndex: index,
        min: first,
        max: last,
        axisLabel: {
          ...axisText,
          show: index === 1,
          formatter: (ms: number) => hhmm(ms),
        },
        axisLine: { lineStyle: { color: 'rgba(255,255,255,0.2)' } },
        axisTick: { show: false },
        splitLine: { show: true, lineStyle: { color: GRID_LINE } },
      })),
      yAxis: [
        {
          type: 'value',
          gridIndex: 0,
          axisLabel: { ...axisText, formatter: (v: number) => formatISK(v) },
          splitLine: { lineStyle: { color: GRID_LINE } },
        },
        {
          type: 'category',
          gridIndex: 1,
          data: lanes,
          inverse: true,
          axisLabel: axisText,
          axisLine: { show: false },
          axisTick: { show: false },
          splitLine: { show: true, lineStyle: { color: GRID_LINE } },
        },
      ],
      dataZoom: [
        { type: 'inside', xAxisIndex: [0, 1], filterMode: 'none' },
        {
          type: 'slider',
          xAxisIndex: [0, 1],
          filterMode: 'none',
          bottom: 12,
          height: 24,
          borderColor: 'rgba(255,255,255,0.12)',
          backgroundColor: POPOVER,
          fillerColor: 'rgba(251,146,60,0.15)',
          handleStyle: { color: ORANGE, borderColor: ORANGE },
          moveHandleStyle: { color: '#3d3d3e' },
          textStyle: axisText,
          labelFormatter: (ms: number) => hhmm(ms),
          dataBackground: {
            lineStyle: { color: 'rgba(255,255,255,0.2)' },
            areaStyle: { color: 'rgba(255,255,255,0.06)' },
          },
        },
      ],
      series: [
        ...destroyed.map((points, index) => ({
          name: `Team ${teamLetter(index)} ISK destroyed`,
          type: 'line',
          // A smooth curve rather than a staircase, as ECharts' Smoothed Line
          // Chart: a step per loss drew hundreds of corners. Monotone along
          // x, which that example does without, because ISK destroyed only
          // ever grows and a free curve can dip between two points.
          smooth: true,
          smoothMonotone: 'x',
          xAxisIndex: 0,
          yAxisIndex: 0,
          data: points,
          showSymbol: false,
          color: TEAM_HEX[index],
          lineStyle: {
            width: 2,
            color: TEAM_HEX[index],
            cap: 'round',
            join: 'round',
          },
          endLabel: {
            show: true,
            // The team in the ink and its ISK below, in text-isk's yellow as
            // every ISK figure on the site is drawn.
            formatter: () =>
              `{team|Team ${teamLetter(index)}}\n{isk|${formatISK(points[points.length - 1]?.[1] ?? 0)}}`,
            rich: {
              team: { color: INK, fontFamily: FONT, lineHeight: 15 },
              isk: { color: ISK, fontFamily: FONT, lineHeight: 15 },
            },
            align: 'right',
            // Two lines now: lifted clear of the line they end.
            offset: [-4, -20],
          },
          tooltip: {
            trigger: 'axis',
            valueFormatter: (v: number) => formatISK(v),
          },
        })),
        {
          name: 'Losses',
          // Drawn by hand rather than as scatter symbols, so each hull wears
          // the tier corner and icon every ship render in the app wears.
          type: 'custom',
          xAxisIndex: 1,
          yAxisIndex: 1,
          clip: true,
          encode: { x: 0, y: 1 },
          data: losses.map((loss) => [loss.at, loss.team]),
          renderItem: (
            params: { dataIndex: number },
            api: {
              value: (dimension: number) => number;
              coord: (point: number[]) => number[];
            },
          ) => drawLoss(losses[params.dataIndex], api),
          // LossTooltip draws this one, from the mouseover event below.
          tooltip: { show: false },
        },
      ],
    };
  }, [losses, destroyed, teamCount, first, last, lanes]);

  // The list's hovered row, ringed here.
  useEffect(() => {
    const instance = chart.current;
    if (!instance) return;
    instance.dispatchAction({ type: 'downplay', seriesName: 'Losses' });
    if (highlighted === null) return;
    const dataIndex = losses.findIndex((l) => l.killmailId === highlighted);
    if (dataIndex >= 0)
      instance.dispatchAction({
        type: 'highlight',
        seriesName: 'Losses',
        dataIndex,
      });
  }, [highlighted, losses]);

  useEffect(() => {
    if (resetSignal === 0) return;
    chart.current?.dispatchAction({ type: 'dataZoom', start: 0, end: 100 });
  }, [resetSignal]);

  const onEvents = useMemo(
    () => ({
      datazoom: (event: {
        start?: number;
        end?: number;
        batch?: { start: number; end: number }[];
      }) => {
        const zoom = event.batch?.[0] ?? event;
        const start = zoom.start ?? 0;
        const end = zoom.end ?? 100;
        if (start <= 0 && end >= 100) return onRange(null);
        const span = last - first;
        onRange([first + (span * start) / 100, first + (span * end) / 100]);
      },
      click: (event: { seriesName?: string; dataIndex: number }) => {
        if (event.seriesName === 'Losses')
          onPick(losses[event.dataIndex].killmailId);
      },
      mouseover: (event: ChartPointerEvent) => {
        if (event.seriesName !== 'Losses') return;
        tip.show(losses[event.dataIndex]);
        tip.move(event.event.offsetX, event.event.offsetY);
      },
      mouseout: (event: ChartPointerEvent) => {
        if (event.seriesName === 'Losses') tip.hide();
      },
      globalout: () => tip.hide(),
    }),
    [first, last, losses, onRange, onPick, tip],
  );

  return (
    <div className="relative">
      <ReactECharts
        option={option}
        notMerge
        // Drawn at the display's own density, so a retina screen gets a
        // canvas twice the size and lines without stair-stepping.
        opts={{ devicePixelRatio: pixelRatio() }}
        onEvents={onEvents}
        onChartReady={(instance: EChartsType) => {
          chart.current = instance;
          // Follow the pointer across the hull, as ECharts' own tooltip does.
          instance
            .getZr()
            .on('mousemove', (event: { offsetX: number; offsetY: number }) =>
              tip.move(event.offsetX, event.offsetY),
            );
        }}
        style={{ height: 220 + laneHeight * teamCount + 64, width: '100%' }}
      />
      <TipLayer tip={tip} />
    </div>
  );
}

/** What ECharts passes a pointer handler: the item, and zrender's event. */
interface ChartPointerEvent {
  seriesName?: string;
  dataIndex: number;
  event: { offsetX: number; offsetY: number };
}

/** The tooltip's box, w-60 and about its tallest height, for placing it. */
const TIP_WIDTH = 240;
const TIP_HEIGHT = 190;
const TIP_GAP = 12;

type TipStore = ReturnType<typeof createTipStore>;

/**
 * The hovered loss and where the tooltip sits, kept out of React state. A
 * state update on every pointer move re-rendered the whole chart, and
 * echarts-for-react deep-compares its option on each render: the tooltip lagged
 * and frames dropped. Here only a change of loss renders anything, and only
 * the tooltip; the position is written to the node's transform, once a frame.
 */
function createTipStore() {
  let loss: TimelineChartLoss | null = null;
  let node: HTMLDivElement | null = null;
  let x = 0;
  let y = 0;
  let frame = 0;
  // True from a show until the first placement: that one jumps, the rest glide.
  let opening = false;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  // Beside the pointer, flipped to its left or above it near the chart's
  // right or bottom edge so it never leaves the chart.
  const place = () => {
    frame = 0;
    const box = node?.parentElement;
    if (!node || !box) return;
    const left =
      x + TIP_GAP + TIP_WIDTH > box.clientWidth
        ? x - TIP_GAP - TIP_WIDTH
        : x + TIP_GAP;
    const top =
      y + TIP_GAP + TIP_HEIGHT > box.clientHeight
        ? y - TIP_GAP - TIP_HEIGHT
        : y + TIP_GAP;
    // A tooltip that has just opened goes straight to the pointer; one that
    // is already up glides there, eased as ECharts eases its own (the
    // transition is on TipLayer's class), so pointer jitter is smoothed out.
    if (opening) node.style.transition = 'none';
    // Whole pixels, and a 2D translate with no will-change: a fractional
    // offset on a layer of its own blurred the text and the pictures.
    node.style.transform = `translate(${Math.round(Math.max(0, left))}px, ${Math.round(Math.max(0, top))}px)`;
    if (opening) {
      void node.offsetWidth; // commit the jump before the transition returns
      node.style.transition = '';
      opening = false;
    }
  };

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    snapshot: () => loss,
    attach: (element: HTMLDivElement | null) => {
      node = element;
      if (element) place();
    },
    show: (next: TimelineChartLoss) => {
      if (loss === next) return;
      if (!loss) opening = true;
      loss = next;
      notify();
    },
    move: (nextX: number, nextY: number) => {
      if (!loss) return;
      x = nextX;
      y = nextY;
      if (!frame) frame = requestAnimationFrame(place);
    },
    hide: () => {
      if (!loss) return;
      loss = null;
      notify();
    },
  };
}

/** The tooltip, re-rendered only when the hovered loss changes. */
function TipLayer({ tip }: { tip: TipStore }) {
  const loss = useSyncExternalStore(tip.subscribe, tip.snapshot, () => null);
  const node = useRef<HTMLDivElement>(null);
  useEffect(() => {
    tip.attach(node.current);
    return () => tip.attach(null);
  }, [tip]);
  return (
    <div
      ref={node}
      role="tooltip"
      hidden={!loss}
      // ECharts' own tooltip easing: 0.4s, fast then settling.
      className="absolute top-0 left-0 z-30 pointer-events-none transition-transform duration-400 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
    >
      {loss && <LossTooltip loss={loss} />}
    </div>
  );
}
