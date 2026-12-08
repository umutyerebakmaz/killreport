import { analyzeIntel } from '@services/intel/intel.service';
import type { IntelResult } from '@services/intel/types';
import { IntelInputError } from '@utils/intel-parser';
import { GraphQLError } from 'graphql';

const badInput = (message: string) =>
  new GraphQLError(message, { extensions: { code: 'BAD_USER_INPUT' } });

/**
 * Requests that already ran an analysis. The rate limit counts requests, not
 * fields, so without this one request could alias intelAnalysis or
 * shareIntelReport many times and hold every database connection the API has.
 */
const analysed = new WeakSet<object>();

/**
 * `analyzeIntel`, at most once per request, with a paste past the limits
 * surfaced as BAD_USER_INPUT.
 */
export async function analyzeOrReject(
  text: string,
  context: object,
): Promise<IntelResult> {
  if (analysed.has(context)) {
    throw badInput('Only one intel analysis is allowed per request.');
  }
  analysed.add(context);
  try {
    return await analyzeIntel(text, new Date());
  } catch (error) {
    if (error instanceof IntelInputError) throw badInput(error.message);
    throw error;
  }
}
