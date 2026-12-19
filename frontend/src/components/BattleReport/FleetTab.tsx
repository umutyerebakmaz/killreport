'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';

import ShipImage, {
  type ShipImageType,
} from '@/components/ShipImage/ShipImage';
import { teamLetter, type FleetClass } from '@/utils/battleReport';
import { formatPercent } from '@/utils/formatPercent';

import { createTipStore, TipLayer } from './chartTip';
import {
  BUTTERFLY_MIN_WIDTH,
  fleetChartHeight,
  fleetChartOption,
  teamOfSeries,
} from './fleetChartOption';
import FleetComposition from './FleetComposition';
import { TEAM_HEX, TEAM_SWATCH } from './teamColors';

// ECharts cannot render on the server; the timeline loads it the same way.
const ReactECharts = dynamic(() => import('echarts-for-react'), { ssr: false });

type Hull = ShipImageType & { group?: { name: string } | null };

interface Hovered {
  row: FleetClass<Hull>;
  team: number;
}

/** What ECharts passes a pointer handler: the item, and zrender's event. */
interface ChartPointerEvent {
  seriesId?: string;
  dataIndex: number;
  event: { offsetX: number; offsetY: number };
}

/**
 * The fleets side by side as a chart: pilots per ship class per team, two
 * teams as a butterfly and more as grouped bars (fleetChartOption). Hovering
 * a bar shows that team's hulls of the class, pictured with their counts as
 * the battle report list draws them. Under it the same figures as a table
 * (FleetComposition), every hull pictured in its cell.
 */
export default function FleetTab({
  classes,
  max,
  teamPilots,
}: {
  classes: FleetClass<Hull>[];
  max: number;
  teamPilots: number[];
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(BUTTERFLY_MIN_WIDTH);
  useEffect(() => {
    const node = box.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const [tip] = useState(() =>
    // The box is w-60 and about its tallest height, for placing it.
    createTipStore<Hovered>({ width: 240, height: 180 }),
  );
  const fleet = useMemo(
    () => ({ classes, max, teamPilots }),
    [classes, max, teamPilots],
  );
  const option = useMemo(() => fleetChartOption(fleet, width), [fleet, width]);
  const onEvents = useMemo(
    () => ({
      mouseover: (event: ChartPointerEvent) => {
        const team = teamOfSeries(event.seriesId);
        if (team === null) return;
        tip.show({ row: classes[event.dataIndex], team });
        tip.move(event.event.offsetX, event.event.offsetY);
      },
      mousemove: (event: ChartPointerEvent) =>
        tip.move(event.event.offsetX, event.event.offsetY),
      mouseout: () => tip.hide(),
      globalout: () => tip.hide(),
    }),
    [classes, tip],
  );

  if (classes.length === 0 || max <= 0) {
    return <p className="p-4 text-sm text-ink-muted">No ships placed yet.</p>;
  }

  const height = fleetChartHeight(classes.length, teamPilots.length, width);
  return (
    <div>
      <div className="p-4">
        <ul className="flex flex-wrap mb-3 text-xs gap-x-6 gap-y-1 text-ink-muted">
          {teamPilots.map((pilots, index) => (
            <li key={index} className="flex items-center gap-2">
              <span aria-hidden className={`size-2 ${TEAM_SWATCH[index]}`} />
              Team {teamLetter(index)}
              <span className="tabular-nums text-ink-faint">
                {pilots} pilots
              </span>
            </li>
          ))}
        </ul>
        <div ref={box} className="relative">
          <ReactECharts
            // A change of layout (team count, or a narrow screen) is a new
            // chart; anything else updates this one, so the bars slide.
            key={`${teamPilots.length}-${width >= BUTTERFLY_MIN_WIDTH}`}
            option={option}
            opts={{
              devicePixelRatio: Math.max(2, globalThis.devicePixelRatio ?? 1),
            }}
            onEvents={onEvents}
            style={{ height, width: '100%' }}
          />
          <TipLayer tip={tip}>
            {({ row, team }) => (
              <FleetTooltip
                row={row}
                team={team}
                teamPilots={teamPilots[team]}
              />
            )}
          </TipLayer>
        </div>
      </div>
      {/* The same figures as a table, each hull pictured in its cell: what a
          screen reader reads, and the detail the chart keeps for hover. */}
      <FleetComposition classes={classes} max={max} teamPilots={teamPilots} />
    </div>
  );
}

/** A team's hulls of one class, in the timeline tooltip's box. */
function FleetTooltip({
  row,
  team,
  teamPilots,
}: Hovered & { teamPilots: number }) {
  const count = row.counts[team];
  return (
    <div className="float w-60 text-xs shadow-none">
      <div className="flex items-center gap-1.5 px-2.5 py-1 border-b border-white/10 bg-white/[0.04] text-ink-faint">
        <span
          aria-hidden
          className="size-2"
          style={{ backgroundColor: TEAM_HEX[team] }}
        />
        Team {teamLetter(team)}
      </div>
      <div className="px-2.5 py-2 space-y-2">
        <div>
          <div className="text-white truncate">{row.name}</div>
          <div className="tabular-nums text-ink-muted">
            {count} pilots · {formatPercent(count, teamPilots)} of the team
          </div>
        </div>
        {row.hulls[team].length > 0 && (
          <ul className="flex flex-wrap gap-1">
            {row.hulls[team].map(({ hull, pilots }) => (
              <li key={hull.id}>
                <ShipImage shipType={hull} size={32}>
                  <span className="absolute bottom-0 right-0 z-20 px-0.5 text-[10px] leading-3 text-gray-200 bg-black">
                    {pilots}
                  </span>
                </ShipImage>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
