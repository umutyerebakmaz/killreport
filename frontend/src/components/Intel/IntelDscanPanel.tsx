import ShipTierBadge from '@/components/ShipTierBadge/ShipTierBadge';
import ShipTierCorner from '@/components/ShipTierCorner/ShipTierCorner';
import SecurityStatus from '@/components/SecurityStatus/SecurityStatus';
import EveImage from '@/components/ui/EveImage';
import { getShipTier } from '@/utils/shipTier';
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

type ShipType = IntelDscanData['capitals'][number]['type'];

/** The killmail table's ship cell: a 64px render with its tier, then names. */
function ShipCell({
  type,
  subtitle,
  pilots,
}: {
  type: Pick<ShipType, 'id' | 'name' | 'metaGroupId'>;
  subtitle?: string | null;
  pilots: string[];
}) {
  const tier = getShipTier(type);
  return (
    <div className="flex items-start gap-3">
      <div className="relative block shrink-0">
        <ShipTierCorner tier={tier} />
        {tier && (
          <div className="absolute top-0 left-0 z-20">
            <ShipTierBadge tier={tier} />
          </div>
        )}
        <EveImage
          kind="ship"
          id={type.id}
          name={type.name}
          size={64}
          className="size-16"
        />
      </div>
      <div className="flex-1 min-w-0 leading-tight">
        <div className="font-medium text-orange-400">{type.name}</div>
        {subtitle && <div className="text-base text-ink-faint">{subtitle}</div>}
        {pilots.length > 0 && (
          <div className="text-sm text-ink-muted">
            {`possible pilot: ${pilots.join(', ')}`}
          </div>
        )}
      </div>
    </div>
  );
}

/** A section heading in the killmail table's date-header style. */
function SectionHeading({ title, count }: { title: string; count: number }) {
  return (
    <h3 className="flex items-baseline gap-2 text-lg font-medium">
      <span className="text-gray-200">{title}</span>
      <span className="text-sm font-normal text-ink-muted">({count})</span>
    </h3>
  );
}

interface IntelDscanPanelProps {
  dscan: IntelDscanData;
}

/**
 * The D-scan half of an intel report, laid out like the killmail table:
 * capitals first, then one table per ship class, then structures. A possible
 * pilot is a Local name found in the ship's name, so it is always labelled
 * "possible".
 */
export default function IntelDscanPanel({ dscan }: IntelDscanPanelProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-baseline gap-2 text-xl font-medium">
          <span className="text-gray-200">D-scan</span>
          <span className="text-sm font-normal text-ink-muted">
            ({dscan.total} objects)
          </span>
        </h2>
        <span className="text-sm text-ink-muted tabular-nums">
          <span>{`${dscan.onGrid} on grid`}</span>
          {' · '}
          <span>{`${dscan.offGrid} off grid`}</span>
        </span>
      </div>

      {dscan.solarSystem && (
        <p className="flex items-center gap-2 text-sm">
          <span className="text-ink-muted">System</span>
          <Link
            href={`/solar-systems/${dscan.solarSystem.id}`}
            className="font-medium text-orange-400 hover:text-orange-500"
            prefetch={false}
          >
            {dscan.solarSystem.name}
          </Link>
          <SecurityStatus securityStatus={dscan.solarSystem.securityStatus} />
        </p>
      )}

      <dl className="grid grid-cols-4 border border-white/10 divide-x divide-white/10 text-sm tabular-nums">
        {[
          ['Ships', dscan.shipCount],
          ['Capitals', dscan.capitalCount],
          ['Structures', dscan.structureCount],
          ['Other', dscan.otherCount],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col px-3 py-2 bg-surface">
            <dt className="text-xs text-ink-muted">{label}</dt>
            <dd className="text-lg">{value}</dd>
          </div>
        ))}
      </dl>

      {dscan.capitals.length > 0 && (
        <section className="space-y-3">
          <h3 className="flex items-baseline gap-2 text-lg font-medium text-danger">
            <span>⚠ Capitals</span>
            <span className="text-sm font-normal">
              ({dscan.capitals.length})
            </span>
          </h3>
          <div className="border border-danger/40">
            <table className="table w-full">
              <thead className="bg-surface-inset">
                <tr>
                  <th className="text-left th-cell">Ship</th>
                  <th className="text-right th-cell">Distance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {dscan.capitals.map((ship, i) => (
                  <tr key={i} className="bg-danger/5">
                    <td className="td-cell align-top">
                      <ShipCell
                        type={ship.type}
                        subtitle={ship.type.group?.name}
                        pilots={ship.possiblePilot ? [ship.possiblePilot] : []}
                      />
                    </td>
                    <td className="td-cell text-right align-top text-ink-muted tabular-nums">
                      {formatDistance(ship.distanceMeters)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {dscan.shipGroups.map((group) => (
        <section key={group.groupId} className="space-y-3">
          <SectionHeading title={group.groupName} count={group.count} />
          <div className="border border-white/10">
            <table className="table w-full">
              <thead className="bg-surface-inset">
                <tr>
                  <th className="text-left th-cell">Ship</th>
                  <th className="text-right th-cell">Count</th>
                  <th className="text-right th-cell">On grid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {group.types.map((t) => (
                  <tr
                    key={t.type.id}
                    className="transition-colors hover:bg-surface-inset"
                  >
                    <td className="td-cell align-top">
                      <ShipCell
                        type={t.type}
                        subtitle={group.groupName}
                        pilots={t.possiblePilots}
                      />
                    </td>
                    <td className="td-cell text-right align-top text-lg font-medium tabular-nums">
                      {`×${t.count}`}
                    </td>
                    <td className="td-cell text-right align-top text-ink-muted tabular-nums">
                      {t.onGrid}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      {dscan.structures.length > 0 && (
        <section className="space-y-3">
          <SectionHeading title="Structures" count={dscan.structureCount} />
          <div className="border border-white/10">
            <table className="table w-full">
              <tbody className="divide-y divide-white/5">
                {dscan.structures.map((s) => (
                  <tr key={s.type.id}>
                    <td className="td-cell">
                      <div className="flex items-center gap-3">
                        <EveImage
                          kind="type"
                          id={s.type.id}
                          name={s.type.name}
                          size={32}
                        />
                        <span>{s.type.name}</span>
                      </div>
                    </td>
                    <td className="td-cell text-right tabular-nums">{`×${s.count}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {dscan.unknownTypeCount > 0 && (
        <p className="text-xs text-ink-faint">
          {`${dscan.unknownTypeCount} objects of a type Killreport does not know were left out.`}
        </p>
      )}
    </div>
  );
}
