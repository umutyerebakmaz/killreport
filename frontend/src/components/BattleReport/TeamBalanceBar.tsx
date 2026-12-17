import { teamLetter, type TeamTotals } from '@/utils/battleReport';
import { formatISK } from '@/utils/formatISK';
import { formatPercent } from '@/utils/formatPercent';
import { TEAM_SWATCH } from './teamColors';

/**
 * Who won, at a glance: one bar split by each team's share of the ISK
 * destroyed, with the numbers under it. Nothing when nobody destroyed
 * anything, because there is no share to show.
 */
export default function TeamBalanceBar({ totals }: { totals: TeamTotals[] }) {
  const destroyed = totals.reduce((sum, team) => sum + team.iskDestroyed, 0);
  if (destroyed <= 0) return null;

  return (
    <section
      aria-label="ISK destroyed per team"
      className="p-4 space-y-3 border border-white/10 bg-surface"
    >
      <div className="flex h-3 overflow-hidden bg-white/5">
        {totals.map((team, index) =>
          team.iskDestroyed > 0 ? (
            <div
              key={index}
              className={TEAM_SWATCH[index]}
              style={{ width: `${(team.iskDestroyed / destroyed) * 100}%` }}
              title={`Team ${teamLetter(index)}: ${formatISK(team.iskDestroyed)} ISK destroyed`}
            />
          ) : null,
        )}
      </div>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm tabular-nums">
        {totals.map((team, index) => (
          <li key={index} className="flex items-center gap-2">
            <span aria-hidden className={`size-3 ${TEAM_SWATCH[index]}`} />
            <span className="text-white">Team {teamLetter(index)}</span>
            <span className="text-ink-muted">
              {formatISK(team.iskDestroyed)} destroyed ·{' '}
              {formatISK(team.iskLost)} lost ·{' '}
              {team.efficiency === null
                ? '-'
                : formatPercent(team.efficiency, 1)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
