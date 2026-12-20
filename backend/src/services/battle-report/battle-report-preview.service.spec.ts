import { beforeEach, describe, expect, it, vi } from 'vitest';

const { prisma, data } = vi.hoisted(() => ({
  prisma: { solarSystem: { findMany: vi.fn() } },
  data: { getBattleRaw: vi.fn(), countBattleKills: vi.fn() },
}));

vi.mock('@services/prisma', () => ({ default: prisma }));
vi.mock('./battle-report-data.service', () => data);
vi.mock('./battle-report-list.service', () => ({
  invalidateBattleReportListPage: vi.fn(),
}));

import { previewBattleReport } from './battle-report-preview.service';
import type { BattleRangeStats } from './types';

const NOW = new Date('2026-12-19T12:00:00.000Z');
const row = (systemId: number, start: string, end: string) => ({
  systemId,
  start: `2026-12-19T${start}:00.000Z`,
  end: `2026-12-19T${end}:00.000Z`,
});
// The user's example: one row with kills, two without.
const INPUT = [
  row(30001, '00:00', '01:00'),
  row(30002, '01:00', '02:00'),
  row(30003, '01:00', '02:00'),
];
const stats = (killCount: number): BattleRangeStats => ({
  killCount,
  pilotCount: killCount,
  iskLost: killCount * 9_000_000,
  firstKillAt: killCount ? '2026-12-19T00:04:00.000Z' : null,
  lastKillAt: killCount ? '2026-12-19T00:05:00.000Z' : null,
});

beforeEach(() => {
  vi.clearAllMocks();
  prisma.solarSystem.findMany.mockResolvedValue([
    { id: 30001 },
    { id: 30002 },
    { id: 30003 },
  ]);
  data.countBattleKills.mockResolvedValue(4);
  data.getBattleRaw.mockResolvedValue({
    ranges: [stats(4), stats(0), stats(0)],
  });
});

describe('previewBattleReport', () => {
  it('gives each row its own totals, in the order typed, without merging', async () => {
    const preview = await previewBattleReport(INPUT, NOW);

    expect(preview.killCount).toBe(4);
    expect(preview.withinLimits).toBe(true);
    expect(preview.ranges.map((r) => r.systemId)).toEqual([
      30001, 30002, 30003,
    ]);
    expect(preview.ranges[0]).toMatchObject({
      killCount: 4,
      stats: stats(4),
    });
    // A row without kills still shows, with zeros and no times.
    expect(preview.ranges[1]).toMatchObject({ killCount: 0, stats: stats(0) });
    // The rows go to the aggregation as typed: three ranges, not merged.
    const [rows, now] = data.getBattleRaw.mock.calls[0];
    expect(rows).toHaveLength(3);
    expect(now).toBe(NOW);
  });

  it('keeps two overlapping rows in the same system apart', async () => {
    const overlapping = [
      row(30001, '00:00', '01:00'),
      row(30001, '00:30', '01:30'),
    ];
    data.getBattleRaw.mockResolvedValue({ ranges: [stats(4), stats(2)] });

    const preview = await previewBattleReport(overlapping, NOW);

    expect(preview.ranges).toHaveLength(2);
    expect(data.getBattleRaw.mock.calls[0][0]).toHaveLength(2);
  });

  it('is not within limits without kills', async () => {
    data.countBattleKills.mockResolvedValue(0);
    data.getBattleRaw.mockResolvedValue({
      ranges: [stats(0), stats(0), stats(0)],
    });

    const preview = await previewBattleReport(INPUT, NOW);

    expect(preview.withinLimits).toBe(false);
    expect(preview.killCount).toBe(0);
  });

  it('counts only, row by row, past 5000 kills', async () => {
    data.countBattleKills.mockImplementation(async (ranges: unknown[]) =>
      ranges.length === 3 ? 6000 : 2000,
    );

    const preview = await previewBattleReport(INPUT, NOW);

    expect(preview.withinLimits).toBe(false);
    expect(preview.killCount).toBe(6000);
    expect(data.getBattleRaw).not.toHaveBeenCalled();
    expect(preview.ranges.map((r) => r.killCount)).toEqual([2000, 2000, 2000]);
    expect(preview.ranges.every((r) => r.stats === null)).toBe(true);
  });

  it('accepts exactly 5000 kills', async () => {
    data.countBattleKills.mockResolvedValue(5000);
    await expect(previewBattleReport(INPUT, NOW)).resolves.toMatchObject({
      withinLimits: true,
    });
  });

  it('rejects an unknown system and names it', async () => {
    prisma.solarSystem.findMany.mockResolvedValue([{ id: 30001 }]);
    await expect(previewBattleReport(INPUT, NOW)).rejects.toMatchObject({
      extensions: { code: 'BAD_USER_INPUT' },
      message: expect.stringContaining('30002'),
    });
    expect(data.countBattleKills).not.toHaveBeenCalled();
  });

  it('rejects the whole request for a malformed row', async () => {
    await expect(
      previewBattleReport([row(30001, '02:00', '01:00')], NOW),
    ).rejects.toMatchObject({ extensions: { code: 'BAD_USER_INPUT' } });
  });
});
