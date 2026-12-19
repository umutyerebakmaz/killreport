import Tooltip from '@/components/Tooltip/Tooltip';
import { teamLetter, type TeamTotals } from '@/utils/battleReport';
import { formatISK } from '@/utils/formatISK';
import { formatPercent } from '@/utils/formatPercent';
import { TEAM_SWATCH } from './teamColors';

/** Below this share a segment is too narrow to hold its percentage. */
const MIN_LABELLED_SHARE = 0.08;

const efficiencyText = (team: TeamTotals) =>
  team.efficiency === null ? '-' : formatPercent(team.efficiency, 1);

/**
 * Who won, at a glance: one bar split by each team's share of the ISK
 * destroyed, the share written on each segment, and the figures in a small
 * table under it. Destroyed is the ISK yellow and lost the destroyed red, as
 * everywhere else. Nothing when nobody destroyed anything, because there is
 * no share to show.
 *
 * Every team keeps a segment, even at 0%, so moving a pilot between teams
 * slides the widths over (200ms ease-out, as the team rows move) rather than
 * redrawing the bar.
 */
export default function TeamBalanceBar({ totals }: { totals: TeamTotals[] }) {
  const destroyed = totals.reduce((sum, team) => sum + team.iskDestroyed, 0);
  if (destroyed <= 0) return null;

  return (
    <section
      aria-label="ISK destroyed per team"
      className="p-4 space-y-4 border border-white/10 bg-surface"
    >
      <div className="flex h-6 overflow-hidden bg-white/5">
        {totals.map((team, index) => {
          const share = team.iskDestroyed / destroyed;
          return (
            <div
              key={index}
              data-team={teamLetter(index)}
              className={`shrink-0 transition-[width] duration-200 ease-out motion-reduce:transition-none ${TEAM_SWATCH[index]}`}
              style={{ width: `${share * 100}%` }}
            >
              {share > 0 && (
                // tooltip.css is unlayered, so its inline-block and
                // fit-content outrank plain utilities: hence the `!`.
                <Tooltip
                  className="flex! items-center justify-center w-full! h-full"
                  content={
                    <span className="tabular-nums">
                      Team {teamLetter(index)} · {formatISK(team.iskDestroyed)}{' '}
                      destroyed · {formatISK(team.iskLost)} lost ·{' '}
                      {efficiencyText(team)} efficiency
                    </span>
                  }
                >
                  {share >= MIN_LABELLED_SHARE && (
                    <span className="text-xs text-white tabular-nums">
                      {formatPercent(share, 1)}
                    </span>
                  )}
                </Tooltip>
              )}
            </div>
          );
        })}
      </div>

      <table className="text-sm tabular-nums">
        <thead>
          <tr className="text-xs text-left text-ink-muted">
            <th scope="col" className="pb-1 pr-8 font-normal">
              Team
            </th>
            <th scope="col" className="pb-1 pr-8 font-normal text-right">
              Destroyed
            </th>
            <th scope="col" className="pb-1 pr-8 font-normal text-right">
              Lost
            </th>
            <th scope="col" className="pb-1 font-normal text-right">
              Efficiency
            </th>
          </tr>
        </thead>
        <tbody>
          {totals.map((team, index) => (
            <tr key={index}>
              <th scope="row" className="py-0.5 pr-8 font-normal text-left">
                <span className="flex items-center gap-2 text-white">
                  <span
                    aria-hidden
                    className={`size-3 ${TEAM_SWATCH[index]}`}
                  />
                  Team {teamLetter(index)}
                </span>
              </th>
              <td className="py-0.5 pr-8 text-right text-isk">
                {formatISK(team.iskDestroyed)}
              </td>
              <td className="py-0.5 pr-8 text-right text-destroyed">
                {formatISK(team.iskLost)}
              </td>
              <td className="py-0.5 text-right text-white">
                {efficiencyText(team)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
