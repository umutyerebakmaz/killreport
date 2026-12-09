'use client';

import IskEfficiencyBar from '@/components/IskEfficiencyBar/IskEfficiencyBar';
import ShipTierBadge from '@/components/ShipTierBadge/ShipTierBadge';
import Tooltip from '@/components/Tooltip/Tooltip';
import EveImage from '@/components/ui/EveImage';
import PilotFlagBadges from '@/components/PilotFlagBadges/PilotFlagBadges';
import { IntelPilotStatus } from '@/generated/graphql';
import { formatTimeAgo } from '@/utils/date';
import { getShipTier } from '@/utils/shipTier';
import {
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  QuestionMarkCircleIcon,
} from '@heroicons/react/24/outline';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { corporationsByAlliance } from './localCorporations';
import type { IntelLocalData, IntelPilotData } from './types';

/** How the pilot list is ordered: A to Z, or the report's threat order. */
type PilotOrder = 'name' | 'threat';

/** The sort buttons in the pilot card's corner. */
const SORTS = [
  { value: 'name', label: 'Name' },
  { value: 'threat', label: 'Threat' },
] as const;

const byName = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

/**
 * A to Z, ignoring case, with pilots Killreport has no record of last; the
 * report already holds the threat order (flagged, then busiest).
 */
function orderPilots(pilots: IntelPilotData[], order: PilotOrder) {
  if (order === 'threat') return pilots;
  const unknown = (p: IntelPilotData) =>
    Number(p.status === IntelPilotStatus.Unknown);
  return [...pilots].sort(
    (a, b) => unknown(a) - unknown(b) || byName.compare(a.name, b.name),
  );
}

/** As many rows as the killmail's attackers card shows before "Show other". */
const INITIAL_PILOTS = 10;

type ShipType = IntelPilotData['dscanShips'][number];

/** A 32px ship slot, as in the attackers card, with the ship's name on hover. */
function ShipSlot({ ship, label }: { ship: ShipType | null; label: string }) {
  if (!ship) {
    return (
      <div className="flex items-center justify-center size-8 bg-surface-inset">
        <QuestionMarkCircleIcon className="text-ink-muted size-4" />
      </div>
    );
  }
  const tier = getShipTier(ship);
  return (
    <Tooltip content={`${label}: ${ship.name}`}>
      <div className="relative">
        {tier && (
          <div className="absolute top-0 left-0 z-20">
            <ShipTierBadge tier={tier} className="size-4" />
          </div>
        )}
        <EveImage kind="ship" id={ship.id} name={ship.name} size={32} />
      </div>
    </Tooltip>
  );
}

/**
 * One Local pilot, laid out like an attacker row: portrait, two ship slots,
 * name and organisation, then the last 30 days on the right. The first slot
 * is the ship the pilot is on D-scan with, when there is one, otherwise the
 * ship they fly most; the second is their next most flown.
 */
/** The alliance or corporation under the pointer in the groups card. */
type HoveredGroup = { kind: 'alliance' | 'corporation'; id: number } | null;

function inGroup(pilot: IntelPilotData, group: HoveredGroup): boolean {
  if (!group) return false;
  const entity = group.kind === 'alliance' ? pilot.alliance : pilot.corporation;
  return entity?.id === group.id;
}

/**
 * A pilot row's frame while its alliance or corporation is hovered in the
 * groups card: a pulsing outline, not a border, so the list's dividers stay.
 */
const rowFrame = (highlighted: boolean) =>
  highlighted
    ? 'outline outline-1 -outline-offset-1 animate-outline-pulse'
    : '';

/**
 * The pilot's kills and losses; over them, when there is ISK either way, the
 * ISK efficiency bar, with the solo share, the character page's employment
 * history shows.
 */
function KillLoss({ pilot }: { pilot: IntelPilotData }) {
  // Worded and coloured as the employment history's stint counts.
  const counts = (
    <span
      aria-label={`${pilot.kills30d} kills, ${pilot.losses30d} losses`}
      className="flex gap-3 tabular-nums"
    >
      <span className="text-success">{`${pilot.kills30d} Kills`}</span>
      <span className="text-danger">{`${pilot.losses30d} Losses`}</span>
    </span>
  );
  const destroyed = pilot.iskDestroyed30d ?? 0;
  const lost = pilot.iskLost30d ?? 0;
  if (destroyed + lost === 0) return counts;
  return (
    <Tooltip
      content={
        <IskEfficiencyBar
          iskDestroyed={destroyed}
          iskLost={lost}
          solo={{
            // The report keeps the ratio; the count is what it was made of.
            soloKills: Math.round((pilot.soloRatio30d ?? 0) * pilot.kills30d),
            kills: pilot.kills30d,
          }}
        />
      }
      position="top-right"
    >
      {counts}
    </Tooltip>
  );
}

