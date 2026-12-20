'use client';

import { ChevronDownIcon } from '@heroicons/react/24/outline';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';

import Tooltip from '@/components/Tooltip/Tooltip';
import Collapse from '@/components/ui/Collapse';
import EveImage from '@/components/ui/EveImage';
import {
  formatDamage,
  pilotDamage,
  pilotLabel,
  pilotSummary,
  shownShips,
  sortPilots,
  UNKNOWN_SHIP,
  type PilotSort,
} from '@/utils/battleReport';
import { formatISK } from '@/utils/formatISK';
import { formatPercent } from '@/utils/formatPercent';

import ShipImage, {
  type ShipImageType,
} from '@/components/ShipImage/ShipImage';

export type PilotShipType = ShipImageType;

export interface PilotShip {
  shipType?: PilotShipType | null;
  damageDealt: number;
  kills: number;
  lossValue?: number | null;
  lossKillmailId?: number | null;
  damageTaken?: number | null;
}

export interface PilotRow {
  characterId: number;
  unitKey: string;
  corporationId: number;
  character?: { id: number; name: string } | null;
  corporation?: { id: number; name: string; ticker: string } | null;
  alliance?: { id: number; name: string; ticker: string } | null;
  ships: PilotShip[];
}

/**
 * A loss as `20.0k tanked, 246.00M`: what the ship took before it died, then
 * its value, linked to the killmail when there is one to link.
 */
function LossLine({
  value,
  tanked,
  killmailId,
}: {
  value: number;
  tanked: number | null;
  killmailId: number | null;
}) {
  const label = formatISK(value);
  return (
    <span className="tabular-nums">
      {tanked !== null && (
        <>
          <Tooltip content="Damage the ship took before it died" position="top">
            <span className="cursor-help text-destroyed">
              {formatDamage(tanked)} tanked
            </span>
          </Tooltip>
          <span className="text-ink-faint">, </span>
        </>
      )}
      <Tooltip content="ISK lost" position="top">
        {killmailId ? (
          <Link
            href={`/killmails/${killmailId}`}
            prefetch={false}
            className="text-destroyed hover:underline"
          >
            {label}
          </Link>
        ) : (
          <span className="text-destroyed">{label}</span>
        )}
      </Tooltip>
    </span>
  );
}

/**
 * Damage as `22.2k (1.2%) [23]`: dealt, its share of the team's, and the
 * kills it was on. Green for the team's top hitter.
 */
function DamageLine({
  damage,
  kills,
  teamDamage,
  top,
  topKills,
}: {
  damage: number;
  kills: number;
  teamDamage: number;
  /** The team's top hitter. */
  top: boolean;
  /** On the most kills of anyone on the team. */
  topKills: boolean;
}) {
  return (
    <span className="tabular-nums text-ink-faint">
      {damage > 0 && (
        <Tooltip
          content={
            top ? 'Top damage on the team' : "Damage dealt, share of the team's"
          }
          position="top"
        >
          <span className={`cursor-help ${top ? 'text-green-400' : ''}`}>
            {formatDamage(damage)} ({formatPercent(damage, teamDamage)})
          </span>
        </Tooltip>
      )}
      {kills > 0 && (
        <Tooltip
          content={
            topKills ? 'Top kills on the team' : 'Kills the pilot was on'
          }
          position="top"
        >
          <span
            className={`ml-1 cursor-help ${topKills ? 'text-green-400' : ''}`}
          >
            [{kills}]
          </span>
        </Tooltip>
      )}
    </span>
  );
}

/** The pilot's corporation and alliance logos, each opening its page. */
function Affiliation({ pilot }: { pilot: PilotRow }) {
  const logos: { href: string; tip: string; image: ReactNode }[] = [];
  if (pilot.corporation) {
    const { id, name, ticker } = pilot.corporation;
    logos.push({
      href: `/corporations/${id}`,
      tip: `${name} [${ticker}]`,
      image: <EveImage kind="corporation" id={id} name={name} size={32} />,
    });
  }
  if (pilot.alliance) {
    const { id, name, ticker } = pilot.alliance;
    logos.push({
      href: `/alliances/${id}`,
      tip: `${name} [${ticker}]`,
      image: <EveImage kind="alliance" id={id} name={name} size={32} />,
    });
  }
  return (
    <div className="flex gap-1 shrink-0">
      {logos.map((logo) => (
        <Tooltip key={logo.href} content={logo.tip} position="top">
          <Link href={logo.href} prefetch={false} className="block">
            {logo.image}
          </Link>
        </Tooltip>
      ))}
    </div>
  );
}

