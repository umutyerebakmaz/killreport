import type { LiveKillmailScope } from '@/generated/graphql';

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

interface LiveVictim {
  character?: { id: number } | null;
  corporation?: { id: number } | null;
  alliance?: { id: number } | null;
  factionId?: number | null;
}

/**
 * Whether a live killmail is the loss of the entity the page is about: the
 * narrowest one the scope names, as `lossOf` decides for the fetched totals. A
 * place loses nothing.
 */
export function isLossOf(
  victim: LiveVictim | null | undefined,
  scope: LiveKillmailScope | undefined,
): boolean {
  if (!victim || !scope) return false;
  if (scope.characterId) return victim.character?.id === scope.characterId;
  if (scope.corporationId)
    return victim.corporation?.id === scope.corporationId;
  if (scope.allianceId) return victim.alliance?.id === scope.allianceId;
  if (scope.factionId) return victim.factionId === scope.factionId;
  return false;
}

/**
 * A copy of `days` with one live killmail added to its UTC day, its value
 * under what the page's entity lost when `isLoss`.
 */
export function addToDay(
  days: DayTotalsMap,
  killmailTime: string,
  value: number | null | undefined,
  isLoss = false,
): DayTotalsMap {
  const next = new Map(days);
  const date = new Date(killmailTime).toISOString().slice(0, 10);
  const isk = value ?? 0;
  add(next, date, {
    count: 1,
    iskDestroyed: isLoss ? 0 : isk,
    iskLost: isLoss ? isk : 0,
  });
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
