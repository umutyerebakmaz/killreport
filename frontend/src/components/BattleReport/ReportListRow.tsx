import {
  CalendarDateRangeIcon,
  ClockIcon,
  EyeIcon,
} from '@heroicons/react/24/outline';
import Link from 'next/link';
import { Fragment } from 'react';

import SecurityStatus from '@/components/SecurityStatus/SecurityStatus';
import ShipTierCorner from '@/components/ShipTierCorner/ShipTierCorner';
import Tooltip from '@/components/Tooltip/Tooltip';
import EveImage from '@/components/ui/EveImage';
import {
  durationLabel,
  reportSpanLabel,
  splitForDisplay,
  teamLetter,
  unitLabel,
} from '@/utils/battleReport';
import { formatTimeAgo } from '@/utils/date';
import { formatISK } from '@/utils/formatISK';
import { getShipTier } from '@/utils/shipTier';

import UnitImage from './UnitImage';

const MAX_LOGOS = 4;
const MAX_SHIPS = 16;

interface ListShipType {
  id: number;
  name: string;
  metaGroupId?: number | null;
  dogmaAttributes?: { attribute_id: number; value: number }[] | null;
}

interface ListShip {
  count: number;
  shipType?: ListShipType | null;
}

interface ListUnit {
  key: string;
  alliance?: { id: number; name: string; ticker: string } | null;
  corporation?: { id: number; name: string; ticker: string } | null;
  character?: { id: number; name: string } | null;
  ships?: ListShip[];
}

export interface ReportListRowItem {
  id: string;
  start: string;
  end: string;
  solarSystems: {
    id: number;
    name: string;
    securityStatus?: number | null;
    constellation?: { region?: { id: number; name: string } | null } | null;
  }[];
  /** The saved teams, team A first. */
  teams: ListUnit[][];
  kills?: number | null;
  pilots?: number | null;
  iskDestroyed?: number | null;
  views?: number;
}

/** The unit's own detail page, once its entity is fetched. */
function unitHref(unit: ListUnit): string | null {
  if (unit.alliance) return `/alliances/${unit.alliance.id}`;
  if (unit.corporation) return `/corporations/${unit.corporation.id}`;
  if (unit.character) return `/characters/${unit.character.id}`;
  return null;
}

/**
 * Every hull a team flew, summed over all its units — the ones past the four
 * logos too — most flown first.
 */
function teamShips(units: ListUnit[]) {
  const byType = new Map<number, { count: number; shipType: ListShipType }>();
  for (const unit of units)
    for (const { count, shipType } of unit.ships ?? []) {
      if (!shipType) continue;
      const entry = byType.get(shipType.id);
      if (entry) entry.count += count;
      else byType.set(shipType.id, { count, shipType });
    }
  return [...byType.values()].sort(
    (a, b) => b.count - a.count || a.shipType.id - b.shipType.id,
  );
}

/**
 * A team's hulls, as the killmail page's item grid draws its items: the type
 * icon on a square tile, the count on solid black in the bottom right, left
 * off at 1, and the name in the tooltip. Smaller than that grid's 64px, so a
 * team's fleet fits under its logos.
 */
function TeamShips({ label, units }: { label: string; units: ListUnit[] }) {
  const { shown, hidden } = splitForDisplay(teamShips(units), MAX_SHIPS);
  if (shown.length === 0) return null;
  return (
    <ul aria-label={`${label} ships`} className="grid grid-cols-8 gap-1 w-max">
      {shown.map(({ count, shipType }) => (
        <li key={shipType.id}>
          <Tooltip content={`${count} x ${shipType.name}`} position="top">
            <div className="relative size-8 bg-white/5">
              {/* The killmail row's tier corner: faction, T2 and T3 lines
                  fading from the top left, brown for Tech I. */}
              <ShipTierCorner tier={getShipTier(shipType)} />
              <EveImage
                kind="type"
                id={shipType.id}
                name={shipType.name}
                size={32}
              />
              {count > 1 && (
                <span className="absolute bottom-0 right-0 px-0.5 text-[10px] leading-3 text-gray-200 bg-black">
                  {count}
                </span>
              )}
            </div>
          </Tooltip>
        </li>
      ))}
      {hidden > 0 && (
        <li
          aria-label={`and ${hidden} more`}
          className="flex items-center justify-center text-xs size-8 bg-white/5 text-ink-muted tabular-nums"
        >
          +{hidden}
        </li>
      )}
    </ul>
  );
}

