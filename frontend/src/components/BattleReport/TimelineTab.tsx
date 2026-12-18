'use client';

import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';

import {
  corporationLabel,
  destroyedOverTime,
  formatDamage,
  formatLossTime,
  pilotLabel,
  spansMultipleUtcDays,
  teamLetter,
  UNKNOWN_SHIP,
  type Teams,
} from '@/utils/battleReport';
import SecurityStatus from '@/components/SecurityStatus/SecurityStatus';
import { formatISK } from '@/utils/formatISK';

import ShipImage, {
  type ShipImageType,
} from '@/components/ShipImage/ShipImage';
import { TEAM_HEX } from './teamColors';
import TimelineChart, { type TimelineChartLoss } from './TimelineChart';

export interface LossRow {
  killmailId: number;
  time: string;
  unitKey: string;
  attackerUnitKeys: string[];
  corporationId: number;
  character?: { id: number; name: string } | null;
  corporation?: { id: number; name: string; ticker: string } | null;
  alliance?: { id: number; name: string; ticker: string } | null;
  shipType?: (ShipImageType & { group?: { name: string } | null }) | null;
  value: number;
  damageTaken: number;
  solarSystem: {
    id: number;
    name: string;
    securityStatus?: number | null;
  };
}

const lossLabel = (loss: LossRow) =>
  loss.character
    ? pilotLabel({ characterId: loss.character.id, character: loss.character })
    : corporationLabel(loss);

const minuteOf = (iso: string) => iso.slice(0, 16);

/**
 * The fight in time: the chart above (ISK destroyed per team and every ship
 * lost), and below it every loss in time order, each in its own team's
 * column, so what happened on both sides in the same minute sits side by
 * side. Zooming the chart narrows the list to the same span.
 */
