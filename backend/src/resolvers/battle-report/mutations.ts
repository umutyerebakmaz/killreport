import type { MutationResolvers } from '@generated-types';
import { createBattleReport } from '@services/battle-report/battle-report.service';

export const battleReportMutations: MutationResolvers = {
  createBattleReport: (_, { ranges }) =>
    createBattleReport(
      ranges.map((r) => ({
        systemId: r.solarSystemId,
        start: r.start,
        end: r.end,
      })),
      new Date(),
    ),
};
