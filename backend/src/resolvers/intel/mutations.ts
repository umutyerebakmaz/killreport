import { IntelReportTtl, MutationResolvers } from '@generated-types';
import { saveIntelReport } from '@services/intel/intel-share.service';
import { analyzeOrReject } from './analyze';

export const intelMutations: MutationResolvers = {
  // The client's own result is never trusted: the text is analysed again here.
  shareIntelReport: async (_, { text, ttl }, context) =>
    saveIntelReport(
      await analyzeOrReject(text, context),
      `${ttl ?? IntelReportTtl.OneDay}`,
      new Date(),
    ),
};
