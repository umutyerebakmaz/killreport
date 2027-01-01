import { groupQueues, type QueueGroup } from './queueGroups';

export type WorkerState =
  'stalled' | 'working' | 'ready' | 'off' | 'running' | 'stopped';

export interface WorkerCardData {
  /** The queue's name, or a stand-in that sorts a queueless worker into its
   *  group. Unique on the page. */
  name: string;
  title: string;
  workerName: string | null;
  /** null for a worker without a queue. */
  queueName: string | null;
  state: WorkerState;
  messageCount: number;
  consumerCount: number;
  lastProgressAt: string | null;
}

interface QueueInput {
  name: string;
  messageCount: number;
  consumerCount: number;
  health: string;
  workerName?: string | null;
}

interface StandaloneInput {
  name: string;
  running: boolean;
  lastProgressAt?: string | null;
}

export const WAIT_QUEUE = 'killreport.wait';
export const PARKING_QUEUE = 'killreport.parking';

/** Queues that hold messages for a retry. No worker consumes them. */
const RETRY_QUEUES = [WAIT_QUEUE, PARKING_QUEUE];

/** How many stalled queues the summary names before it counts the rest. */
const NAMED_IN_SUMMARY = 3;

/** Names the general rule gets wrong, or makes look like another worker's. */
const TITLES: Record<string, string> = {
  'worker:redisq': 'RedisQ Stream',
  zkillboard_character_queue: 'zKillboard Character',
  everef_market_history_queue: 'EVE Ref Market History',
};

function formatQueueName(name: string): string {
  return name
    .replace(/_queue$/, '')
    .replace(/^esi_/, '')
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function queueState(queue: QueueInput): WorkerState {
  if (queue.health === 'STALLED') return 'stalled';
  if (queue.consumerCount === 0) return 'off';
  return queue.messageCount > 0 ? 'working' : 'ready';
}

/** One card per worker; the workers without a queue come first. */
export function toWorkerCards(status: {
  queues: readonly QueueInput[];
  standaloneWorkers: readonly StandaloneInput[];
}): WorkerCardData[] {
  const standalone = status.standaloneWorkers.map((worker): WorkerCardData => ({
    // `redisq_` is what queueGroups files under zKillboard.
    name: `${worker.name.replace(/^worker:/, '')}_stream`,
    title: TITLES[worker.name] ?? worker.name,
    workerName: worker.name,
    queueName: null,
    state: worker.running ? 'running' : 'stopped',
    messageCount: 0,
    consumerCount: 0,
    lastProgressAt: worker.lastProgressAt ?? null,
  }));
  const queues = status.queues
    .filter((queue) => !RETRY_QUEUES.includes(queue.name))
    .map((queue): WorkerCardData => ({
      name: queue.name,
      title: TITLES[queue.name] ?? formatQueueName(queue.name),
      workerName: queue.workerName ?? null,
      queueName: queue.name,
      state: queueState(queue),
      messageCount: queue.messageCount,
      consumerCount: queue.consumerCount,
      lastProgressAt: null,
    }));
  return [...standalone, ...queues];
}

const needsAttention = (card: WorkerCardData) =>
  card.state === 'stalled' || card.state === 'stopped';

/** Cards with a problem, and the rest in their fixed groups. */
export function splitWorkerCards(cards: readonly WorkerCardData[]): {
  attention: WorkerCardData[];
  groups: QueueGroup<WorkerCardData>[];
} {
  return {
    attention: cards.filter(needsAttention),
    groups: groupQueues(cards.filter((card) => !needsAttention(card))),
  };
}

/** Messages that gave up after their last retry. */
export function parkedMessages(
  queues: readonly { name: string; messageCount: number }[],
): number {
  return queues.find((q) => q.name === PARKING_QUEUE)?.messageCount ?? 0;
}

/** The page's verdict, with the reason when something is wrong. */
export function summarize(
  cards: readonly WorkerCardData[],
  parked: number,
  redisDown = false,
): { healthy: boolean; text: string } {
  const problems: string[] = [];

  const stalled = cards.filter((card) => card.state === 'stalled');
  if (stalled.length > 0) {
    const named = stalled.slice(0, NAMED_IN_SUMMARY).map((card) => card.title);
    const rest = stalled.length - named.length;
    problems.push(
      `${stalled.length} ${stalled.length === 1 ? 'queue' : 'queues'} stalled: ` +
        named.join(', ') +
        (rest > 0 ? ` and ${rest} more` : ''),
    );
  }
  for (const card of cards) {
    if (card.state === 'stopped') problems.push(`${card.title} stopped`);
  }
  if (parked > 0) {
    problems.push(
      `${parked.toLocaleString('en-US')} parked ${parked === 1 ? 'message' : 'messages'}`,
    );
  }
  if (redisDown) problems.push('Redis disconnected');

  return problems.length === 0
    ? { healthy: true, text: 'All systems healthy' }
    : { healthy: false, text: problems.join(' · ') };
}
