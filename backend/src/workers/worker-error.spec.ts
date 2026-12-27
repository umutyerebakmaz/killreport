import { beforeEach, describe, expect, it, vi } from 'vitest';
import type amqp from 'amqplib';
import { RETRY_TOPOLOGY } from '@services/queue-names';
import { EsiThrottledError } from '@services/rate-limiter';
import {
  deathCount,
  handleWorkerError,
  isForbidden,
  MAX_ATTEMPTS,
} from './worker-error';

// rate-limiter builds its singleton from config at import time, and the real
// config exits the process when EVE_CLIENT_ID is unset, as it is in CI.
vi.mock('@config/config', () => ({
  config: { esi: { maxRequestsPerSecond: 50, prefetch: 25 } },
}));

const channel = {
  nack: vi.fn(),
  ack: vi.fn(),
  publish: vi.fn(),
} as unknown as amqp.Channel;

const logger = { warn: vi.fn(), error: vi.fn() };

/** A delivery, with however many dead-letter hops RabbitMQ has recorded. */
function message(deaths?: number): amqp.ConsumeMessage {
  return {
    content: Buffer.from('4321'),
    fields: {},
    properties: {
      headers:
        deaths === undefined
          ? {}
          : { 'x-death': [{ count: deaths, queue: 'esi_type_info_queue' }] },
    },
  } as unknown as amqp.ConsumeMessage;
}

beforeEach(() => vi.clearAllMocks());

describe('deathCount', () => {
  it('is 0 on a first delivery, which carries no x-death', () => {
    expect(deathCount(message())).toBe(0);
  });

  it('reads the brokers own counter', () => {
    expect(deathCount(message(3))).toBe(3);
  });
});

