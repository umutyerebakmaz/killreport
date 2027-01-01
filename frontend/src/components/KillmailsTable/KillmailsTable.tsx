'use client';

import Loader from '@/components/Loader';
import RollingNumber from '@/components/RollingNumber/RollingNumber';
import Tooltip from '@/components/Tooltip/Tooltip';
import { formatISK } from '@/utils/formatISK';
import {
  ArrowTrendingDownIcon,
  ArrowTrendingUpIcon,
} from '@heroicons/react/24/outline';
import { useMemo } from 'react';
import KillmailRow from './KillmailRow';
import { Killmail, KillmailsTableProps } from './types';

/**
 * A day's ISK figure. The colour tells destroyed from lost; the words are
 * in the tooltip, and in the text for screen readers.
 */
function DayIsk({
  value,
  label,
  className,
}: {
  value: number;
  label: string;
  className: string;
}) {
  return (
    <Tooltip content={label} position="top">
      <span className={`cursor-help tabular-nums ${className}`}>
        <RollingNumber value={value} format={formatISK} />
        <span className="sr-only"> {label}</span>
      </span>
    </Tooltip>
  );
}

/** The day's ISK destroyed minus lost, with a market arrow for its direction. */
function DayBalance({ value }: { value: number }) {
  const up = value > 0;
  const Icon = up ? ArrowTrendingUpIcon : ArrowTrendingDownIcon;
  return (
    <Tooltip content="ISK balance: destroyed minus lost" position="top">
      <span
        className={`inline-flex items-baseline gap-1 cursor-help tabular-nums ${
          up ? 'text-green-500' : 'text-destroyed'
        }`}
      >
        {/* self-center keeps the icon out of the baseline, so the figure sits
            on the same line as the ones beside it. */}
        <Icon aria-hidden className="self-center size-4 shrink-0" />
        {up ? '+' : '−'}
        <RollingNumber value={Math.abs(value)} format={formatISK} />
        <span className="sr-only"> ISK balance</span>
      </span>
    </Tooltip>
  );
}

export default function KillmailsTable({
  killmails,
  animatingKillmails = new Set(),
  loading = false,
  characterId,
  corporationId,
  allianceId,
  dayTotals,
  showBalance = false,
  totalCount,
}: KillmailsTableProps) {
  // Group killmails by date inside component
  const groupedKillmails = useMemo(() => {
    return killmails.reduce(
      (groups, km) => {
        const dateObj = new Date(km.killmailTime);
        const date = dateObj.toISOString().split('T')[0]; // YYYY-MM-DD format
        if (!groups[date]) {
          groups[date] = [];
        }
        groups[date].push(km);
        return groups;
      },
      {} as Record<string, Killmail[]>,
    );
  }, [killmails]);

  if (loading) {
    return <Loader size="md" text="Loading killmails..." className="py-12" />;
  }

  if (killmails.length === 0) {
    return (
      <div className="py-12 text-center text-ink-muted">No killmails found</div>
    );
  }

  return (
    <div className="space-y-8">
      {Object.entries(groupedKillmails).map(([date, dateKillmails], index) => {
        const rows = dateKillmails as Killmail[];
        const day = dayTotals?.get(date);
        const dayCount = day?.count ?? rows.length;
        // With kills only or losses only, the balance is that one figure: it
        // stands alone rather than repeat it.
        const balanceOnly = showBalance && (!day?.iskDestroyed || !day.iskLost);

        return (
          <div key={date} className="space-y-3">
            {/* Date Header: one text size throughout, set here. */}
            <h2 className="flex items-baseline gap-2 text-sm font-medium">
              <span className="text-gray-200">{date}</span>
              <span className="font-normal tabular-nums text-ink-muted">
                (<RollingNumber value={dayCount} />{' '}
                {dayCount === 1 ? 'killmail' : 'killmails'})
              </span>
              {/* Only from the day's own total: the sum of this page's rows
                  would read as the whole day's. */}
              {day && !balanceOnly && day.iskDestroyed > 0 && (
                <DayIsk
                  value={day.iskDestroyed}
                  label="ISK destroyed"
                  className="text-isk"
                />
              )}
              {day && !balanceOnly && day.iskLost > 0 && (
                <DayIsk
                  value={day.iskLost}
                  label="ISK lost"
                  className="text-destroyed"
                />
              )}
              {showBalance && day && day.iskDestroyed !== day.iskLost && (
                <DayBalance value={day.iskDestroyed - day.iskLost} />
              )}
              {index === 0 && totalCount !== undefined && totalCount > 0 && (
                <span className="ml-auto font-normal tabular-nums text-ink-muted">
                  Total: <RollingNumber value={totalCount} /> killmails
                </span>
              )}
            </h2>

            {/* Table for this date */}
            <div className="border border-white/10">
              <table className="table w-full table-fixed">
                <colgroup>
                  <col className="w-10" />
                  <col className="w-30" />
                  <col className="w-30" />
                  <col className="w-30" />
                  <col className="w-30" />
                  <col className="w-12" />
                </colgroup>
                <thead className="bg-surface-inset">
                  <tr>
                    <th className="text-left th-cell">Time</th>
                    <th className="text-left th-cell">Ship</th>
                    <th className="text-left th-cell">System</th>
                    <th className="text-left th-cell">Victim</th>
                    <th className="text-left th-cell">Final Blow</th>
                    <th className="text-left th-cell">Attackers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {rows.map((km) => (
                    <KillmailRow
                      key={km.id}
                      killmail={km}
                      isAnimating={animatingKillmails.has(km.id)}
                      characterId={characterId}
                      corporationId={corporationId}
                      allianceId={allianceId}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}
