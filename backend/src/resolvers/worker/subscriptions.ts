import { SubscriptionResolvers } from '@generated-types';
import {
  subscribeWorkerStatus,
  type WorkerStatusSnapshot,
} from '@services/worker-status/worker-status.service';
import { toWorkerStatus } from './helpers';

/**
 * Worker Subscription Resolvers
 * Every subscriber reads the one shared loop in the service.
 */
export const workerSubscriptions: SubscriptionResolvers = {
  workerStatusUpdates: {
    subscribe: () => subscribeWorkerStatus(),
    resolve: (snapshot: WorkerStatusSnapshot) => toWorkerStatus(snapshot),
  },
};
