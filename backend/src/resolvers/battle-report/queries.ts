import type { QueryResolvers } from '@generated-types';
import { listBattleReports } from '@services/battle-report/battle-report-list.service';
import { loadBattleReport } from '@services/battle-report/battle-report.service';

export const battleReportQueries: QueryResolvers = {
  battleReport: (_, { id }) => loadBattleReport(id),
  battleReports: (_, { page }) => listBattleReports(page ?? 1),
};
