import { beforeEach, describe, expect, it, vi } from 'vitest';

const { preview } = vi.hoisted(() => ({
  preview: { previewBattleReport: vi.fn(async () => ({ killCount: 4 })) },
}));
vi.mock('@services/battle-report/battle-report-preview.service', () => preview);
vi.mock('@services/battle-report/battle-report-list.service', () => ({
  listBattleReports: vi.fn(),
}));
vi.mock('@services/battle-report/battle-report.service', () => ({
  loadBattleReport: vi.fn(),
}));

import { battleReportQueries } from './queries';

const RANGES = [
  {
    solarSystemId: 30002187,
    start: '2026-12-08T09:00:00Z',
    end: '2026-12-08T11:00:00Z',
  },
];

const call = (fn: unknown, args: object, ctx: object) =>
  (fn as any)({}, args, ctx, {});

beforeEach(() => vi.clearAllMocks());

describe('battleReportPreview', () => {
  it('is UNAUTHENTICATED without login', async () => {
    await expect(
      call(battleReportQueries.battleReportPreview, { ranges: RANGES }, {}),
    ).rejects.toMatchObject({ extensions: { code: 'UNAUTHENTICATED' } });
    expect(preview.previewBattleReport).not.toHaveBeenCalled();
  });

  it('previews the rows for a logged-in character', async () => {
    await call(
      battleReportQueries.battleReportPreview,
      { ranges: RANGES },
      { user: { characterId: 777 } },
    );
    expect(preview.previewBattleReport).toHaveBeenCalledWith(
      [{ systemId: 30002187, start: RANGES[0].start, end: RANGES[0].end }],
      expect.any(Date),
    );
  });
});
