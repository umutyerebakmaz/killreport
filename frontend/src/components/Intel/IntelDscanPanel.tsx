'use client';

import ShipTierBadge from '@/components/ShipTierBadge/ShipTierBadge';
import ShipTierCorner from '@/components/ShipTierCorner/ShipTierCorner';
import SecurityStatus from '@/components/SecurityStatus/SecurityStatus';
import EveImage from '@/components/ui/EveImage';
import { getShipTier } from '@/utils/shipTier';
import Link from 'next/link';
import { useState } from 'react';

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

/**
 * One ship type on scan as a tile: the killmail table's 64px render with its
 * tier, the name, and the count on the right. Tiles flow into as many
 * columns as the width allows, one under another on a phone.
 */
function ShipTile({
  type,
  count,
  detail,
  subtitle,
  pilots,
  danger = false,
  highlighted = false,
}: {
  type: Pick<ShipType, 'id' | 'name' | 'metaGroupId'>;
  count?: number;
  /** "12 on grid", a distance: the line under the count. */
  detail: string;
  subtitle?: string | null;
  pilots: string[];
  danger?: boolean;
  /** Its class's name is hovered: the border pulses. */
  highlighted?: boolean;
}) {
  const tier = getShipTier(type);
  return (
    <div
      data-ship-tile
      data-highlighted={highlighted || undefined}
      className={`flex items-start gap-3 p-2 border transition-colors ${TILE_WIDTH} ${
        highlighted ? 'animate-border-pulse' : ''
      } ${
        danger
          ? 'border-danger/40 bg-danger/5'
          : 'border-white/10 bg-surface hover:bg-surface-inset'
      }`}
    >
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
        <div className="font-medium text-orange-400 truncate">{type.name}</div>
        {subtitle && (
          <div className="text-base text-ink-faint truncate">{subtitle}</div>
        )}
        {pilots.length > 0 && (
          <div className="text-sm text-ink-muted">
            {`possible pilot: ${pilots.join(', ')}`}
          </div>
        )}
      </div>
      <div className="flex flex-col items-end shrink-0 tabular-nums leading-tight">
        {count != null && <span className="text-lg font-medium">{count}</span>}
        <span className="text-xs text-ink-muted">{detail}</span>
      </div>
    </div>
  );
}

/**
 * Every tile has one width, so a class's tiles wrap inside it and a class
 * takes only the width its tiles need; the next class fills the space to
 * its right. Full width on a phone.
 */
const TILE_WIDTH = 'w-full sm:w-64';
/** The one gap in the ship area: between tiles and between classes alike. */
const GAP = 'gap-2';
const TILE_ROW = `flex flex-wrap ${GAP}`;
/** One class: its heading, then its tiles; as wide as its tiles. */
const CLASS_BLOCK = 'max-w-full space-y-3 w-full sm:w-auto';

/** A section heading in the killmail table's date-header style. */
function SectionHeading({
  title,
  count,
  onHover,
}: {
  title: string;
  count: number;
  /** Called with true on enter and false on leave. */
  onHover?: (hovered: boolean) => void;
}) {
  return (
    <h3
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
      className="flex items-baseline gap-2 text-lg font-medium cursor-default select-none"
    >
      <span className="text-gray-200">{title}</span>
      <span className="text-sm font-normal text-ink-muted">({count})</span>
    </h3>
  );
}

/** What the class picker shows: everything, one ship class, or structures. */
type Selection = 'all' | 'structures' | number;

interface ClassPickerProps {
  dscan: IntelDscanData;
  selected: Selection;
  onSelect: (selection: Selection) => void;
  /** The class under the pointer, or null when it leaves. */
  onHover: (groupId: number | null) => void;
}

/**
 * The ship classes on scan with their counts, one under another, used as a
 * filter; on a narrow screen they wrap above the ships instead.
 */