function PilotRow({
  pilot,
  highlighted = false,
}: {
  pilot: IntelPilotData;
  highlighted?: boolean;
}) {
  const marks = {
    'data-pilot-row': true,
    'data-highlighted': highlighted || undefined,
  };
  if (pilot.status === IntelPilotStatus.Unknown) {
    return (
      <div
        {...marks}
        className="flex items-center gap-3 p-3 bg-surface text-ink-faint"
      >
        <div className="flex items-center justify-center size-16 shrink-0">
          <QuestionMarkCircleIcon className="size-8" />
        </div>
        <span className="flex-1">{pilot.name}</span>
        <span className="text-xs">No record on Killreport</span>
      </div>
    );
  }

  const flown = pilot.topShips.map((s) => s.type);
  const [first, second] =
    pilot.dscanShips.length > 0
      ? [pilot.dscanShips[0], flown[0] ?? null]
      : [flown[0] ?? null, flown[1] ?? null];

  return (
    <div
      {...marks}
      className={`p-3 transition-colors duration-100 bg-surface hover:bg-surface-inset ${rowFrame(highlighted)}`}
    >
      <div className="flex">
        <div className="shrink-0">
          {pilot.character ? (
            <EveImage
              kind="character"
              id={pilot.character.id}
              name={pilot.name}
              size={64}
            />
          ) : (
            <div className="flex items-center justify-center size-16">
              <QuestionMarkCircleIcon className="text-ink-muted size-8" />
            </div>
          )}
        </div>

        <div className="flex flex-col pr-4 shrink-0">
          <ShipSlot
            ship={first}
            label={pilot.dscanShips.length > 0 ? 'On D-scan' : 'Flies most'}
          />
          <ShipSlot ship={second} label="Also flies" />
        </div>

        <div className="flex justify-between w-full gap-3 min-w-0">
          <div className="flex flex-col min-w-0 leading-4">
            {pilot.character ? (
              <Tooltip content="Show Character Info">
                <Link
                  href={`/characters/${pilot.character.id}`}
                  className="font-medium leading-5 text-ink-muted hover:text-accent-link"
                  prefetch={false}
                >
                  {pilot.name}
                </Link>
              </Tooltip>
            ) : (
              <span className="font-medium leading-5">{pilot.name}</span>
            )}
            {pilot.alliance && (
              <Tooltip content="Show Alliance Info">
                <Link
                  href={`/alliances/${pilot.alliance.id}`}
                  className="text-sm/4 text-ink-muted hover:text-accent-link"
                  prefetch={false}
                >
                  {pilot.alliance.name}
                </Link>
              </Tooltip>
            )}
            {pilot.corporation && (
              <Tooltip content="Show Corporation Info">
                <Link
                  href={`/corporations/${pilot.corporation.id}`}
                  className="text-sm/4 text-ink-muted hover:text-accent-link"
                  prefetch={false}
                >
                  {pilot.corporation.name}
                </Link>
              </Tooltip>
            )}
            {pilot.dscanShips.length > 0 && (
              <span className="text-sm/4 text-orange-400">
                {`on D-scan: ${pilot.dscanShips.map((t) => t.name).join(', ')}`}
              </span>
            )}
          </div>

          <div className="flex flex-col items-end text-sm gap-y-1 shrink-0 tabular-nums">
            <KillLoss pilot={pilot} />
            <span className="text-xs text-ink-faint">
              {pilot.lastActivity
                ? formatTimeAgo(pilot.lastActivity, true)
                : 'no activity in 30 days'}
            </span>
            <PilotFlagBadges
              flags={pilot.flags.map((flag) => ({
                flag,
                count: pilot.flagCounts.find((c) => c.flag === flag)?.count,
              }))}
              className="justify-end"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

interface IntelLocalPanelProps {
  local: IntelLocalData;
}

/**
 * The Local half of an intel report, laid out like a killmail's attackers
 * card, as two cards so a wide screen can set them side by side: the pilots,
 * A to Z or in threat order (flagged, then busiest), then the alliances and
 * corporations in Local with each alliance's corporations folded inside it.
 */
export default function IntelLocalPanel({ local }: IntelLocalPanelProps) {
  const [showAll, setShowAll] = useState(false);
  const [order, setOrder] = useState<PilotOrder>('name');
  const ordered = useMemo(
    () => orderPilots(local.pilots, order),
    [local.pilots, order],
  );
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [hovered, setHovered] = useState<HoveredGroup>(null);
  const hover = (group: HoveredGroup) => ({
    'data-local-group': true,
    onMouseEnter: () => setHovered(group),
    onMouseLeave: () => setHovered(null),
  });
  const corporations = useMemo(
    () => corporationsByAlliance(local.pilots),
    [local.pilots],
  );

  const pilots = showAll ? ordered : ordered.slice(0, INITIAL_PILOTS);
  const hidden = local.pilots.length - INITIAL_PILOTS;

  const toggle = (allianceId: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(allianceId)) next.add(allianceId);
      return next;
    });

  return (
    <>
      <div className="card">
        {/* flex-row: .card-header stacks its children by default. */}
        <div className="flex-row items-center justify-between gap-2 card-header">
          <span>{`Local · ${local.pilotCount} pilots`}</span>
          <div className="flex gap-1" role="group" aria-label="Sort pilots">
            {SORTS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={order === value}
                onClick={() => setOrder(value)}
                className="button button-secondary button-sm"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col divide-y divide-white/5">
          {pilots.map((pilot) => (
            <PilotRow
              key={pilot.name}
              pilot={pilot}
              highlighted={inGroup(pilot, hovered)}
            />
          ))}
        </div>

        {hidden > 0 && (
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="button button-secondary button-block"
          >
            {showAll ? (
              <>
                <ChevronUpIcon className="w-5 h-5" />
                <span>Show less</span>
              </>
            ) : (
              <>
                <ChevronDownIcon className="w-5 h-5" />
                <span>{`Show other ${hidden} pilots`}</span>
              </>
            )}
          </button>
        )}
      </div>

      {(local.groups.length > 0 || local.unknownCount > 0) && (
        <div className="card self-start">
          <div className="card-header">
            <span>Alliances and Corps</span>
          </div>
          {local.groups.length > 0 && (
            <div className="divide-y divide-white/5">
              {local.groups.map((group) => {
                const { alliance, corporation } = group;
                const entity = alliance ?? corporation;
                if (!entity) return null;
                const kind = alliance ? 'alliance' : 'corporation';
                const isOpen = alliance != null && open.has(alliance.id);
                const corps = alliance
                  ? (corporations.get(alliance.id) ?? [])
                  : [];

                return (
                  <div key={`${kind}-${entity.id}`}>
                    <div
                      {...hover({ kind, id: entity.id })}
                      className="flex items-center gap-2 card-row bg-surface"
                    >
                      {alliance && corps.length > 0 ? (
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-label={`Show corporations of ${alliance.name}`}
                          onClick={() => toggle(alliance.id)}
                          className="text-ink-muted"
                        >
                          {isOpen ? (
                            <ChevronDownIcon className="w-4 h-4" />
                          ) : (
                            <ChevronRightIcon className="w-4 h-4" />
                          )}
                        </button>
                      ) : (
                        <div className="w-4" />
                      )}
                      <EveImage
                        kind={kind}
                        id={entity.id}
                        name={entity.name}
                        size={32}
                      />
                      <Link
                        href={`/${kind === 'alliance' ? 'alliances' : 'corporations'}/${entity.id}`}
                        className="flex-1 min-w-0 text-base text-gray-100 truncate hover:text-accent-link"
                        prefetch={false}
                      >
                        {entity.name}
                        <span className="ml-2 text-xs text-ink-muted">
                          [{entity.ticker}]
                        </span>
                      </Link>
                      {/* The whole group's last 30 days, worded like a
                          pilot's; a report shared before group losses
                          existed shows its kills alone. */}
                      <span className="flex gap-3 text-xs tabular-nums whitespace-nowrap">
                        <span className="text-success">
                          {`${group.kills30d.toLocaleString('en-US')} Kills`}
                        </span>
                        {group.losses30d != null && (
                          <span className="text-danger">
                            {`${group.losses30d.toLocaleString('en-US')} Losses`}
                          </span>
                        )}
                      </span>
                      <span className="px-2 py-0.5 text-xs font-medium text-ink-muted tabular-nums">
                        {group.pilotCount}
                      </span>
                    </div>

                    {corps.length > 0 && (
                      /* Always rendered, so opening can slide down: the grid
                         row grows from 0fr to 1fr, ease-in-out, and the inner
                         box clips what has not yet come into view. Closed, it
                         is inert and hidden from assistive technology. */
                      <div
                        aria-hidden={!isOpen}
                        inert={!isOpen}
                        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out motion-reduce:transition-none ${
                          isOpen
                            ? 'grid-rows-[1fr] opacity-100'
                            : 'grid-rows-[0fr] opacity-0'
                        }`}
                      >
                        <div className="min-h-0 overflow-hidden">
                          <div className="pt-1 ml-6 space-y-1">
                            {corps.map((corp) => (
                              <Link
                                key={corp.id}
                                {...hover({ kind: 'corporation', id: corp.id })}
                                href={`/corporations/${corp.id}`}
                                className="flex items-center gap-2 py-1.5 card-row bg-surface"
                                prefetch={false}
                              >
                                <EveImage
                                  kind="corporation"
                                  id={corp.id}
                                  name={corp.name}
                                  size={32}
                                />
                                <span className="flex-1 text-base text-gray-100">
                                  {corp.name}
                                </span>
                                <span className="px-1.5 py-0.5 text-xs font-medium text-ink-faint">
                                  {corp.count}
                                </span>
                              </Link>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {local.unknownCount > 0 && (
            <p className="p-3 text-xs text-ink-faint">
              {`${local.unknownCount} pilots are not on Killreport and are left out of the groups.`}
            </p>
          )}
        </div>
      )}
    </>
  );
}
