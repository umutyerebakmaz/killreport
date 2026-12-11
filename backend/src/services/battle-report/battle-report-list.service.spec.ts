import { beforeEach, describe, expect, it, vi } from 'vitest';

const { prisma, redis } = vi.hoisted(() => ({
  prisma: {
    battleReport: { findMany: vi.fn(), count: vi.fn() },
    $queryRaw: vi.fn(),
  },
  redis: { get: vi.fn(), setex: vi.fn(), del: vi.fn() },
}));

vi.mock('@services/prisma', () => ({ default: prisma }));
vi.mock('@services/redis', () => ({ default: redis }));

import {
  BATTLE_REPORT_PAGE_SIZE,
  invalidateBattleReportListPage,
  listBattleReports,
} from './battle-report-list.service';

const CREATED = new Date('2026-12-10T20:00:00.000Z');
const row = (
  id: string,
  stats: Partial<Record<string, number | null>> = {},
) => ({
  id,
  created_at: CREATED,
  ranges: [
    {
      systemId: 30004696,
      start: '2026-12-05T15:00:00.000Z',
      end: '2026-12-05T17:00:00.000Z',
    },
  ],
  teams: [['alliance:1'], ['alliance:2']],
  kills: 292,
  pilots: 269,
  isk_destroyed: 12.76e9,
  unit_ships: { 'alliance:1': [[587, 3]] },
  views: 12,
  ...stats,
});

beforeEach(() => {
  vi.clearAllMocks();
  redis.get.mockResolvedValue(null);
  prisma.battleReport.findMany.mockResolvedValue([row('0sjPh7M5aU')]);
  prisma.battleReport.count.mockResolvedValue(1);
});

describe('listBattleReports', () => {
  it('reads the newest reports first, 25 to a page', async () => {
    await listBattleReports(1);
    expect(BATTLE_REPORT_PAGE_SIZE).toBe(25);
    expect(prisma.battleReport.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
        skip: 0,
        take: 25,
      }),
    );
  });

  it('treats a page below 1 as page 1', async () => {
    const page = await listBattleReports(0);
    expect(page.currentPage).toBe(1);
    expect(prisma.battleReport.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0 }),
    );
  });

  it('returns an empty page past the last one', async () => {
    prisma.battleReport.findMany.mockResolvedValue([]);
    prisma.battleReport.count.mockResolvedValue(30);
    const page = await listBattleReports(3);
    expect(page).toMatchObject({
      items: [],
      currentPage: 3,
      totalPages: 2,
      totalCount: 30,
    });
  });

  it('returns an empty list when no report exists', async () => {
    prisma.battleReport.findMany.mockResolvedValue([]);
    prisma.battleReport.count.mockResolvedValue(0);
    const page = await listBattleReports(1);
    expect(page).toMatchObject({ items: [], totalPages: 0, totalCount: 0 });
  });

  it('maps a row to an item, keeping null totals', async () => {
    prisma.battleReport.findMany.mockResolvedValue([
      row('abcDEF1234', {
        kills: null,
        pilots: null,
        isk_destroyed: null,
        unit_ships: null,
      }),
    ]);
    const [item] = (await listBattleReports(1)).items;
    expect(item).toMatchObject({
      id: 'abcDEF1234',
      kills: null,
      pilots: null,
      iskDestroyed: null,
      unitShips: null,
      teams: [['alliance:1'], ['alliance:2']],
    });
    expect(item.createdAt).toEqual(CREATED);
    expect(item.ranges[0].systemId).toBe(30004696);
  });

  it('caches a page for 60 seconds under its page number', async () => {
    await listBattleReports(1);
    expect(redis.setex).toHaveBeenCalledWith(
      'battle-report:list:1',
      60,
      expect.any(String),
    );
  });

  it('serves a cached page without reading the database', async () => {
    await listBattleReports(1);
    redis.get.mockResolvedValue(redis.setex.mock.calls[0][2]);
    vi.mocked(prisma.battleReport.findMany).mockClear();

    const page = await listBattleReports(1);
    expect(prisma.battleReport.findMany).not.toHaveBeenCalled();
    expect(page.items[0].createdAt).toEqual(CREATED);
    expect(page.items[0].ranges[0].start).toEqual(
      new Date('2026-12-05T15:00:00.000Z'),
    );
  });
});

describe('listBattleReports views', () => {
  it('carries the view count through', async () => {
    const [item] = (await listBattleReports(1)).items;
    expect(item.views).toBe(12);
  });
});

describe('listBattleReports hulls', () => {
  it('carries the hulls of each unit through', async () => {
    const [item] = (await listBattleReports(1)).items;
    expect(item.unitShips).toEqual({ 'alliance:1': [[587, 3]] });
  });
});

describe('invalidateBattleReportListPage', () => {
  it('clears the page the report is on, counting newer reports in SQL', async () => {
    prisma.$queryRaw.mockResolvedValue([{ before: 29 }]);

    await invalidateBattleReportListPage('0sjPh7M5aU');

    // The row's own created_at is read in SQL: a JS Date would cut its
    // microseconds and count the report as newer than itself.
    const sql = prisma.$queryRaw.mock.calls[0][0].join('?');
    expect(sql).toMatch(/SELECT created_at FROM battle_reports WHERE id = \?/);
    expect(prisma.$queryRaw.mock.calls[0]).toContain('0sjPh7M5aU');
    expect(redis.del).toHaveBeenCalledWith('battle-report:list:2');
  });

  it('clears page 1 for the newest report', async () => {
    prisma.$queryRaw.mockResolvedValue([{ before: 0 }]);
    await invalidateBattleReportListPage('0sjPh7M5aU');
    expect(redis.del).toHaveBeenCalledWith('battle-report:list:1');
  });

  it('clears page 1 for the 25th report and page 2 for the 26th', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ before: 24 }]);
    await invalidateBattleReportListPage('0sjPh7M5aU');
    prisma.$queryRaw.mockResolvedValueOnce([{ before: 25 }]);
    await invalidateBattleReportListPage('0sjPh7M5aU');
    expect(redis.del.mock.calls).toEqual([
      ['battle-report:list:1'],
      ['battle-report:list:2'],
    ]);
  });
});