describe('handleWorkerError', () => {
  it('requeues an EsiThrottledError at once, without sleeping or burning an attempt', async () => {
    vi.useFakeTimers();
    try {
      // Resolves without advancing timers: the brake is in the limiter, so
      // the worker has nothing to wait for.
      await handleWorkerError(
        channel,
        message(2),
        'esi_type_info_queue',
        new EsiThrottledError(429, 'deep-limit', 'x'),
        logger,
      );
    } finally {
      vi.useRealTimers();
    }

    expect(channel.nack).toHaveBeenCalledTimes(1);
    expect(channel.nack).toHaveBeenCalledWith(expect.anything(), false, true);
    expect(channel.ack).not.toHaveBeenCalled();
    expect(channel.publish).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith(
      '⏸ esi throttled (deep-limit), requeueing',
    );
  });

  it('still sleeps 60 s for a 429 that did not come from esiClient', async () => {
    vi.useFakeTimers();
    const done = handleWorkerError(
      channel,
      message(2),
      'zkillboard_character_queue',
      { response: { status: 429 } },
      logger,
    );
    expect(channel.nack).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(60_000);
    await done;
    vi.useRealTimers();

    expect(channel.nack).toHaveBeenCalledWith(expect.anything(), false, true);
    expect(logger.warn).toHaveBeenCalledWith(
      '🛑 rate limited (429)! waiting 60 seconds...',
    );
  });

  it('waits and requeues on 420 without burning an attempt', async () => {
    vi.useFakeTimers();
    const error = { response: { status: 420 } };
    const done = handleWorkerError(
      channel,
      message(4),
      'esi_type_info_queue',
      error,
      logger,
    );

    // The timer is the behaviour in this branch: without the await on
    // sleep(), the function would fall straight through to nack, and the
    // assertions below would pass whether or not the wait happened.
    expect(channel.nack).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(60_000);
    await done;
    vi.useRealTimers();

    // requeue: true — back to the head of its own queue, no DLX hop, so the
    // attempt counter does not move. Being error-limited is not a defect in
    // the message.
    expect(channel.nack).toHaveBeenCalledWith(expect.anything(), false, true);
    expect(logger.warn).toHaveBeenCalledWith(
      '🛑 error limited (420)! waiting 60 seconds...',
    );
    expect(channel.publish).not.toHaveBeenCalled();
  });

  it('waits and requeues on 429 without burning an attempt', async () => {
    vi.useFakeTimers();
    const error = { response: { status: 429 } };
    const done = handleWorkerError(
      channel,
      message(4),
      'esi_type_info_queue',
      error,
      logger,
    );

    // Same shape as the 420 assertion above: without the await on sleep(),
    // this would fall straight through to nack, and the assertions below
    // would pass whether or not the wait happened.
    expect(channel.nack).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(60_000);
    await done;
    vi.useRealTimers();

    // requeue: true — back to the head of its own queue, no DLX hop, so the
    // attempt counter does not move. 429 is the same signal as 420 with a
    // different number.
    expect(channel.nack).toHaveBeenCalledWith(expect.anything(), false, true);
    expect(logger.warn).toHaveBeenCalledWith(
      '🛑 rate limited (429)! waiting 60 seconds...',
    );
    expect(channel.publish).not.toHaveBeenCalled();
  });

  it('waits and requeues on a 420 detected from the error message', async () => {
    vi.useFakeTimers();
    // The shape thrown by zkillboard/client.ts / killmail.service.ts /
    // character.service.ts: a fetch() caller with no `response.status`,
    // the code only in the message text.
    const error = new Error('zKillboard API error: 420');
    const done = handleWorkerError(
      channel,
      message(4),
      'esi_type_info_queue',
      error,
      logger,
    );

    // Same shape as the response.status assertion above: without the await
    // on sleep(), this would fall straight through to nack, and the
    // assertions below would pass whether or not the wait happened.
    expect(channel.nack).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(60_000);
    await done;
    vi.useRealTimers();

    expect(channel.nack).toHaveBeenCalledWith(expect.anything(), false, true);
    expect(logger.warn).toHaveBeenCalledWith(
      '🛑 error limited (420)! waiting 60 seconds...',
    );
    expect(channel.publish).not.toHaveBeenCalled();
  });

  it('waits and requeues on a 429 detected from the error message', async () => {
    vi.useFakeTimers();
    const error = new Error(
      'Failed to fetch character killmails: 429 - Too Many Requests',
    );
    const done = handleWorkerError(
      channel,
      message(4),
      'esi_type_info_queue',
      error,
      logger,
    );

    expect(channel.nack).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(60_000);
    await done;
    vi.useRealTimers();

    expect(channel.nack).toHaveBeenCalledWith(expect.anything(), false, true);
    expect(logger.warn).toHaveBeenCalledWith(
      '🛑 rate limited (429)! waiting 60 seconds...',
    );
    expect(channel.publish).not.toHaveBeenCalled();
  });

  it('does not treat a status-like substring as a rate limit (word boundary)', async () => {
    // A message containing "1420" or "4291" must not match \b(420|429)\b.
    await handleWorkerError(
      channel,
      message(1),
      'esi_type_info_queue',
      new Error('ESI error 1420 while fetching type'),
      logger,
    );

    // Falls through to the ordinary failure path: nack without requeue.
    expect(channel.nack).toHaveBeenCalledWith(expect.anything(), false, false);
  });

  it('acks a 404 detected from the error message', async () => {
    await handleWorkerError(
      channel,
      message(),
      'esi_type_info_queue',
      new Error('Request failed with status code 404'),
      logger,
    );

    expect(channel.ack).toHaveBeenCalledOnce();
    expect(channel.nack).not.toHaveBeenCalled();
    expect(channel.publish).not.toHaveBeenCalled();
  });

  it('acks a 404 detected from response.status, regardless of the message text', async () => {
    await handleWorkerError(
      channel,
      message(),
      'esi_type_info_queue',
      { message: 'Not Found', response: { status: 404 } },
      logger,
    );

    expect(channel.ack).toHaveBeenCalledOnce();
    expect(channel.nack).not.toHaveBeenCalled();
    expect(channel.publish).not.toHaveBeenCalled();
  });

  it('nacks without requeue so the message takes the DLX path', async () => {
    await handleWorkerError(
      channel,
      message(1),
      'esi_type_info_queue',
      new Error('ESI 500'),
      logger,
    );

    // requeue: false is what sends it to killreport.dlx -> wait -> back.
    expect(channel.nack).toHaveBeenCalledWith(expect.anything(), false, false);
    expect(channel.publish).not.toHaveBeenCalled();
  });

  it('parks on exactly the MAX_ATTEMPTS-th delivery, not the one before it', async () => {
    // deathCount MAX_ATTEMPTS - 2 is the (MAX_ATTEMPTS - 1)th delivery: still
    // under the limit, so it retries rather than parking.
    await handleWorkerError(
      channel,
      message(MAX_ATTEMPTS - 2),
      'esi_type_info_queue',
      new Error('ESI 500'),
      logger,
    );
    expect(channel.nack).toHaveBeenCalledWith(expect.anything(), false, false);
    expect(channel.publish).not.toHaveBeenCalled();

    vi.clearAllMocks();

    // deathCount MAX_ATTEMPTS - 1 is the MAX_ATTEMPTS-th delivery: this is
    // the one that parks. A message gets MAX_ATTEMPTS deliveries in total.
    await handleWorkerError(
      channel,
      message(MAX_ATTEMPTS - 1),
      'esi_type_info_queue',
      new Error('ESI 500'),
      logger,
    );
    expect(channel.publish).toHaveBeenCalledWith(
      '',
      RETRY_TOPOLOGY.parking,
      expect.any(Buffer),
      expect.objectContaining({ persistent: true }),
    );
    expect(channel.ack).toHaveBeenCalledOnce();
    expect(channel.nack).not.toHaveBeenCalled();
  });

  it('forwards x-death on the parked message so an operator can read its origin', async () => {
    // backend/docs/ops/rabbitmq.md has an operator open a parked message and
    // read its origin queue, failure reason and hop count out of x-death —
    // that only works if parking preserves the header instead of dropping it.
    const msg = message(MAX_ATTEMPTS - 1);

    await handleWorkerError(
      channel,
      msg,
      'esi_type_info_queue',
      new Error('ESI 500'),
      logger,
    );

    expect(channel.publish).toHaveBeenCalledWith(
      '',
      RETRY_TOPOLOGY.parking,
      expect.any(Buffer),
      expect.objectContaining({ headers: msg.properties.headers }),
    );
  });

  it('settles the message exactly once on every path', async () => {
    for (const deaths of [0, 1, MAX_ATTEMPTS - 1]) {
      vi.clearAllMocks();
      await handleWorkerError(
        channel,
        message(deaths),
        'esi_type_info_queue',
        new Error('boom'),
        logger,
      );
      const settled =
        (channel.ack as ReturnType<typeof vi.fn>).mock.calls.length +
        (channel.nack as ReturnType<typeof vi.fn>).mock.calls.length;
      // A message settled twice is a channel error; settled zero times is a
      // worker that stops consuming once prefetch fills.
      expect(settled).toBe(1);
    }
  });
});