function ClassPicker({ dscan, selected, onSelect, onHover }: ClassPickerProps) {
  const options: { key: Selection; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: dscan.shipCount },
    ...dscan.shipGroups.map((g) => ({
      key: g.groupId,
      label: g.groupName,
      count: g.count,
    })),
    ...(dscan.structures.length > 0
      ? [
          {
            key: 'structures' as const,
            label: 'Structures',
            count: dscan.structureCount,
          },
        ]
      : []),
  ];

  return (
    <div
      role="group"
      aria-label="Ship class"
      className="flex flex-wrap gap-1 md:w-48 md:shrink-0 md:flex-col md:flex-nowrap md:gap-0 md:self-start md:border md:border-white/10 md:divide-y md:divide-white/5"
    >
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={selected === o.key}
          onClick={() => onSelect(o.key)}
          onMouseEnter={() => onHover(typeof o.key === 'number' ? o.key : null)}
          onMouseLeave={() => onHover(null)}
          className={`flex items-baseline justify-between gap-3 px-3 py-1.5 text-left text-sm transition-colors ${
            selected === o.key
              ? 'bg-surface-inset text-orange-400'
              : 'bg-surface text-ink-muted hover:bg-surface-inset hover:text-gray-100'
          }`}
        >
          <span className="truncate">{o.label}</span>{' '}
          <span className="tabular-nums">{o.count}</span>
        </button>
      ))}
    </div>
  );
}

interface IntelDscanPanelProps {
  dscan: IntelDscanData;
}

/**
 * The D-scan half of an intel report, laid out like the killmail table:
 * a class picker on the left, and on the right capitals first, then each
 * class's ship tiles, the classes packed side by side, narrowed to the chosen
 * class. A possible pilot is a Local name found in the ship's name, so it
 * is always labelled "possible".
 */
export default function IntelDscanPanel({ dscan }: IntelDscanPanelProps) {
  const [selected, setSelected] = useState<Selection>('all');
  const [hovered, setHovered] = useState<number | null>(null);
  const showAll = selected === 'all';
  const groups = showAll
    ? dscan.shipGroups
    : dscan.shipGroups.filter((g) => g.groupId === selected);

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

      <div className="flex flex-col gap-4 md:flex-row">
        <ClassPicker
          dscan={dscan}
          selected={selected}
          onSelect={setSelected}
          onHover={setHovered}
        />
        <section
          aria-label="D-scan ships"
          className={`flex flex-wrap items-start flex-1 min-w-0 content-start ${GAP}`}
        >
          {showAll && dscan.capitals.length > 0 && (
            <section className={CLASS_BLOCK}>
              <h3 className="flex items-baseline gap-2 text-lg font-medium text-danger">
                <span>⚠ Capitals</span>
                <span className="text-sm font-normal">
                  ({dscan.capitals.length})
                </span>
              </h3>
              <div className={TILE_ROW}>
                {dscan.capitals.map((ship, i) => (
                  <ShipTile
                    key={i}
                    type={ship.type}
                    detail={formatDistance(ship.distanceMeters)}
                    subtitle={ship.type.group?.name}
                    pilots={ship.possiblePilot ? [ship.possiblePilot] : []}
                    danger
                  />
                ))}
              </div>
            </section>
          )}

          {groups.map((group) => (
            <section key={group.groupId} className={CLASS_BLOCK}>
              <SectionHeading
                title={group.groupName}
                count={group.count}
                onHover={(on) => setHovered(on ? group.groupId : null)}
              />
              <div className={TILE_ROW}>
                {group.types.map((t) => (
                  <ShipTile
                    key={t.type.id}
                    type={t.type}
                    count={t.count}
                    detail={`${t.onGrid} on grid`}
                    pilots={t.possiblePilots}
                    highlighted={hovered === group.groupId}
                  />
                ))}
              </div>
            </section>
          ))}

          {(showAll || selected === 'structures') &&
            dscan.structures.length > 0 && (
              <section className={CLASS_BLOCK}>
                <SectionHeading
                  title="Structures"
                  count={dscan.structureCount}
                />
                <div className={TILE_ROW}>
                  {dscan.structures.map((s) => (
                    <div
                      key={s.type.id}
                      className={`flex items-center gap-3 p-2 border border-white/10 bg-surface ${TILE_WIDTH}`}
                    >
                      <EveImage
                        kind="type"
                        id={s.type.id}
                        name={s.type.name}
                        size={32}
                      />
                      <span className="flex-1 min-w-0 truncate">
                        {s.type.name}
                      </span>
                      <span className="text-lg font-medium tabular-nums">
                        {s.count}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
        </section>
      </div>

      {dscan.unknownTypeCount > 0 && (
        <p className="text-xs text-ink-faint">
          {`${dscan.unknownTypeCount} objects of a type Killreport does not know were left out.`}
        </p>
      )}
    </div>
  );
}
