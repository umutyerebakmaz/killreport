import { QueueHealth, type WorkerStatus } from '@generated-types';
import type { QueueHealth as ServiceQueueHealth } from '@services/queue-health';
import type { WorkerStatusSnapshot } from '@services/worker-status/worker-status.service';

/**
 * The service speaks a string-literal union and the schema speaks a string
 * enum; TypeScript's string enums are nominal. An exhaustive Record converts
 * without a cast — add a state to the service and this stops compiling.
 */
const QUEUE_HEALTH: Record<ServiceQueueHealth, QueueHealth> = {
  OK: QueueHealth.Ok,
  STALLED: QueueHealth.Stalled,
};

export function toWorkerStatus(snapshot: WorkerStatusSnapshot): WorkerStatus {
  return {
    ...snapshot,
    queues: snapshot.queues.map((queue) => ({
      ...queue,
      health: QUEUE_HEALTH[queue.health],
    })),
  };
}
