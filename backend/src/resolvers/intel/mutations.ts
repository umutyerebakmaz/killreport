import { IntelReportTtl, MutationResolvers } from '@generated-types';
import { saveIntelReport } from '@services/intel/intel-share.service';
import { analyzeOrReject } from './analyze';

export const intelMutations: MutationResolvers = {
  // The client's own result is never trusted: the text is analysed again here.
  shareIntelReport: async (_, { text, ttl }) =>
    saveIntelReport(
      await analyzeOrReject(text),
      `${ttl ?? IntelReportTtl.OneDay}`,
      new Date(),
    ),
};
