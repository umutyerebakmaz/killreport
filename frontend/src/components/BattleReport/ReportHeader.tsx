'use client';

import { ChevronDownIcon, ClockIcon } from '@heroicons/react/24/outline';
import { useState } from 'react';

import Tooltip from '@/components/Tooltip/Tooltip';
import Collapse from '@/components/ui/Collapse';
import EveImage from '@/components/ui/EveImage';
import {
  durationLabel,
  isoToUtcTime,
  rangesSpan,
  reportSpanLabel,
  uniqueSystems,
} from '@/utils/battleReport';
import { formatISK } from '@/utils/formatISK';

import ReportLocation, {
  RegionLink,
  SystemLink,
  SystemSecurity,
  type ReportSystem,
} from './ReportLocation';
import ReportMeta from './ReportMeta';
import ReportTotal from './ReportTotal';

export interface ReportHeaderProps {
  ranges: {
    solarSystem: ReportSystem;
    start: string;
    end: string;
    killCount: number;
    pilotCount: number;
    iskLost: number;
    firstKillAt?: string | null;
    lastKillAt?: string | null;
  }[];
  summary: {
    killCount: number;
    pilotCount: number;
    iskLost: number;
    firstKillAt?: string | null;
    lastKillAt?: string | null;
  };
  creator?: { characterId: number; name: string } | null;
  views: number;
}

const hhmm = (iso: string) => isoToUtcTime(iso).slice(0, 5);
const killWindowTip = (first: string, last: string) =>
  `First kill ${hhmm(first)}, last kill ${hhmm(last)} UTC`;

/**
 * The top of a report, in the list row's language: the first system and the
 * span on the left, the three totals on the right. A report over many
 * systems keeps to one line; its ranges open below on request.
 */
export default function ReportHeader({
  ranges,
  summary,
  creator,
  views,
}: ReportHeaderProps) {
  const [open, setOpen] = useState(false);
  const systems = uniqueSystems(ranges);
  const span = rangesSpan(ranges);
  const [first] = systems;
  const others = systems.length - 1;
  const { firstKillAt, lastKillAt } = summary;

  return (
    <header className="p-4 border border-white/10 bg-surface">
      <div className="flex items-start justify-between gap-4 mb-2">
        <h1 className="text-2xl font-semibold text-white">Battle Report</h1>
        {creator && (
          <div className="flex items-center gap-2 text-right">
            <div className="text-xs">
              <div className="text-ink-faint">Prepared by</div>
              <div className="text-white">{creator.name}</div>
            </div>
            <EveImage
              kind="character"
              id={creator.characterId}
              name={creator.name}
              size={32}
            />
          </div>
        )}
      </div>
      <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-center">
        <div className="min-w-0 space-y-1.5">
          {first && (
            <ReportLocation system={first}>
              {ranges.length > 1 && (
                <button
                  type="button"
                  onClick={() => setOpen((value) => !value)}
                  aria-expanded={open}
                  className="inline-flex items-center gap-0.5 text-sm text-ink-muted tabular-nums hover:text-white"
                >
                  {others > 0
                    ? `+${others} ${others === 1 ? 'system' : 'systems'}`
                    : `${ranges.length} ranges`}
                  <ChevronDownIcon
                    aria-hidden
                    className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`}
                  />
                </button>
              )}
            </ReportLocation>
          )}
          {span && (
            <ReportMeta
              start={span.start}
              end={span.end}
              duration={durationLabel(firstKillAt, lastKillAt)}
              durationTip={
                firstKillAt && lastKillAt
                  ? killWindowTip(firstKillAt, lastKillAt)
                  : undefined
              }
              views={views}
            />
          )}
        </div>
        <div className="grid grid-cols-3 gap-6">
          <ReportTotal
            label="pilots"
            value={summary.pilotCount.toLocaleString('en-US')}
          />
          <ReportTotal
            label="kills"
            value={summary.killCount.toLocaleString('en-US')}
          />
          <ReportTotal
            label="ISK destroyed"
            isk
            value={formatISK(summary.iskLost)}
          />
        </div>
      </div>
      {ranges.length > 1 && (
        <Collapse open={open}>
          {/* One grid for every range, so each column is as wide as its widest
            entry: the regions start at one line whatever the system names,
            and each total lines up with the one above it. */}
          <ul className="grid grid-cols-[max-content_max-content_max-content_1fr_repeat(5,max-content)] gap-x-1.5 mt-3 text-sm border-t border-white/10 divide-y divide-white/5">
            {ranges.map((range, i) => (
              <li
                key={i}
                className="grid items-baseline col-span-9 py-1.5 grid-cols-subgrid"
              >
                <span>
                  <SystemLink system={range.solarSystem} />
                </span>
                <span>
                  <SystemSecurity system={range.solarSystem} />
                </span>
                <span>
                  <RegionLink system={range.solarSystem} />
                </span>
                <span />
                <RangeFigure value={range.killCount} label="kills" />
                <RangeFigure value={range.pilotCount} label="pilots" />
                <RangeFigure value={formatISK(range.iskLost)} />
                <span className="pl-4 text-xs text-ink-muted tabular-nums">
                  {range.firstKillAt && range.lastKillAt && (
                    <Tooltip
                      content={killWindowTip(
                        range.firstKillAt,
                        range.lastKillAt,
                      )}
                      position="top"
                    >
                      <span
                        aria-label="Duration"
                        className="inline-flex items-center gap-1"
                      >
                        <ClockIcon aria-hidden className="size-4 shrink-0" />
                        {durationLabel(range.firstKillAt, range.lastKillAt)}
                      </span>
                    </Tooltip>
                  )}
                </span>
                <span className="pl-4 text-xs text-right text-ink-muted tabular-nums">
                  {reportSpanLabel(range.start, range.end)}
                </span>
              </li>
            ))}
          </ul>
        </Collapse>
      )}
    </header>
  );
}

/** A range's total: the figure in white, its label small and grey. */
function RangeFigure({
  value,
  label,
}: {
  value: number | string;
  label?: string;
}) {
  return (
    <span className="pl-4 text-right tabular-nums">
      <span className="text-white">
        {typeof value === 'number' ? value.toLocaleString('en-US') : value}
      </span>
      {label && (
        <>
          {' '}
          <span className="text-xs text-ink-muted">{label}</span>
        </>
      )}
    </span>
  );
}
