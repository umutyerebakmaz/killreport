import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Options = {
  skip: boolean;
  variables: { scope?: object };
  onData: (options: { data: { data: unknown } }) => void;
};
const subscription = vi.fn<(options: Options) => unknown>(() => ({}));

vi.mock('@/generated/graphql', () => ({
  useNewKillmailSubscription: (options: Options) => subscription(options),
}));

import type { Killmail } from '@/components/KillmailsTable/types';

import {
  useLiveKillmails,
  type LiveKillmailsOptions,
} from './useLiveKillmails';

const ALLIANCE = 13;
const DAY = '2026-12-22';
const DATE_COUNTS = [
  { date: DAY, count: 10, iskDestroyed: 1_000, iskLost: 100 },
];
const FETCHED = [{ id: '1' }] as unknown as Killmail[];

const PROPS: LiveKillmailsOptions = {
  scope: { allianceId: ALLIANCE },
  live: true,
  pageSize: 25,
  fetched: FETCHED,
  dateCounts: DATE_COUNTS,
  totalCount: 500,
};

function setup(props: Partial<LiveKillmailsOptions> = {}) {
  return renderHook((next: LiveKillmailsOptions) => useLiveKillmails(next), {
    initialProps: { ...PROPS, ...props },
  });
}

function arrive(id: string, victimAlliance = 7) {
  const newKillmail = {
    id,
    killmailTime: `${DAY}T12:00:00Z`,
    totalValue: 250,
    victim: { alliance: { id: victimAlliance } },
  };
  act(() =>
    subscription.mock.lastCall?.[0].onData({ data: { data: { newKillmail } } }),
  );
}

const ids = (killmails: Killmail[]) => killmails.map((km) => km.id);

beforeEach(() => {
  vi.useFakeTimers();
  subscription.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('useLiveKillmails', () => {
  it('subscribes with the scope while live, and not otherwise', () => {
    const { rerender } = setup();
    expect(subscription.mock.lastCall?.[0]).toMatchObject({
      skip: false,
      variables: { scope: { allianceId: ALLIANCE } },
    });

    rerender({ ...PROPS, live: false });
    expect(subscription.mock.lastCall?.[0].skip).toBe(true);
  });

  it('puts an arrival on top and counts it everywhere', () => {
    const { result } = setup();
    arrive('2');

    expect(ids(result.current.killmails)).toEqual(['2', '1']);
    expect(result.current.totalCount).toBe(501);
    expect(result.current.dayTotals?.get(DAY)).toEqual({
      count: 11,
      iskDestroyed: 1_250,
      iskLost: 100,
    });
  });

  it("adds the entity's own loss to the ISK lost", () => {
    const { result } = setup();
    arrive('2', ALLIANCE);

    expect(result.current.dayTotals?.get(DAY)).toEqual({
      count: 11,
      iskDestroyed: 1_000,
      iskLost: 350,
    });
  });

  it('fills an empty list', () => {
    const { result } = setup({ fetched: [], dateCounts: [], totalCount: 0 });
    arrive('2');

    expect(ids(result.current.killmails)).toEqual(['2']);
    expect(result.current.totalCount).toBe(1);
  });

  it('animates an arrival for three seconds', () => {
    const { result } = setup();
    arrive('2');
    expect(result.current.animatingKillmails.has('2')).toBe(true);

    act(() => vi.advanceTimersByTime(3_000));
    expect(result.current.animatingKillmails.has('2')).toBe(false);
  });

  it('shows no totals of its own before the fetched ones are in', () => {
    const { result } = setup({ dateCounts: undefined, totalCount: undefined });
    arrive('2');

    expect(result.current.dayTotals).toBeUndefined();
    expect(result.current.totalCount).toBeUndefined();
  });

  it.each<[string, Partial<LiveKillmailsOptions>]>([
    ['the feed stops', { live: false }],
    ['the scope changes', { scope: { allianceId: 99 } }],
    ['the page size changes', { pageSize: 50 }],
  ])('drops the arrivals when %s, for good', (_, change) => {
    const { result, rerender } = setup();
    arrive('2');

    rerender({ ...PROPS, ...change });
    expect(ids(result.current.killmails)).toEqual(['1']);
    expect(result.current.totalCount).toBe(500);

    rerender(PROPS);
    expect(ids(result.current.killmails)).toEqual(['1']);
  });

  it('keeps the arrivals when the same scope comes as a new object', () => {
    const { result, rerender } = setup();
    arrive('2');
    rerender({ ...PROPS, scope: { allianceId: ALLIANCE } });

    expect(ids(result.current.killmails)).toEqual(['2', '1']);
  });
});