describe('isForbidden', () => {
  it('is true for a 403 on the errors response', () => {
    expect(isForbidden({ response: { status: 403 } })).toBe(true);
  });

  it('is true for a 403 that only appears in the message text', () => {
    expect(isForbidden(new Error('ESI returned 403 Forbidden'))).toBe(true);
  });

  it('does not treat a status-like substring as a 403 (word boundary)', () => {
    expect(isForbidden(new Error('corporation 4030 has no killmails'))).toBe(
      false,
    );
  });

  it('is false for the other statuses this module already routes', () => {
    expect(isForbidden({ response: { status: 404 } })).toBe(false);
    expect(isForbidden({ response: { status: 420 } })).toBe(false);
    expect(isForbidden(new Error('boom'))).toBe(false);
  });
});

/**
 * A Prisma failure carries the call site and a numbered code frame in its
 * message. Matching a status anywhere in that text means an unrelated edit
 * that shifts a worker's line numbers can reclassify a database error as an
 * HTTP one (#235).
 */
function prismaError(line: number): Error {
  return new Error(
    [
      'Invalid `prismaWorker.user.update()` invocation in',
      `/root/killreport/backend/src/workers/worker-esi-user-killmails.ts:${line}:35`,
      '',
      `  ${line - 2} });`,
      `  ${line - 1}`,
      `→ ${line} await prismaWorker.user.update({`,
      'An operation failed because it depends on one or more records that were required but not found.',
    ].join('\n'),
  );
}

describe('a status that only appears past the first line', () => {
  it('does not read a Prisma code frame at line 420 as a rate limit', async () => {
    await handleWorkerError(
      channel,
      message(),
      'esi_user_killmails_queue',
      prismaError(420),
      logger,
    );

    // The rate limit branch requeues without burning an attempt, so a false
    // positive here loops the message forever and it never reaches parking.
    expect(channel.nack).toHaveBeenCalledWith(message(), false, false);
  });

  it('does not read a Prisma code frame at line 429 as a rate limit', async () => {
    await handleWorkerError(
      channel,
      message(),
      'esi_user_killmails_queue',
      prismaError(429),
      logger,
    );

    expect(channel.nack).toHaveBeenCalledWith(message(), false, false);
  });

  it('does not read a Prisma code frame at line 404 as a missing record', async () => {
    await handleWorkerError(
      channel,
      message(),
      'esi_user_killmails_queue',
      prismaError(404),
      logger,
    );

    // The 404 branch acks: a false positive drops the work silently.
    expect(channel.ack).not.toHaveBeenCalled();
    expect(channel.nack).toHaveBeenCalledWith(message(), false, false);
  });

  it('does not read a Prisma code frame at line 403 as forbidden', () => {
    expect(isForbidden(prismaError(403))).toBe(false);
  });

  it('still reads the status line these services actually throw', async () => {
    // zkillboard/client.ts, killmail.service.ts, character.service.ts and
    // corporation.service.ts all use fetch and put the status in the first
    // line of a plain Error.
    vi.useFakeTimers();
    const done = handleWorkerError(
      channel,
      message(),
      'zkillboard_character_queue',
      new Error('zKillboard request failed: 429 Too Many Requests'),
      logger,
    );
    await vi.advanceTimersByTimeAsync(60_000);
    await done;
    vi.useRealTimers();

    expect(channel.nack).toHaveBeenCalledWith(message(), false, true);
  });
});

describe('a status embedded in a longer number', () => {
  it('does not treat 4040 as a 404', async () => {
    await handleWorkerError(
      channel,
      message(),
      'esi_type_info_queue',
      new Error('type 4040 could not be saved'),
      logger,
    );

    expect(channel.ack).not.toHaveBeenCalled();
  });
});
