import Link from 'next/link';

import Tooltip from '@/components/Tooltip/Tooltip';
import {
  reportSpanLabel,
  splitForDisplay,
  unitLabel,
} from '@/utils/battleReport';
import { formatISK } from '@/utils/formatISK';

import UnitImage from './UnitImage';

const MAX_LOGOS = 4;

interface ListUnit {
  key: string;
  alliance?: { id: number; name: string; ticker: string } | null;
  corporation?: { id: number; name: string; ticker: string } | null;
  character?: { id: number; name: string } | null;
}

export interface ReportListRowItem {
  id: string;
  start: string;
  end: string;
  solarSystems: { id: number; name: string }[];
  teamA: ListUnit[];
  teamB: ListUnit[];
  kills?: number | null;
  pilots?: number | null;
  iskDestroyed?: number | null;
}

/** The unit's own detail page, once its entity is fetched. */
function unitHref(unit: ListUnit): string | null {
  if (unit.alliance) return `/alliances/${unit.alliance.id}`;
  if (unit.corporation) return `/corporations/${unit.corporation.id}`;
  if (unit.character) return `/characters/${unit.character.id}`;
  return null;
}

function TeamLogos({ units }: { units: ListUnit[] }) {
  const { shown, hidden } = splitForDisplay(units, MAX_LOGOS);
  return (
    <span className="flex items-center gap-1">
      {shown.map((unit) => {
        const { name, ticker } = unitLabel(unit);
        const href = unitHref(unit);
        const image = <UnitImage unit={unit} name={name} size={24} />;
        return (
          <Tooltip
            key={unit.key}
            content={ticker ? `${name} [${ticker}]` : name}
            position="top"
          >
            {href ? (
              <Link href={href} prefetch={false} className="block shrink-0">
                {image}
              </Link>
            ) : (
              <span className="block shrink-0">{image}</span>
            )}
          </Tooltip>
        );
      })}
      {hidden > 0 && (
        <span
          aria-label={`and ${hidden} more`}
          className="text-xs text-ink-muted tabular-nums"
        >
          +{hidden}
        </span>
      )}
    </span>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-right">
      <div className="text-sm font-medium text-white tabular-nums">{value}</div>
      <div className="text-[11px] text-ink-faint">{label}</div>
    </div>
  );
}

const count = (n: number | null | undefined) =>
  n === null || n === undefined ? '—' : n.toLocaleString('en-US');

/**
 * One saved Battle Report in the list. The whole row opens the report, but a
 * link cannot hold the logos' own links, so the report link is a layer over
 * the row and the logos sit above it.
 */
export default function ReportListRow({ item }: { item: ReportListRowItem }) {
  const systems = item.solarSystems.map((system) => system.name).join(', ');
  const span = reportSpanLabel(item.start, item.end);
  return (
    <div className="relative grid gap-3 px-4 py-3 transition-colors border-b border-white/5 hover:bg-white/5 md:grid-cols-[1fr_auto] md:items-center">
      <Link
        href={`/battle-reports/${item.id}`}
        aria-label={`Battle report: ${systems}, ${span}`}
        className="absolute inset-0"
      />
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <span className="font-medium text-white truncate">{systems}</span>
          <span className="text-xs text-ink-muted tabular-nums">{span}</span>
        </div>
        <div className="relative z-10 flex flex-wrap items-center gap-2 w-fit">
          <TeamLogos units={item.teamA} />
          <span className="text-xs text-ink-faint">vs</span>
          <TeamLogos units={item.teamB} />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-6">
        <Total label="pilots" value={count(item.pilots)} />
        <Total label="kills" value={count(item.kills)} />
        <Total
          label="ISK destroyed"
          value={
            item.iskDestroyed === null || item.iskDestroyed === undefined
              ? '—'
              : formatISK(item.iskDestroyed)
          }
        />
      </div>
    </div>
  );
}
