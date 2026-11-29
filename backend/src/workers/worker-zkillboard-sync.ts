/**
 * zKillboard history import: for each character a login queues, walks the
 * months of its zKillboard history the database is missing and saves the
 * killmails embedded in each page through the shared killmail writer. The
 * rules live in `services/zkillboard/history-import.ts`; the Rust worker
 * (`yarn worker:zkillboard:rs`) runs the same queue with the same rules. See
 * docs/superpowers/specs/2026-11-29-zkillboard-history-import-design.md.
 *
 * Usage: yarn worker:zkillboard
 */

import logger from '@services/logger';
import prismaWorker from '@services/prisma-worker';
import { ensureAllQueuesExist, getRabbitMQChannel } from '@services/rabbitmq';
import {
  describeImport,
  importCharacterHistory,
  parseCharacterId,
  QUEUE_NAME,
} from '@services/zkillboard/history-import';
import { handleWorkerError } from './worker-error';

// One character at a time: zKillboard is spaced 10 s per request anyway.
const PREFETCH_COUNT = 1;

let isShuttingDown = false;
let processed = 0;

async function zkillboardWorker() {
  await ensureAllQueuesExist();
  while (!isShuttingDown) {
    logger.info('📜 zKillboard history worker started');
    logger.info(`📦 queue: ${QUEUE_NAME}`);
    logger.info(`⚡ prefetch: ${PREFETCH_COUNT}\n`);

    try {
      const channel = await getRabbitMQChannel();
      channel.prefetch(PREFETCH_COUNT);

      logger.info('✅ connected to RabbitMQ');
      logger.info('⏳ waiting for characters...\n');

      channel.on('error', (err) => {
        if (!isShuttingDown) logger.error('💥 channel error:', err);
      });
      channel.on('close', () => {
        if (!isShuttingDown) logger.warn('⚠️  channel closed unexpectedly');
      });

      await channel.consume(
        QUEUE_NAME,
        async (msg) => {
          if (!msg) return;
          // The budget starts at delivery.
          const startedAt = Date.now();
          let context = 'unparseable message';
          try {
            // Inside the try: a malformed message settles through the shared
            // path rather than escaping the callback unsettled.
            const characterId = parseCharacterId(msg.content);
            context = `character ${characterId}`;
            const result = await importCharacterHistory(characterId, startedAt);
            processed++;
            const detail = describeImport(characterId, result);
            if (result.kind === 'locked' || result.kind === 'no-history') {
              logger.info(`  - [${processed}]${detail}`);
            } else {
              logger.info(`  ✅ [${processed}]${detail}`);
            }
            channel.ack(msg);
          } catch (error) {
            processed++;
            // 404, throttles (zKillboard's 403/429 arrive as status 429) and
            // the attempt count all live in the shared path.
            await handleWorkerError(channel, msg, QUEUE_NAME, error, {
              warn: (m) => logger.warn(`  ${m} (${context})`),
              error: (m, e) => logger.error(`  ${m} (${context})`, e),
            });
          }
        },
        { noAck: false },
      );

      await new Promise(() => {});
    } catch (error) {
      if (isShuttingDown) break;
      logger.error('💥 worker connection lost, reconnecting in 5s...', error);
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }

  logger.info('🧹 worker cleanup completed');
  await prismaWorker.$disconnect();
}

function setupShutdownHandlers() {
  const shutdown = async () => {
    isShuttingDown = true;
    logger.warn('\n\n⚠️  received shutdown signal');
    logger.warn('🛑 stopping worker...');
    await prismaWorker.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

setupShutdownHandlers();
zkillboardWorker().catch((error) => {
  logger.error('💥 worker crashed:', error);
  process.exit(1);
});
