import { TEAM_SWATCH } from './teamColors';
import UnitImage from './UnitImage';
import {
  sortUnits,
  unitLabel,
  teamLetter,
  type TeamTotals,
} from '@/utils/battleReport';
import { formatISK } from '@/utils/formatISK';
import { formatPercent } from '@/utils/formatPercent';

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
          <div>
            <dt className="text-ink-muted">Pilots</dt>
            <dd className="text-white">{totals.pilots}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">ISK destroyed</dt>
            <dd className="text-white">{formatISK(totals.iskDestroyed)}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">ISK lost</dt>
            <dd className="text-white">{formatISK(totals.iskLost)}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Ships lost</dt>
            <dd className="text-white">{totals.shipsLost}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">Damage</dt>
            <dd className="text-white">
              {Math.round(totals.damageDealt).toLocaleString('en-US')}
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">Efficiency</dt>
            <dd className="text-white">
              {totals.efficiency === null
                ? '-'
                : formatPercent(totals.efficiency, 1)}
            </dd>
          </div>
        </dl>
      </header>
      <ul className="divide-y divide-white/5">
        {sorted.map((unit) => {
          const { name, ticker } = unitLabel(unit);
          return (
            <li key={unit.key} className="flex items-center gap-3 px-4 py-2">
              <UnitImage unit={unit} name={name} />
              <div className="flex-1 min-w-0">
                <div className="text-sm text-white truncate">
                  {name}
                  {ticker && (
                    <span className="ml-1 text-ink-muted">[{ticker}]</span>
                  )}
                </div>
                <div className="text-xs tabular-nums text-ink-muted">
                  {unit.pilots} pilots · {formatISK(unit.iskLost)} ISK ·{' '}
                  {unit.shipsLost} ships lost
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                {targets.map((target) => {
                  const letter = teamLetter(target);
                  return (
                    <button
                      key={target}
                      type="button"
                      onClick={() => onMove(unit.key, target)}
                      aria-label={`Move ${name} to team ${letter}`}
                      title={`Move to team ${letter}`}
                      className="px-1.5 py-0.5 text-xs border border-white/10 text-ink-muted hover:bg-surface-inset hover:text-white"
                    >
                      {letter}
                    </button>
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
