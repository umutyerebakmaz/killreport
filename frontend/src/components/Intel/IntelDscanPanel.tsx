import Card from '@/components/ui/Card';
import Link from 'next/link';

import type { IntelDscanData } from './types';

const AU_METERS = 149_597_870_700;

function formatDistance(meters: number | null | undefined): string {
  if (meters == null) return 'off grid';
  if (meters >= AU_METERS / 10) return `${(meters / AU_METERS).toFixed(1)} AU`;
  if (meters >= 1000)
    return `${Math.round(meters / 1000).toLocaleString('en-US')} km`;
  return `${Math.round(meters).toLocaleString('en-US')} m`;
}

interface IntelDscanPanelProps {
  dscan: IntelDscanData;
}

/**
 * The D-scan half of an intel report: the counts, capitals on top, then ship
 * classes. A possible pilot is a local name found in the ship's name, so it
 * is always labelled "possible".
 */
export default function IntelDscanPanel({ dscan }: IntelDscanPanelProps) {
  return (
    <Card
      header={
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span>D-scan · {dscan.total}</span>
          <span className="text-xs text-ink-muted tabular-nums">
            <span>{`${dscan.onGrid} on grid`}</span>
            {' · '}
            <span>{`${dscan.offGrid} off grid`}</span>
          </span>
        </div>
      }
    >
      <div className="flex flex-col gap-4 p-4">
        <dl className="grid grid-cols-4 gap-2 text-sm tabular-nums">
          {[
            ['Ships', dscan.shipCount],
            ['Capitals', dscan.capitalCount],
            ['Structures', dscan.structureCount],
            ['Other', dscan.otherCount],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-col">
              <dt className="text-xs text-ink-muted">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        {dscan.solarSystem && (
          <p className="text-sm">
            System:{' '}
            <Link
              href={`/solar-systems/${dscan.solarSystem.id}`}
              className="hover:underline"
            >
              {dscan.solarSystem.name}
            </Link>
          </p>
        )}

        {dscan.capitals.length > 0 && (
          <section className="border border-danger/40 bg-danger/10 p-3">
            <h3 className="mb-2 text-sm font-semibold text-danger">
              {`⚠ Capitals · ${dscan.capitals.length}`}
            </h3>
            <ul className="space-y-1 text-sm">
              {dscan.capitals.map((ship, i) => (
                <li key={i} className="flex justify-between gap-2">
                  <span>
                    {ship.type.name}
                    {ship.possiblePilot && (
                      <span className="ml-2 text-ink-muted">
                        {`possible pilot: ${ship.possiblePilot}`}
                      </span>
                    )}
                  </span>
                  <span className="text-ink-muted tabular-nums">
                    {formatDistance(ship.distanceMeters)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {dscan.shipGroups.length > 0 && (
          <table className="w-full text-sm">
            <tbody>
              {dscan.shipGroups.map((group) => (
                <tr
                  key={group.groupId}
                  className="border-t border-white/5 align-top"
                >
                  <td className="py-1.5 pr-3">{group.groupName}</td>
                  <td className="py-1.5 pr-3 tabular-nums">{group.count}</td>
                  <td className="py-1.5 text-ink-muted">
                    {group.types.map((t) => (
                      <div key={t.type.id}>
                        {`${t.type.name} ×${t.count}`}
                        {t.possiblePilots.length > 0 && (
                          <span className="ml-2 text-xs">
                            {`possible pilot: ${t.possiblePilots.join(', ')}`}
                          </span>
                        )}
                      </div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {dscan.structures.length > 0 && (
          <section>
            <h3 className="mb-1 text-sm font-semibold">Structures</h3>
            <ul className="text-sm text-ink-muted">
              {dscan.structures.map((s) => (
                <li key={s.type.id}>{`${s.type.name} ×${s.count}`}</li>
              ))}
            </ul>
          </section>
        )}

        {dscan.unknownTypeCount > 0 && (
          <p className="text-xs text-ink-faint">
            {`${dscan.unknownTypeCount} objects of a type Killreport does not know were left out.`}
          </p>
        )}
      </div>
    </Card>
  );
}