export default function TimelineTab({
  losses,
  teams,
  grid,
}: {
  /** Every loss of the report; units on no team are left out. */
  losses: LossRow[];
  teams: Teams;
  /** The page's team grid classes, so columns line up with the team cards. */
  grid: string;
}) {
  const [range, setRange] = useState<[number, number] | null>(null);
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const [resetSignal, setResetSignal] = useState(0);

  const teamOf = useMemo(() => {
    const map = new Map<string, number>();
    teams.forEach((team, index) => team.forEach((key) => map.set(key, index)));
    return map;
  }, [teams]);

  const placed = useMemo(
    () =>
      losses
        .filter((loss) => teamOf.has(loss.unitKey))
        .sort((x, y) => Date.parse(x.time) - Date.parse(y.time)),
    [losses, teamOf],
  );

  const chartLosses: TimelineChartLoss[] = useMemo(
    () =>
      placed.map((loss) => ({
        killmailId: loss.killmailId,
        at: Date.parse(loss.time),
        team: teamOf.get(loss.unitKey) ?? 0,
        pilot: lossLabel(loss),
        characterId: loss.character?.id ?? null,
        corporation: loss.corporation ?? null,
        alliance: loss.alliance ?? null,
        hull: loss.shipType
          ? {
              id: loss.shipType.id,
              name: loss.shipType.name,
              // The tier inputs, so the chart draws the corner and icon.
              metaGroupId: loss.shipType.metaGroupId,
              dogmaAttributes: loss.shipType.dogmaAttributes,
              group: loss.shipType.group?.name,
            }
          : null,
        system: loss.solarSystem.name,
        security: loss.solarSystem.securityStatus ?? null,
        value: loss.value,
        damageTaken: loss.damageTaken,
      })),
    [placed, teamOf],
  );

  const destroyed = useMemo(
    () => destroyedOverTime(placed, teams),
    [placed, teams],
  );

  const onPick = useCallback((killmailId: number) => {
    setHighlighted(killmailId);
    document
      .getElementById(`loss-${killmailId}`)
      ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);

  if (placed.length === 0) {
    return <p className="p-4 text-sm text-ink-muted">No losses.</p>;
  }

  const shown = range
    ? placed.filter((loss) => {
        const at = Date.parse(loss.time);
        return at >= range[0] && at <= range[1];
      })
    : placed;
  const withDate = spansMultipleUtcDays(placed.map((loss) => loss.time));

  // Rows of the stream: a minute heading whenever the minute changes, then
  // the loss in its team's column and empty cells in the others.
  const rows: ({ minute: string } | { loss: LossRow; team: number })[] = [];
  let minute = '';
  for (const loss of shown) {
    if (minuteOf(loss.time) !== minute) {
      minute = minuteOf(loss.time);
      rows.push({ minute: formatLossTime(loss.time, withDate).slice(0, -3) });
    }
    rows.push({ loss, team: teamOf.get(loss.unitKey) ?? 0 });
  }

  return (
    <div>
      <div className="px-2 pt-2">
        <TimelineChart
          losses={chartLosses}
          teamCount={teams.length}
          destroyed={destroyed}
          highlighted={highlighted}
          onRange={setRange}
          onPick={onPick}
          resetSignal={resetSignal}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm border-y border-white/10 text-ink-muted">
        <span>
          {range ? 'Zoomed to ' : 'The whole fight · '}
          <span className="text-white tabular-nums">{shown.length}</span>{' '}
          {shown.length === 1 ? 'loss' : 'losses'}
        </span>
        {range && (
          <button
            type="button"
            onClick={() => setResetSignal((n) => n + 1)}
            className="button button-secondary button-sm"
          >
            Show the whole fight
          </button>
        )}
      </div>
      <ul className={`grid ${grid}`}>
        {rows.map((row, i) =>
          'minute' in row ? (
            <li
              key={`m${i}`}
              className="px-4 py-1 text-xs col-span-full text-ink-muted bg-surface tabular-nums"
            >
              {row.minute}
            </li>
          ) : (
            teams.map((_, column) =>
              column === row.team ? (
                <LossItem
                  key={row.loss.killmailId}
                  loss={row.loss}
                  team={row.team}
                  withDate={withDate}
                  active={highlighted === row.loss.killmailId}
                  onHover={setHighlighted}
                />
              ) : (
                <li
                  key={`${row.loss.killmailId}-${column}`}
                  aria-hidden
                  // The page ground, as the loss rows and minute headings sit
                  // on: the panel's grey showed through an empty side.
                  className="hidden md:block bg-ground"
                />
              ),
            )
          ),
        )}
      </ul>
    </div>
  );
}

function LossItem({
  loss,
  team,
  withDate,
  active,
  onHover,
}: {
  loss: LossRow;
  team: number;
  withDate: boolean;
  active: boolean;
  onHover: (killmailId: number | null) => void;
}) {
  return (
    // The killmail table's loss red over the page ground, as the Pilots rows.
    <li id={`loss-${loss.killmailId}`} className="bg-ground">
      <Link
        href={`/killmails/${loss.killmailId}`}
        prefetch={false}
        onMouseEnter={() => onHover(loss.killmailId)}
        onMouseLeave={() => onHover(null)}
        // The loss the chart points at looks as the row does under the
        // pointer: the killmail table's deeper red, no frame of its own.
        className={`flex items-center gap-3 px-4 py-2 text-sm transition-colors hover:bg-red-500/20 ${
          active ? 'bg-red-500/20' : 'bg-red-500/15'
        }`}
      >
        {/* On a phone the columns stack: the swatch says whose loss it is. */}
        <span
          aria-label={`Team ${teamLetter(team)}`}
          className="md:hidden size-2 shrink-0"
          style={{ backgroundColor: TEAM_HEX[team] }}
        />
        <ShipImage shipType={loss.shipType} size={32} />
        {/* Spaced as the Pilots rows, so the two tabs share one row height. */}
        <div className="flex-1 min-w-0">
          <div className="truncate text-ink-muted">{lossLabel(loss)}</div>
          <div className="text-xs text-orange-400 truncate">
            {loss.shipType?.name ?? UNKNOWN_SHIP}
          </div>
        </div>
        <div className="text-xs text-right tabular-nums">
          <div className="text-ink-faint">
            {formatLossTime(loss.time, withDate)} ·{' '}
            {/* Orange with its security status, as every system on the site. */}
            <span className="text-orange-400">{loss.solarSystem.name}</span>{' '}
            <SecurityStatus
              securityStatus={loss.solarSystem.securityStatus}
              size="inherit"
            />
          </div>
          <div>
            <span className="text-destroyed">
              {formatDamage(loss.damageTaken)} tanked
            </span>
            <span className="text-ink-faint">, </span>
            <span className="text-destroyed">{formatISK(loss.value)}</span>
          </div>
        </div>
      </Link>
    </li>
  );
}
