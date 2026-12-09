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
import type {
  CorporationHistoryRow,
  StintStats,
} from '@services/character/character-corporation-history.service';
import type { DataLoaderContext } from '@services/dataloaders';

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
      const { kills, losses } = await stintStats(parent, context);
      return { kills, losses };
    },

    soloKills: async (parent, _args, context) =>
      (await stintStats(parent, context)).soloKills,

    iskTotals: async (parent, _args, context) => {
      const { iskDestroyed, iskLost } = await stintStats(parent, context);
      return { iskDestroyed, iskLost };
    },
  };

/**
 * One record's stats out of its character's map, which the DataLoader fetches
 * once for every field and row of the request.
 */
async function stintStats(
  parent: CorporationHistoryRow,
  context: DataLoaderContext,
): Promise<StintStats> {
  const stats = await context.loaders.corporationHistoryStintStats.load(
    parent.characterId,
  );
  // A record the query did not return, such as one stored after the stats
  // were cached, has no killmails yet as far as this answer knows
  return (
    stats.get(parent.recordId) ?? {
      kills: 0,
      soloKills: 0,
      losses: 0,
      iskDestroyed: 0,
      iskLost: 0,
    }
  );
}
