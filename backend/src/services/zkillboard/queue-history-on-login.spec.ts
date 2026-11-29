import { beforeEach, describe, expect, it, vi } from 'vitest';

const { sendToQueue, getRabbitMQChannel, logger } = vi.hoisted(() => ({
  sendToQueue: vi.fn(),
  getRabbitMQChannel: vi.fn(),
  logger: { info: vi.fn(), error: vi.fn() },
}));

vi.mock('@services/rabbitmq', () => ({ getRabbitMQChannel }));
vi.mock('@services/logger', () => ({ default: logger }));

import { queueHistoryImportOnLogin } from './queue-history-on-login';

const user = { id: 7, character_id: 95465499, character_name: 'Test Pilot' };

beforeEach(() => {
  vi.clearAllMocks();
  getRabbitMQChannel.mockResolvedValue({ sendToQueue });
});

describe('queueHistoryImportOnLogin', () => {
  it('publishes the character with priority 1 and persistence', async () => {
    await queueHistoryImportOnLogin(user);

    expect(sendToQueue).toHaveBeenCalledTimes(1);
    const [queue, body, options] = sendToQueue.mock.calls[0];
    expect(queue).toBe('zkillboard_character_queue');
    const message = JSON.parse((body as Buffer).toString());
    expect(message).toEqual({
      userId: 7,
      characterId: 95465499,
      characterName: 'Test Pilot',
      queuedAt: expect.any(String),
    });
    expect(new Date(message.queuedAt).toISOString()).toBe(message.queuedAt);
    expect(options).toEqual({ persistent: true, priority: 1 });
  });

  it('does not throw and logs when the channel fails', async () => {
    getRabbitMQChannel.mockRejectedValue(new Error('amqp down'));

    await expect(queueHistoryImportOnLogin(user)).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalled();
  });

  it('does not throw when sendToQueue throws', async () => {
    sendToQueue.mockImplementation(() => {
      throw new Error('closed');
    });

    await expect(queueHistoryImportOnLogin(user)).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalled();
  });
});
