import Link from 'next/link';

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

function TeamLogos({ units }: { units: ListUnit[] }) {
  const { shown, hidden } = splitForDisplay(units, MAX_LOGOS);
  return (
    <span className="flex items-center gap-1">
      {shown.map((unit) => {
        const { name } = unitLabel(unit);
        return (
          <span key={unit.key} title={name} className="shrink-0">
            <UnitImage unit={unit} name={name} size={24} />
          </span>
        );
      })}
      {hidden > 0 && (
        <span className="text-xs text-ink-muted tabular-nums">+{hidden}</span>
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

/** One saved Battle Report in the list; the whole row opens it. */
export default function ReportListRow({ item }: { item: ReportListRowItem }) {
  return (
    <Link
      href={`/battle-reports/${item.id}`}
      className="grid gap-3 px-4 py-3 transition-colors border-b border-white/5 hover:bg-white/5 md:grid-cols-[1fr_auto] md:items-center"
    >
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <span className="font-medium text-white truncate">
            {item.solarSystems.map((system) => system.name).join(', ')}
          </span>
          <span className="text-xs text-ink-muted tabular-nums">
            {reportSpanLabel(item.start, item.end)}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
    </Link>
  );
}
