import type { MutationResolvers } from '@generated-types';
import {
  createBattleReport,
  recordBattleReportView,
  updateBattleReportTeams,
} from '@services/battle-report/battle-report.service';
import { GraphQLError } from 'graphql';

/** Creating a report and saving its teams belong to a logged-in character. */
function requireCharacterId(context: { user?: { characterId: number } }) {
  const characterId = context.user?.characterId;
  if (!characterId) {
    throw new GraphQLError('Not authenticated', {
      extensions: { code: 'UNAUTHENTICATED' },
    });
  }
  return characterId;
}

export const battleReportMutations: MutationResolvers = {
  createBattleReport: async (_, { ranges }, context) =>
    createBattleReport(
      ranges.map((r) => ({
        systemId: r.solarSystemId,
        start: r.start,
        end: r.end,
      })),
      new Date(),
      requireCharacterId(context),
    ),
  recordBattleReportView: (_, { id }) => recordBattleReportView(id),
  updateBattleReportTeams: async (_, { id, teams }, context) =>
    updateBattleReportTeams(id, teams, requireCharacterId(context)),
};
