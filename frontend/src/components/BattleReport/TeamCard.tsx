import EveImage from '@/components/ui/EveImage';
import { unitLabel, type Side, type TeamTotals } from '@/utils/battleReport';
import { formatISK } from '@/utils/formatISK';
import { formatPercent } from '@/utils/formatPercent';
import { ArrowLeftIcon, ArrowRightIcon } from '@heroicons/react/24/outline';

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
  side: Side;
  totals: TeamTotals;
  units: TeamCardUnit[];
  /** Moves the unit to the other team; the page owns the state. */
  onMove: (key: string) => void;
}

function UnitImage({ unit, name }: { unit: TeamCardUnit; name: string }) {
  if (unit.alliance) {
    return (
      <EveImage kind="alliance" id={unit.alliance.id} name={name} size={32} />
    );
  }
  if (unit.corporation) {
    return (
      <EveImage
        kind="corporation"
        id={unit.corporation.id}
        name={name}
        size={32}
      />
    );
  }
  if (unit.character) {
    return (
      <EveImage kind="character" id={unit.character.id} name={name} size={32} />
    );
  }
  return <div className="size-8 bg-surface-inset" />;
}

export default function TeamCard({
  side,
  totals,
  units,
  onMove,
}: TeamCardProps) {
  const other = side === 'a' ? 'B' : 'A';
  const Arrow = side === 'a' ? ArrowRightIcon : ArrowLeftIcon;
  const sorted = [...units].sort((x, y) => y.iskLost - x.iskLost);

  return (
    <section className="border border-white/10 bg-surface">
      <header className="px-4 py-3 border-b border-white/10">
        <h2 className="mb-2 text-lg font-semibold text-white">
          Team {side.toUpperCase()}
        </h2>
        <dl className="grid grid-cols-3 gap-2 text-sm tabular-nums">
          <div>
            <dt className="text-ink-muted">Pilots</dt>
            <dd className="text-white">{totals.pilots}</dd>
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
              <button
                type="button"
                onClick={() => onMove(unit.key)}
                aria-label={`Move ${name} to team ${other}`}
                title={`Move to team ${other}`}
                className="p-1 text-ink-muted hover:bg-surface-inset hover:text-white"
              >
                <Arrow className="size-5" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
