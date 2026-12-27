import { esiClient } from '@services/esi-client';
import logger from '@services/logger';
import prismaWorker from '@services/prisma-worker';
import { ensureAllQueuesExist, getRabbitMQChannel } from '@services/rabbitmq';
import { handleWorkerError } from './worker-error';

interface EsiRegion {
  name: string;
  description?: string;
}

const QUEUE_NAME = 'esi_regions_queue';
const RATE_LIMIT_DELAY = 100; // Wait 100ms between each request (10 requests per second)

/**
 * Fetches region information from ESI and saves it to the database
 */
async function processRegion(regionId: number): Promise<void> {
  // Fetch region information from ESI
  const response = await esiClient.get<EsiRegion>(
    `/latest/universe/regions/${regionId}/`,
  );
  const data = response.data;

  // Save to database using Prisma
  await prismaWorker.region.upsert({
    where: { id: regionId },
    update: {
      name: data.name,
      description: data.description || null,
    },
    create: {
      id: regionId,
      name: data.name,
      description: data.description || null,
    },
  });

  logger.debug(`✅ saved region ${regionId} - ${data.name}`);

  // Short wait for rate limiting - only after successful ESI calls
  await sleep(RATE_LIMIT_DELAY);
}

/**
 * Prints completion summary when queue is empty
 */
function printCompletionSummary(
  processedCount: number,
  errorCount: number,
  startTime: number,
) {
  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  logger.info('\n' + '='.repeat(60));
  logger.info('🎉 all tasks completed!');
  logger.info('='.repeat(60));
  logger.info(`✅ processed: ${processedCount}`);
  logger.info(`❌ errors: ${errorCount}`);
  logger.info(`📊 total: ${processedCount + errorCount}`);
  logger.info(`⏱️  duration: ${duration}s`);
  logger.info('='.repeat(60));
  logger.info('\n💡 queue is empty, waiting for new messages...');
  logger.info('   press CTRL+C to stop.\n');
}

/**
 * Worker - Receives and processes messages from RabbitMQ
 */
async function startWorker() {
  try {
    await ensureAllQueuesExist();
    const channel = await getRabbitMQChannel();

    let processedCount = 0;
    let errorCount = 0;
    let startTime = Date.now();

    logger.info('🚀 region worker started');
    logger.info('==========================');
    logger.info(`📡 listening to queue: ${QUEUE_NAME}`);
    logger.info(`⏱️  rate limit: ${1000 / RATE_LIMIT_DELAY} requests/second\n`);

    // Check initial queue status
    const queueInfo = await channel.checkQueue(QUEUE_NAME);
    logger.info(
      `📊 queue status: ${queueInfo.messageCount} messages waiting\n`,
    );

    // Process only 1 message at a time
    channel.prefetch(1);

    channel.consume(
      QUEUE_NAME,
      async (msg) => {
        if (!msg) return;

        const regionId = parseInt(msg.content.toString());

        if (isNaN(regionId)) {
          logger.error('❌ invalid region ID:', msg.content.toString());
          channel.ack(msg);
          errorCount++;
          return;
        }

        try {
          // An existing row is refreshed, never skipped: a re-run is how what
          // CCP changed gets here.
          await processRegion(regionId);
          processedCount++;
          channel.ack(msg);

          // Check if queue is empty
          const currentQueue = await channel.checkQueue(QUEUE_NAME);
          if (currentQueue.messageCount === 0) {
            printCompletionSummary(processedCount, errorCount, startTime);
          }
        } catch (error) {
          errorCount++;
          // 404, the 420 backoff and the attempt count all live in the
          // shared path now; this worker only says which message it was.
          await handleWorkerError(channel, msg, QUEUE_NAME, error, {
            warn: (m) => logger.warn(`  ${m} (region ${regionId})`),
            error: (m, e) => logger.error(`  ${m} (region ${regionId})`, e),
          });
        }
      },
      { noAck: false },
    );

    // Graceful shutdown
    process.on('SIGINT', async () => {
      logger.warn('\n\n🛑 shutting down worker...');
      await channel.close();
      await prismaWorker.$disconnect();
      logger.info('✅ worker stopped gracefully');
      process.exit(0);
    });
  } catch (error) {
    logger.error('❌ failed to start worker:', error);
    process.exit(1);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

startWorker();
