import { QueryResolvers } from '@generated-types';
import { getCharacterFlags } from '@services/intel/character-flags.service';
import { loadIntelReport } from '@services/intel/intel-share.service';
import { analyzeOrReject } from './analyze';

export const intelQueries: QueryResolvers = {
  intelAnalysis: (_, { text }, context) => analyzeOrReject(text, context),
  intelReport: (_, { id }) => loadIntelReport(id),
  characterFlags: (_, { characterId }) =>
    getCharacterFlags(characterId, new Date()),
};