/** A team: its unit logos, and under them the hulls the whole team flew. */
function Team({ label, units }: { label: string; units: ListUnit[] }) {
  const { shown, hidden } = splitForDisplay(units, MAX_LOGOS);
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1">
        {shown.map((unit) => {
          const { name, ticker } = unitLabel(unit);
          const href = unitHref(unit);
          const image = <UnitImage unit={unit} name={name} size={32} />;
          return (
            <Tooltip
              key={unit.key}
              content={ticker ? `${name} [${ticker}]` : name}
              position="top"
            >
              {href ? (
                <Link href={href} prefetch={false} className="block shrink-0">
                  {image}
                </Link>
              ) : (
                <span className="block shrink-0">{image}</span>
              )}
            </Tooltip>
          );
        })}
        {hidden > 0 && (
          <span
            aria-label={`and ${hidden} more`}
            className="text-xs text-ink-muted tabular-nums"
          >
            +{hidden}
          </span>
        )}
      </div>
      <TeamShips label={label} units={units} />
    </div>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-right">
      <div className="text-sm font-medium text-white tabular-nums">{value}</div>
      <div className="text-[11px] text-ink-faint">{label}</div>
    </div>
  );
}

/**
 * The place a fight was in, coloured as on the most valuable killmail card:
 * the system orange, as the killmail row links it, and its region blue.
 */
const SYSTEM_LINK =
  'font-medium text-orange-400 transition-colors hover:text-orange-500';
const REGION_LINK =
  'font-medium text-blue-400 transition-colors hover:text-blue-500';

const count = (n: number | null | undefined) =>
  n === null || n === undefined ? '—' : n.toLocaleString('en-US');

/**
 * One saved Battle Report in the list. The whole row opens the report, but a
 * link cannot hold the logos' own links, so the report link is a layer over
 * the row and the logos sit above it.
 */
export default function ReportListRow({ item }: { item: ReportListRowItem }) {
  const systems = item.solarSystems.map((system) => system.name).join(', ');
  const span = reportSpanLabel(item.start, item.end);
  const [first, ...others] = item.solarSystems;
  const firstRegion = first.constellation?.region;
  return (
    <div className="relative grid gap-3 px-4 py-3 transition-colors border-b border-white/5 hover:bg-white/5 md:grid-cols-[1fr_auto] md:items-center">
      <Link
        href={`/battle-reports/${item.id}`}
        aria-label={`Battle report: ${systems}, ${span}`}
        className="absolute inset-0"
      />
      <div className="min-w-0 space-y-1.5">
        {/* The first system with its security status and region; the rest
            counted, their names in the tooltip. A fight across eight systems
            spelled out every one of them. Above the row's report link, like
            the logos, so each name opens its page. */}
        <div className="relative z-10 flex flex-wrap items-baseline gap-x-1.5 w-fit">
          <Tooltip content="Show Solar System Info" position="top">
            <Link
              href={`/solar-systems/${first.id}`}
              className={SYSTEM_LINK}
              prefetch={false}
            >
              {first.name}
            </Link>
          </Tooltip>
          {typeof first.securityStatus === 'number' && (
            <SecurityStatus securityStatus={first.securityStatus} />
          )}
          {firstRegion && (
            <>
              <span aria-hidden className="text-ink-muted">
                ·
              </span>
              <Tooltip content="Show Region Info" position="top">
                <Link
                  href={`/regions/${firstRegion.id}`}
                  className={REGION_LINK}
                  prefetch={false}
                >
                  {firstRegion.name}
                </Link>
              </Tooltip>
            </>
          )}
          {others.length > 0 && (
            <Tooltip
              content={others.map((system) => system.name).join(', ')}
              position="top"
            >
              <span
                aria-label={`and ${others.length} more systems`}
                className="text-sm text-ink-muted tabular-nums"
              >
                +{others.length}
              </span>
            </Tooltip>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-ink-muted tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDateRangeIcon aria-hidden className="size-4 shrink-0" />
            <span>{span}</span>
            <span className="text-ink-faint">{formatTimeAgo(item.start)}</span>
          </span>
          {/* Above the report link, or the hover would never reach it. */}
          <span className="relative z-10">
            <Tooltip content="Duration" position="top">
              <span
                aria-label="Duration"
                className="inline-flex items-center gap-1"
              >
                <ClockIcon aria-hidden className="size-4 shrink-0" />
                {durationLabel(item.start, item.end)}
              </span>
            </Tooltip>
          </span>
          {item.views !== undefined && (
            <span className="relative z-10">
              <Tooltip content="Views" position="top">
                <span
                  aria-label="Views"
                  className="inline-flex items-center gap-1"
                >
                  <EyeIcon aria-hidden className="size-4 shrink-0" />
                  {item.views.toLocaleString('en-US')}
                </span>
              </Tooltip>
            </span>
          )}
        </div>
        <div className="relative z-10 flex flex-wrap items-start gap-4 w-fit">
          {item.teams.map((units, index) => (
            <Fragment key={index}>
              {index > 0 && (
                <span className="pt-2 text-xs text-ink-faint">vs</span>
              )}
              <Team label={`Team ${teamLetter(index)}`} units={units} />
            </Fragment>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-6">
        <Total label="pilots" value={count(item.pilots)} />
        <Total label="kills" value={count(item.kills)} />
        <Total
          label="ISK destroyed"
          value={
            item.iskDestroyed === null || item.iskDestroyed === undefined
              ? '—'
              : formatISK(item.iskDestroyed)
          }
        />
      </div>
    </div>
  );
}
