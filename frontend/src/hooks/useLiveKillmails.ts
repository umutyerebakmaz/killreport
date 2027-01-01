'use client';

import type { Killmail } from '@/components/KillmailsTable/types';
import {
  useNewKillmailSubscription,
  type KillmailsDateCountsQuery,
  type LiveKillmailScope,
} from '@/generated/graphql';
import {
  addToDay,
  dayTotalsOf,
  isLossOf,
  type DayTotalsMap,
} from '@/utils/killmailDays';
import {
  bufferRealtimeKillmail,
  mergeRealtimeKillmails,
} from '@/utils/killmailFeed';
import { useMemo, useState } from 'react';

/** How long an arrival stays in the animating set. */
const ANIMATION_MS = 3000;

interface Arrivals {
  killmails: Killmail[];
  days: DayTotalsMap;
  count: number;
}

const NO_ARRIVALS: Arrivals = { killmails: [], days: new Map(), count: 0 };
const NO_IDS: Set<string> = new Set();

export interface LiveKillmailsOptions {
  /** What the list is about; every killmail without one. */
  scope?: LiveKillmailScope;
  /** Whether the list is on screen, unfiltered and on its first page. */
  live: boolean;
  pageSize: number;
  /** The page, day totals and total the queries returned, once they have. */
  fetched: Killmail[] | undefined;
  dateCounts: KillmailsDateCountsQuery['killmailsDateCounts'] | undefined;
  totalCount: number | undefined;
}

/**
 * A killmail list that grows by itself: what the queries returned, with each
 * new killmail in the scope put on top and added to the day's totals.
 */
export function useLiveKillmails({
  scope,
  live,
  pageSize,
  fetched,
  dateCounts,
  totalCount,
}: LiveKillmailsOptions) {
  const [arrivals, setArrivals] = useState(NO_ARRIVALS);
  const [animatingKillmails, setAnimatingKillmails] = useState(NO_IDS);

  // Arrivals belong to the list they came in on. Dropped while rendering, not
  // in an effect, so another list never shows them for a frame.
  const list = JSON.stringify([scope, live, pageSize]);
  const [arrivalsList, setArrivalsList] = useState(list);
  if (arrivalsList !== list) {
    setArrivalsList(list);
    setArrivals(NO_ARRIVALS);
    setAnimatingKillmails(NO_IDS);
  }

  // Apollo pushes each new killmail through onData, so the list is updated from
  // the subscription callback rather than from an effect watching its result.
  useNewKillmailSubscription({
    variables: { scope },
    skip: !live,
    ignoreResults: true,
    onData: ({ data }) => {
      const km = data.data?.newKillmail;
      if (!km) return;

      setArrivals((prev) => ({
        killmails: bufferRealtimeKillmail(prev.killmails, km, pageSize),
        // The day's count and ISK grow together
        days: addToDay(
          prev.days,
          km.killmailTime,
          km.totalValue,
          isLossOf(km.victim, scope),
        ),
        count: prev.count + 1,
      }));

      // Highlight the row, then drop it from the animating set again
      setAnimatingKillmails((prev) => new Set(prev).add(km.id));
      setTimeout(() => {
        setAnimatingKillmails((prev) => {
          const next = new Set(prev);
          next.delete(km.id);
          return next;
        });
      }, ANIMATION_MS);
    },
  });

  // Live arrivals first, then the fetched page — minus anything the query has
  // caught up with, and capped at one page. See utils/killmailFeed.
  const killmails = useMemo(
    () => mergeRealtimeKillmails(arrivals.killmails, fetched ?? [], pageSize),
    [arrivals.killmails, fetched, pageSize],
  );

  // Without the fetched totals the live ones alone would read as the day's.
  const dayTotals = useMemo(
    () => (dateCounts ? dayTotalsOf(dateCounts, arrivals.days) : undefined),
    [dateCounts, arrivals.days],
  );

  return {
    killmails,
    animatingKillmails,
    dayTotals,
    totalCount:
      totalCount === undefined ? undefined : totalCount + arrivals.count,
  };
}
