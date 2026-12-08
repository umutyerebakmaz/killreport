import { analyzeIntel } from '@services/intel/intel.service';
import type { IntelResult } from '@services/intel/types';
import { IntelInputError } from '@utils/intel-parser';
import { GraphQLError } from 'graphql';

/** `analyzeIntel`, with a paste past the limits surfaced as BAD_USER_INPUT. */
export async function analyzeOrReject(text: string): Promise<IntelResult> {
  try {
    return await analyzeIntel(text, new Date());
  } catch (error) {
    if (error instanceof IntelInputError) {
      throw new GraphQLError(error.message, {
        extensions: { code: 'BAD_USER_INPUT' },
      });
    }
    throw error;
  }
}
