import type { QueryResolvers } from '@generated-types';
import { listBattleReports } from '@services/battle-report/battle-report-list.service';
import { previewBattleReport } from '@services/battle-report/battle-report-preview.service';
import { loadBattleReport } from '@services/battle-report/battle-report.service';
import { requireCharacterId } from './auth';
import { toRangeInput } from './ranges';

export const battleReportQueries: QueryResolvers = {
  battleReport: (_, { id }) => loadBattleReport(id),
  battleReports: (_, { page }) => listBattleReports(page ?? 1),
  battleReportPreview: async (_, { ranges }, context) => {
    requireCharacterId(context);
    return previewBattleReport(ranges.map(toRangeInput), new Date());
  },
};
