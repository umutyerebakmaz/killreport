import type { QueryResolvers } from '@generated-types';
import { loadBattleReport } from '@services/battle-report/battle-report.service';

export const battleReportQueries: QueryResolvers = {
  battleReport: (_, { id }) => loadBattleReport(id),
};
