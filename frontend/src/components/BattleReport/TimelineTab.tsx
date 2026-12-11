import {
  corporationLabel,
  formatLossTime,
  spansMultipleUtcDays,
  pilotLabel,
  teamLetter,
  UNKNOWN_SHIP,
} from '@/utils/battleReport';
import { formatISK } from '@/utils/formatISK';
import Link from 'next/link';

export interface LossRow {
  killmailId: number;
  time: string;
  unitKey: string;
  corporationId: number;
  character?: { id: number; name: string } | null;
  corporation?: { id: number; name: string; ticker: string } | null;
  shipType?: { id: number; name: string } | null;
  value: number;
}

function LossList({ rows, withDate }: { rows: LossRow[]; withDate: boolean }) {
  if (rows.length === 0) {
    return <p className="p-4 text-sm text-ink-muted">No losses.</p>;
  }
  return (
    <ul className="divide-y divide-white/5">
      {rows.map((loss) => (
        <li key={loss.killmailId}>
          <Link
            href={`/killmails/${loss.killmailId}`}
            prefetch={false}
            className="flex items-center gap-3 px-4 py-1.5 text-sm hover:bg-surface-inset"
          >
            <span className="tabular-nums text-ink-muted">
              {formatLossTime(loss.time, withDate)}
            </span>
            <span className="flex-1 min-w-0 truncate text-white">
              {loss.character
                ? pilotLabel({
                    characterId: loss.character.id,
                    character: loss.character,
                  })
                : corporationLabel(loss)}{' '}
              <span className="text-ink-muted">
                {loss.shipType?.name ?? UNKNOWN_SHIP}
              </span>
            </span>
            <span className="tabular-nums text-red-400">
              {formatISK(loss.value)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function TimelineTab({
  losses,
  grid,
}: {
  /** Losses per team, team A first. */
  losses: LossRow[][];
  /** The page's team grid classes, so columns line up with the team cards. */
  grid: string;
}) {
  const withDate = spansMultipleUtcDays(losses.flat().map((loss) => loss.time));
  return (
    <div>
      <p className="px-4 py-2 text-xs text-ink-muted">Times are UTC.</p>
      <div className={`grid ${grid} md:divide-x md:divide-white/10`}>
        {losses.map((rows, index) => (
          <div key={index}>
            <h3 className="px-4 py-1 text-xs text-ink-muted">
              Team {teamLetter(index)} losses
            </h3>
            <LossList rows={rows} withDate={withDate} />
          </div>
        ))}
      </div>
    </div>
  );
}
