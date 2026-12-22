/** What a day's header in a killmail table shows, over every page of the day. */
export interface DayTotals {
  count: number;
  /** Without the page's own entity's losses, where the page is about one. */
  iskDestroyed: number;
  /** What the page's entity lost; 0 on pages about none. */
  iskLost: number;
}

export type DayTotalsMap = ReadonlyMap<string, DayTotals>;

function add(map: Map<string, DayTotals>, date: string, more: DayTotals) {
  const day = map.get(date);
  map.set(date, {
    count: (day?.count ?? 0) + more.count,
    iskDestroyed: (day?.iskDestroyed ?? 0) + more.iskDestroyed,
    iskLost: (day?.iskLost ?? 0) + more.iskLost,
  });
}

/**
 * A copy of `days` with one live killmail added to its UTC day. The feed runs
 * only unfiltered, so there is no entity whose loss it could be.
 */
export function addToDay(
  days: DayTotalsMap,
  killmailTime: string,
  value: number | null | undefined,
): DayTotalsMap {
  const next = new Map(days);
  const date = new Date(killmailTime).toISOString().slice(0, 10);
  add(next, date, { count: 1, iskDestroyed: value ?? 0, iskLost: 0 });
  return next;
}

/** The fetched day totals by date, with the live killmails' added on top. */
export function dayTotalsOf(
  fetched: readonly ({ date: string } & DayTotals)[] | undefined,
  live?: DayTotalsMap,
): DayTotalsMap {
  const map = new Map<string, DayTotals>();
  fetched?.forEach(({ date, count, iskDestroyed, iskLost }) =>
    add(map, date, { count, iskDestroyed, iskLost }),
  );
  live?.forEach((totals, date) => add(map, date, totals));
  return map;
}
