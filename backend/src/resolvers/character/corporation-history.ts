/**
 * Character Corporation History Resolvers
 *
 * Independent top-level query for the Employment History tab
 */

import {
  CharacterCorporationHistoryResolvers,
  QueryResolvers,
} from '@generated-types';
import * as CharacterCorporationHistoryService from '@services/character/character-corporation-history.service';

export const characterCorporationHistoryQueries: QueryResolvers = {
  characterCorporationHistory: async (_, { characterId }) => {
    return CharacterCorporationHistoryService.getCorporationHistory(
      characterId,
    );
  },
};

export const characterCorporationHistoryFields: CharacterCorporationHistoryResolvers =
  {
    corporation: async (parent, _args, context) => {
      // Null until the corporation info worker has resolved it
      const corporation = await context.loaders.corporation.load(
        parent.corporationId,
      );
      if (!corporation) return null;

      return {
        ...corporation,
        date_founded: corporation.date_founded?.toISOString() || null,
      };
    },

    killLossTotals: async (parent, _args, context) => {
      const totals =
        await context.loaders.corporationHistoryKillLossTotals.load(
          parent.characterId,
        );
      // A record the query did not return, such as one stored after the
      // counts were cached, has no killmails yet as far as this answer knows
      return totals.get(parent.recordId) ?? { kills: 0, losses: 0 };
    },
  };
