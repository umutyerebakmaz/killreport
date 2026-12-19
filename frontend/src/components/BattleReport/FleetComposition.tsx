import ShipImage, {
  type ShipImageType,
} from '@/components/ShipImage/ShipImage';
import Tooltip from '@/components/Tooltip/Tooltip';
import { teamLetter, type FleetClass } from '@/utils/battleReport';
import { formatPercent } from '@/utils/formatPercent';
import { TEAM_SWATCH } from './teamColors';

type Hull = ShipImageType & { group?: { name: string } | null };

/**
 * What each team brought, by ship class: one row per class, one column per
 * team. In each cell a bar in the team's own colour as long as its pilots in
 * that class, and under it the hulls they flew, pictured with their count as
 * the battle report list draws them. Colour only ever names the team, as it
 * does on the cards, so the classes need no palette of their own. Every bar
 * shares one scale, so a column reads as a fleet and a row as a match-up. A
 * table, so a screen reader gets the numbers. Bars slide when a unit changes
 * team (200ms ease-out, as the team rows move). Nothing until a ship is
 * placed.
 */
export default function FleetComposition({
  classes,
  max,
  teamPilots,
}: {
  classes: FleetClass<Hull>[];
  max: number;
  teamPilots: number[];
}) {
  if (classes.length === 0 || max <= 0) return null;

  return (
    <section className="p-4 border border-white/10 bg-surface">
      <h2 className="mb-3 card-title">Fleet composition</h2>
      <table className="w-full text-xs table-fixed tabular-nums">
        <thead>
          <tr className="text-left text-ink-faint">
            <th scope="col" className="w-44 pb-2 font-normal">
              Ship class
            </th>
            {teamPilots.map((_, index) => (
              <th key={index} scope="col" className="pb-2 pl-4 font-normal">
                <span className="flex items-center gap-2 text-ink-muted">
                  <span
                    aria-hidden
                    className={`size-2 ${TEAM_SWATCH[index]}`}
                  />
                  Team {teamLetter(index)}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {classes.map((row) => (
            <tr key={row.name}>
              <th
                scope="row"
                className="py-2 pr-2 font-normal text-left align-top truncate text-ink-muted"
              >
                {row.name}
              </th>
              {row.counts.map((count, index) => (
                <td key={index} className="py-2 pl-4 align-top">
                  <Tooltip
                    className="flex! items-center gap-2 w-full!"
                    content={
                      <span className="tabular-nums">
                        Team {teamLetter(index)} · {count} {row.name} ·{' '}
                        {formatPercent(count, teamPilots[index])} of the team
                      </span>
                    }
                  >
                    <span className="flex-1 h-2 bg-white/5">
                      <span
                        aria-hidden
                        className={`block h-full transition-[width] duration-200 ease-out motion-reduce:transition-none ${TEAM_SWATCH[index]}`}
                        style={{ width: `${(count / max) * 100}%` }}
                      />
                    </span>
                    <span
                      className={`w-6 text-right ${count > 0 ? 'text-white' : 'text-ink-faint'}`}
                    >
                      {count > 0 ? count : '-'}
                    </span>
                  </Tooltip>
                  {row.hulls[index].length > 0 && (
                    <ul
                      aria-label={`Team ${teamLetter(index)} ${row.name} hulls`}
                      className="flex flex-wrap gap-1 mt-2"
                    >
                      {row.hulls[index].map(({ hull, pilots }) => (
                        <li key={hull.id}>
                          <Tooltip
                            content={`${pilots} x ${hull.name}`}
                            position="top"
                          >
                            <ShipImage shipType={hull} size={32}>
                              <span className="absolute bottom-0 right-0 z-20 px-0.5 text-[10px] leading-3 text-gray-200 bg-black">
                                {pilots}
                              </span>
                            </ShipImage>
                          </Tooltip>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