function Pilot({
  pilot,
  teamDamage,
  topDamage,
  topKills,
}: {
  pilot: PilotRow;
  teamDamage: number;
  topDamage: number;
  topKills: number;
}) {
  const [open, setOpen] = useState(false);
  const summary = pilotSummary(pilot.ships);
  const lost = summary.lostShip || summary.lostPod;
  // Totals count every ship; the list leaves out an unnamed hull once a
  // ship is named (shownShips).
  const ships = shownShips(pilot.ships);
  const others = ships.length - 1;

  return (
    // The killmail table's colours for a pilot's loss (killmailRowStyles.ts).
    // That red is see-through and sits on the page ground there; here the list
    // sits on a card, so a loss puts the ground back under it first, or the
    // same red would read greyer.
    <li className={lost ? 'bg-ground' : undefined}>
      <div
        className={`transition-colors ${
          lost ? 'bg-red-500/15 hover:bg-red-500/20' : 'hover:bg-surface-inset'
        }`}
      >
        <div className="flex items-center gap-3 px-4 py-2">
          <ShipImage shipType={summary.primary?.shipType} size={32} />
          <div className="flex-1 min-w-0">
            {/* Coloured as the killmail row colours a victim, without its bold:
              the name muted, the hull orange, the damage it took red. */}
            <div className="min-w-0 text-sm">
              <Tooltip
                content="Show Character Info"
                position="top"
                // The name's own width, capped at the row's so a long one still
                // truncates: w-full centred the tooltip on the whole row.
                className="max-w-full"
              >
                <Link
                  href={`/characters/${pilot.characterId}`}
                  prefetch={false}
                  className="block truncate transition-colors text-ink-muted hover:text-accent-link"
                >
                  {pilotLabel(pilot)}
                </Link>
              </Tooltip>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-ink-faint">
              <span className="text-orange-400 truncate">
                {summary.primary?.shipType?.name ?? UNKNOWN_SHIP}
              </span>
              {summary.lostPod && (
                <Tooltip content="Lost the capsule too" position="top">
                  <span className="cursor-help text-destroyed">[pod]</span>
                </Tooltip>
              )}
              {others > 0 && (
                <button
                  type="button"
                  onClick={() => setOpen((value) => !value)}
                  aria-expanded={open}
                  aria-label={`${open ? 'Hide' : 'Show'} ${ships.length} ships of ${pilotLabel(pilot)}`}
                  className="inline-flex items-center gap-0.5 hover:text-white"
                >
                  +{others}
                  <ChevronDownIcon
                    aria-hidden
                    className={`size-3 transition-transform ${open ? 'rotate-180' : ''}`}
                  />
                </button>
              )}
            </div>
          </div>
          <div className="text-xs text-right">
            <div className="min-h-4">
              {lost && (
                <LossLine
                  value={summary.lossValue}
                  tanked={summary.tanked}
                  killmailId={summary.lossKillmailId}
                />
              )}
            </div>
            <div>
              <DamageLine
                damage={summary.damage}
                kills={summary.kills}
                teamDamage={teamDamage}
                top={summary.damage > 0 && summary.damage === topDamage}
                topKills={summary.kills > 0 && summary.kills === topKills}
              />
            </div>
          </div>
          <Affiliation pilot={pilot} />
        </div>
        {others > 0 && (
          <Collapse open={open}>
            <ul className="pb-2 pl-[60px] pr-4 space-y-1">
              {ships.map((ship, i) => (
                <li key={i} className="flex items-center gap-2 text-xs">
                  <ShipImage shipType={ship.shipType} size={24} />
                  <span className="flex-1 min-w-0 text-orange-400 truncate">
                    {ship.shipType?.name ?? UNKNOWN_SHIP}
                  </span>
                  <span className="text-right">
                    {ship.lossKillmailId && (
                      <LossLine
                        value={ship.lossValue ?? 0}
                        tanked={ship.damageTaken ?? null}
                        killmailId={ship.lossKillmailId}
                      />
                    )}
                    {ship.lossKillmailId && ship.damageDealt > 0 && ' · '}
                    <DamageLine
                      damage={ship.damageDealt}
                      kills={ship.kills}
                      teamDamage={teamDamage}
                      top={false}
                      topKills={false}
                    />
                  </span>
                </li>
              ))}
            </ul>
          </Collapse>
        )}
      </div>
    </li>
  );
}

export default function PilotsTab({
  pilots,
  sortBy = 'losses',
}: {
  pilots: PilotRow[];
  sortBy?: PilotSort;
}) {
  if (pilots.length === 0) {
    return (
      <p className="p-4 text-sm text-ink-muted">No pilots on this team.</p>
    );
  }
  const damages = pilots.map(pilotDamage);
  const teamDamage = damages.reduce((sum, d) => sum + d, 0);
  const topDamage = Math.max(...damages);
  const topKills = Math.max(
    ...pilots.map((pilot) => pilotSummary(pilot.ships).kills),
  );
  return (
    <ul className="divide-y divide-white/5">
      {sortPilots(pilots, sortBy).map((pilot) => (
        <Pilot
          key={pilot.characterId}
          pilot={pilot}
          teamDamage={teamDamage}
          topDamage={topDamage}
          topKills={topKills}
        />
      ))}
    </ul>
  );
}
