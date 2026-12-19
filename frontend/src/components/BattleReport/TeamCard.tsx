import Link from 'next/link';
import type { CSSProperties } from 'react';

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
import { TEAM_HEX, TEAM_SWATCH } from './teamColors';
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
  lost = false,
}: {
  label: string;
  tip: string;
  value: string;
  /** An ISK figure, drawn in text-isk as every ISK figure in the app is. */
  isk?: boolean;
  /** A loss, drawn in the destroyed red the killmail row uses for one. */
  lost?: boolean;
}) {
  return (
    <div>
      <dt className="text-ink-muted">
        <Tooltip content={tip} position="top">
          <span className="cursor-help">{label}</span>
        </Tooltip>
      </dt>
      <dd
        className={
          isk
            ? 'font-medium text-isk'
            : lost
              ? 'font-medium text-destroyed'
              : 'text-white'
        }
      >
        {value}
      </dd>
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
        {/* Typed as every card title on the site (.card-title): the team's
            figures below are what the card is about, not its name. */}
        <h2 className="flex items-center gap-2 mb-2 card-title">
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
            lost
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
            <li
              key={unit.key}
              className="relative flex items-center gap-3 px-4 py-2 overflow-hidden transition-colors group hover:bg-surface-inset"
            >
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
                <div className="text-xs tabular-nums text-ink-faint">
                  <span className="text-destroyed">
                    {formatISK(unit.iskLost)}
                  </span>{' '}
                  ISK lost · {unit.shipsLost} ships lost
                </div>
              </div>
              <ReportTotal label="pilots" value={String(unit.pilots)} />
              {/* With a mouse the moves wait past the row's right edge (the
                  row clips them) and slide in over the pilot count when the
                  row is pointed at or a move has focus; with reduced motion
                  they fade in instead. A touch screen has no pointing, so
                  there they stay as they are. */}
              <div className="flex gap-1 shrink-0 pointer-fine:absolute pointer-fine:inset-y-0 pointer-fine:right-0 pointer-fine:items-center pointer-fine:pl-3 pointer-fine:pr-4 pointer-fine:bg-surface-inset pointer-fine:motion-reduce:opacity-0 pointer-fine:motion-safe:translate-x-full pointer-fine:pointer-events-none pointer-fine:transition pointer-fine:duration-200 pointer-fine:ease-out pointer-fine:motion-reduce:group-hover:opacity-100 pointer-fine:motion-safe:group-hover:translate-x-0 pointer-fine:group-hover:pointer-events-auto pointer-fine:motion-reduce:group-focus-within:opacity-100 pointer-fine:motion-safe:group-focus-within:translate-x-0 pointer-fine:group-focus-within:pointer-events-auto">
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
                        // The target team's colour as a 2px foot, like the
                        // balance bar's, and a faint fill under the pointer.
                        // Shown only with the moves themselves, so it is no
                        // noise; the letter stays neutral, a team colour is
                        // not always 4.5:1 as text.
                        style={{ '--team': TEAM_HEX[target] } as CSSProperties}
                        className="px-1.5 py-0.5 text-xs border border-white/10 border-b-2 border-b-(--team) text-ink-muted transition-colors hover:bg-(--team)/20 hover:text-white"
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
