import { describe, expect, it } from 'vitest';

import { drawLoss, type TimelineChartLoss } from './TimelineChart';

const api = {
  value: (dimension: number) => [1_000, 0][dimension],
  coord: () => [100, 50],
};

const loss = (hull: TimelineChartLoss['hull']): TimelineChartLoss => ({
  killmailId: 1,
  at: 1_000,
  team: 0,
  pilot: 'Felix',
  characterId: 90000001,
  corporation: null,
  alliance: null,
  hull,
  system: 'Jita',
  security: 0.9,
  value: 1,
  damageTaken: 1,
});

type Child = {
  type: string;
  shape?: { width: number; height: number };
  style?: { text?: string };
};
const children = (l: TimelineChartLoss) =>
  (drawLoss(l, api) as { children: Child[] }).children;
const cornerLines = (cs: Child[]) =>
  cs.filter(
    (c) => c.type === 'rect' && (c.shape?.width === 1 || c.shape?.height === 1),
  );
const questionMark = (cs: Child[]) =>
  cs.find((c) => c.type === 'text' && c.style?.text === '?');

describe('drawLoss', () => {
  it('draws a missing hull as ShipImage does: a question mark, no tier corner', () => {
    const cs = children(loss(null));
    expect(questionMark(cs)).toBeDefined();
    expect(cornerLines(cs)).toHaveLength(0);
  });

  it('draws a known hull with its tier corner and no question mark', () => {
    const cs = children(loss({ id: 587, name: 'Rifter', metaGroupId: 1 }));
    expect(questionMark(cs)).toBeUndefined();
    expect(cornerLines(cs)).toHaveLength(2);
  });
});
