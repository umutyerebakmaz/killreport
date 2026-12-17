import Link from 'next/link';

import Tooltip from '@/components/Tooltip/Tooltip';
import {
  sortUnits,
  teamLetter,
  unitHref,
  unitLabel,
  type TeamTotals,
} from '@/utils/battleReport';
import { formatISK } from '@/utils/formatISK';
import { formatPercent } from '@/utils/formatPercent';

import ReportTotal from './ReportTotal';
import { TEAM_SWATCH } from './teamColors';
import UnitImage from './UnitImage';

export interface TeamCardUnit {
  key: string;
  alliance?: { id: number; name: string; ticker: string } | null;
  corporation?: { id: number; name: string; ticker: string } | null;
  character?: { id: number; name: string } | null;
  pilots: number;
  iskLost: number;
  shipsLost: number;
  damageDealt: number;
}

interface TeamCardProps {
  /** Position of the team: 0 is team A. */
  index: number;
  /** How many teams the report shows, for the move buttons. */
  teamCount: number;
  totals: TeamTotals;
  units: TeamCardUnit[];
  /** Moves the unit to team `target`; the page owns the state. */
  onMove: (key: string, target: number) => void;
}

/** What each team figure counts, for the hover on its label. */
const FIGURE_TIPS = {
  pilots: 'Distinct pilots on the team',
  iskDestroyed: 'Value of enemy losses the team had an attacker on',
  iskLost: 'Value of everything the team lost',
  shipsLost: 'Ships and structures the team lost',
  damage: 'Damage the team dealt, structures included',
  efficiency: 'ISK destroyed ÷ (ISK destroyed + ISK lost)',
};

function Figure({
  label,
  tip,
  value,
  isk = false,
}: {
  label: string;
  tip: string;
  value: string;
  /** An ISK figure, drawn in text-isk as every ISK figure in the app is. */
  isk?: boolean;
}) {
  return (
    <div>
      <dt className="text-ink-muted">
        <Tooltip content={tip} position="top">
          <span className="cursor-help">{label}</span>
        </Tooltip>
      </dt>
      <dd className={isk ? 'font-medium text-isk' : 'text-white'}>{value}</dd>
    </div>
  );
}

/** The tooltip of a unit's link, in the words the list uses for systems. */
function unitTip(unit: TeamCardUnit): string {
  if (unit.alliance) return 'Show Alliance Info';
  if (unit.corporation) return 'Show Corporation Info';
  return 'Show Character Info';
}

export default function TeamCard({
  index,
  teamCount,
  totals,
  units,
  onMove,
}: TeamCardProps) {
  const targets = Array.from({ length: teamCount }, (_, i) => i).filter(
    (i) => i !== index,
  );
  const sorted = sortUnits(units);

  return (
    <section className="border border-white/10 bg-surface">
      <header className="px-4 py-3 border-b border-white/10">
        <h2 className="flex items-center gap-2 mb-2 text-lg font-semibold text-white">
          <span aria-hidden className={`size-3 ${TEAM_SWATCH[index]}`} />
          Team {teamLetter(index)}
        </h2>
        <dl className="grid grid-cols-3 gap-2 text-sm tabular-nums">
          <Figure
            label="Pilots"
            tip={FIGURE_TIPS.pilots}
            value={String(totals.pilots)}
          />
          <Figure
            label="ISK destroyed"
            isk
            tip={FIGURE_TIPS.iskDestroyed}
            value={formatISK(totals.iskDestroyed)}
          />
          <Figure
            label="ISK lost"
            tip={FIGURE_TIPS.iskLost}
            value={formatISK(totals.iskLost)}
          />
          <Figure
            label="Ships lost"
            tip={FIGURE_TIPS.shipsLost}
            value={String(totals.shipsLost)}
          />
          <Figure
            label="Damage"
            tip={FIGURE_TIPS.damage}
            value={Math.round(totals.damageDealt).toLocaleString('en-US')}
          />
          <Figure
            label="Efficiency"
            tip={FIGURE_TIPS.efficiency}
            value={
              totals.efficiency === null
                ? '-'
                : formatPercent(totals.efficiency, 1)
            }
          />
        </dl>
      </header>
      <ul className="divide-y divide-white/5">
        {sorted.map((unit) => {
          const { name, ticker } = unitLabel(unit);
          const href = unitHref(unit);
          const title = (
            <>
              {name}
              {ticker && (
                <span className="ml-1 text-ink-muted">[{ticker}]</span>
              )}
            </>
          );
          return (
            <li key={unit.key} className="flex items-center gap-3 px-4 py-2">
              {href ? (
                <Tooltip content={unitTip(unit)} position="top">
                  <Link href={href} prefetch={false} className="block shrink-0">
                    <UnitImage unit={unit} name={name} />
                  </Link>
                </Tooltip>
              ) : (
                <UnitImage unit={unit} name={name} />
              )}
              <div className="flex-1 min-w-0">
                <div className="text-sm text-white truncate">
                  {href ? (
                    <Tooltip
                      content={unitTip(unit)}
                      position="top"
                      className="max-w-full truncate"
                    >
                      <Link
                        href={href}
                        prefetch={false}
                        className="hover:text-orange-400"
                      >
                        {title}
                      </Link>
                    </Tooltip>
                  ) : (
                    title
                  )}
                </div>
                <div className="text-xs tabular-nums text-ink-muted">
                  {formatISK(unit.iskLost)} ISK lost · {unit.shipsLost} ships
                  lost
                </div>
              </div>
              <ReportTotal label="pilots" value={String(unit.pilots)} />
              <div className="flex gap-1 shrink-0">
                {targets.map((target) => {
                  const letter = teamLetter(target);
                  return (
                    <Tooltip
                      key={target}
                      content={`Move to team ${letter}`}
                      position="top"
                    >
                      <button
                        type="button"
                        onClick={() => onMove(unit.key, target)}
                        aria-label={`Move ${name} to team ${letter}`}
                        className="px-1.5 py-0.5 text-xs border border-white/10 text-ink-muted hover:bg-surface-inset hover:text-white"
                      >
                        {letter}
                      </button>
                    </Tooltip>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
