'use client';

import ShipTierBadge from '@/components/ShipTierBadge/ShipTierBadge';
import Tooltip from '@/components/Tooltip/Tooltip';
import EveImage from '@/components/ui/EveImage';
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

/** As many rows as the killmail's attackers card shows before "Show other". */
const INITIAL_PILOTS = 10;

const percent = (ratio: number | null | undefined) =>
  ratio == null ? '–' : `${Math.round(ratio * 100)}%`;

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
function PilotRow({ pilot }: { pilot: IntelPilotData }) {
  if (pilot.status === IntelPilotStatus.Unknown) {
    return (
      <div className="flex items-center gap-3 p-3 bg-surface text-ink-faint">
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
    <div className="p-3 transition-colors duration-100 bg-surface hover:bg-surface-inset">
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
            <span>
              <span className="text-dropped">{pilot.kills30d}</span>
              <span className="text-ink-faint"> / </span>
              <span className="text-destroyed">{pilot.losses30d}</span>
            </span>
            <span className="text-xs text-ink-muted">
              {`ISK ${percent(pilot.iskEfficiency30d)} · solo ${percent(pilot.soloRatio30d)}`}
            </span>
            <span className="text-xs text-ink-faint">
              {pilot.lastActivity
                ? formatTimeAgo(pilot.lastActivity, true)
                : 'no activity in 30 days'}
            </span>
            {/* Plain text, like FINAL BLOW on an attacker row. */}
            {pilot.flags.length > 0 && (
              <div className="flex gap-2">
                {pilot.flags.map((flag) => (
                  <span
                    key={flag}
                    className="text-xs font-light text-destroyed whitespace-nowrap"
                  >
                    {flag.replace('_', ' ')}
                  </span>
                ))}
              </div>
            )}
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
 * flagged and busiest first, then the alliances and corporations in Local
 * with each alliance's corporations folded inside it.
 */
export default function IntelLocalPanel({ local }: IntelLocalPanelProps) {
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const corporations = useMemo(
    () => corporationsByAlliance(local.pilots),
    [local.pilots],
  );

  const pilots = showAll ? local.pilots : local.pilots.slice(0, INITIAL_PILOTS);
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
        <div className="card-header">
          <span>{`Local · ${local.pilotCount} pilots`}</span>
        </div>

        <div className="flex flex-col divide-y divide-white/5">
          {pilots.map((pilot) => (
            <PilotRow key={pilot.name} pilot={pilot} />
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
            <span>{`Alliances and Corps · ${local.groups.length}`}</span>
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
                    <div className="flex items-center gap-2 card-row bg-surface">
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
                      <span className="text-xs text-ink-faint tabular-nums whitespace-nowrap">
                        {`${group.kills30d.toLocaleString('en-US')} kills / 30d`}
                      </span>
                      <span className="px-2 py-0.5 text-xs font-medium text-ink-muted tabular-nums">
                        {group.pilotCount}
                      </span>
                    </div>

                    {isOpen && (
                      <div className="mt-1 ml-6 space-y-1">
                        {corps.map((corp) => (
                          <Link
                            key={corp.id}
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
