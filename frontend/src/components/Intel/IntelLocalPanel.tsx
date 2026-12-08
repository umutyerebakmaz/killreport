import Card from '@/components/ui/Card';
import { IntelPilotStatus } from '@/generated/graphql';
import { formatTimeAgo } from '@/utils/date';
import Link from 'next/link';

import type { IntelLocalData, IntelPilotData } from './types';

const percent = (ratio: number | null | undefined) =>
  ratio == null ? '–' : `${Math.round(ratio * 100)}%`;

function PilotRow({ pilot }: { pilot: IntelPilotData }) {
  if (pilot.status === IntelPilotStatus.Unknown) {
    return (
      <li className="flex justify-between gap-2 border-t border-white/5 py-1.5 text-ink-faint">
        <span>{pilot.name}</span>
        <span className="text-xs">No record on Killreport</span>
      </li>
    );
  }

  const ticker = pilot.alliance?.ticker ?? pilot.corporation?.ticker;
  return (
    <li className="border-t border-white/5 py-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span>
          {pilot.character ? (
            <Link
              href={`/characters/${pilot.character.id}`}
              className="hover:underline"
            >
              {pilot.name}
            </Link>
          ) : (
            pilot.name
          )}
          {ticker && (
            <span className="ml-2 text-xs text-ink-muted">[{ticker}]</span>
          )}
          {pilot.flags.map((flag) => (
            <span
              key={flag}
              className="ml-2 bg-danger/15 px-1.5 text-xs text-danger"
            >
              {flag.replace('_', ' ')}
            </span>
          ))}
        </span>
        <span className="text-xs text-ink-muted tabular-nums">
          {pilot.lastActivity
            ? formatTimeAgo(pilot.lastActivity, true)
            : 'no activity in 30 days'}
        </span>
      </div>
      <div className="flex flex-wrap gap-x-3 text-xs text-ink-muted tabular-nums">
        <span>{`K ${pilot.kills30d} / L ${pilot.losses30d}`}</span>
        <span>{`ISK ${percent(pilot.iskEfficiency30d)}`}</span>
        <span>{`solo ${percent(pilot.soloRatio30d)}`}</span>
        {pilot.topShips.length > 0 && (
          <span>
            {pilot.topShips.map((s) => `${s.type.name} ×${s.count}`).join(', ')}
          </span>
        )}
        {pilot.dscanShips.length > 0 && (
          <span className="text-white">
            {`on D-scan: ${pilot.dscanShips.map((t) => t.name).join(', ')}`}
          </span>
        )}
      </div>
    </li>
  );
}

interface IntelLocalPanelProps {
  local: IntelLocalData;
}

/**
 * The Local half of an intel report: alliance/corporation breakdown, then
 * every pilot with their last 30 days, flagged and busiest first.
 */
export default function IntelLocalPanel({ local }: IntelLocalPanelProps) {
  return (
    <Card header={<span>{`Local · ${local.pilotCount}`}</span>}>
      <div className="flex flex-col gap-4 p-4">
        {local.groups.length > 0 && (
          <table className="w-full text-sm">
            <tbody>
              {local.groups.map((group) => {
                const entity = group.alliance ?? group.corporation;
                const href = group.alliance
                  ? `/alliances/${group.alliance.id}`
                  : `/corporations/${group.corporation?.id}`;
                return (
                  <tr key={href} className="border-t border-white/5">
                    <td className="py-1.5 pr-3">
                      {entity ? (
                        <Link href={href} className="hover:underline">
                          {entity.name}
                          <span className="ml-2 text-xs text-ink-muted">
                            [{entity.ticker}]
                          </span>
                        </Link>
                      ) : (
                        'Unknown'
                      )}
                    </td>
                    <td className="py-1.5 pr-3 tabular-nums">
                      {group.pilotCount}
                    </td>
                    <td className="py-1.5 text-right text-xs text-ink-muted tabular-nums">
                      {`${group.kills30d.toLocaleString('en-US')} kills / 30d`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {local.unknownCount > 0 && (
          <p className="text-xs text-ink-faint">
            {`${local.unknownCount} pilots are not on Killreport and are left out of the groups.`}
          </p>
        )}

        <ul className="text-sm">
          {local.pilots.map((pilot) => (
            <PilotRow key={pilot.name} pilot={pilot} />
          ))}
        </ul>
      </div>
    </Card>
  );
}
