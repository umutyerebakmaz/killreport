import { QueryResolvers } from '@generated-types';
import { getWorkerStatus } from '@services/worker-status/worker-status.service';
import { toWorkerStatus } from './helpers';

/**
 * Worker Query Resolvers
 * Provides real-time monitoring of background workers and queues
 */
export const workerQueries: QueryResolvers = {
  workerStatus: async () => toWorkerStatus(await getWorkerStatus()),
};
