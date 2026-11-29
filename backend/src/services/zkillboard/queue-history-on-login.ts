import logger from '@services/logger';
import { getRabbitMQChannel } from '@services/rabbitmq';

const QUEUE_NAME = 'zkillboard_character_queue';

/**
 * Queue the logged-in user's character for the zKillboard history import.
 * Never throws: login must not fail because of it.
 */
export async function queueHistoryImportOnLogin(user: {
  id: number;
  character_id: number;
  character_name: string;
}): Promise<void> {
  try {
    const channel = await getRabbitMQChannel();
    const message = {
      userId: user.id,
      characterId: user.character_id,
      characterName: user.character_name,
      queuedAt: new Date().toISOString(),
    };
    channel.sendToQueue(QUEUE_NAME, Buffer.from(JSON.stringify(message)), {
      persistent: true,
      priority: 1,
    });
    logger.info(
      `character ${user.character_id} queued for zKillboard history import on login`,
    );
  } catch (error) {
    logger.error(
      `failed to queue zKillboard history import for character ${user.character_id}`,
      { error },
    );
  }
}
