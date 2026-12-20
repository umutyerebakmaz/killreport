import type { MutationResolvers } from '@generated-types';
import {
  createBattleReport,
  deleteBattleReport,
  recordBattleReportView,
  updateBattleReport,
} from '@services/battle-report/battle-report.service';
import { requireCharacterId, toRangeInput } from './auth';

export const battleReportMutations: MutationResolvers = {
  createBattleReport: async (_, { ranges }, context) =>
    createBattleReport(
      ranges.map(toRangeInput),
      new Date(),
      requireCharacterId(context),
    ),
  recordBattleReportView: (_, { id }) => recordBattleReportView(id),
  deleteBattleReport: async (_, { id }, context) =>
    deleteBattleReport(id, requireCharacterId(context)),
  updateBattleReport: async (_, { id, ranges, teams }, context) => {
    const characterId = requireCharacterId(context);
    return updateBattleReport(
      id,
      ranges.map(toRangeInput),
      teams ?? undefined,
      new Date(),
      characterId,
    );
  },
};
