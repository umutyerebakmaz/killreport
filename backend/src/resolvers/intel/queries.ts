import { QueryResolvers } from '@generated-types';
import { loadIntelReport } from '@services/intel/intel-share.service';
import { analyzeOrReject } from './analyze';

export const intelQueries: QueryResolvers = {
  intelAnalysis: (_, { text }) => analyzeOrReject(text),
  intelReport: (_, { id }) => loadIntelReport(id),
};
