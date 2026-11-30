/**
 * Backfill Killmail Values Worker
 *
 * Calculates and updates total_value, destroyed_value, dropped_value for historical killmails
 * Processes killmails from backfill_killmail_values_queue
 *
 * Features:
 * - Batch processing for efficiency
 * - Single market price query for all items
 * - Progress tracking and statistics
 * - killmails and killmail_filters written in one transaction
 * - Rust counterpart: `yarn worker:backfill-values:rs`
 *
 * Usage: yarn worker:backfill-values
 *
 * Run multiple instances in parallel for faster processing:
 *   yarn worker:backfill-values & yarn worker:backfill-values & yarn worker:backfill-values
 */
import { calculateKillmailValues } from '@helpers/calculate-killmail-values';
import logger from '@services/logger';
import prismaWorker from '@services/prisma-worker';
import { ensureAllQueuesExist, getRabbitMQChannel } from '@services/rabbitmq';
import { handleWorkerError } from './worker-error';

const QUEUE_NAME = 'backfill_killmail_values_queue';
const PREFETCH_COUNT = 10; // Process 10 killmails at a time
const STATS_INTERVAL = 50; // Log stats every N processed killmails

interface BackfillMessage {
  killmailId: number;
  queuedAt: string;
  source: string;
}

interface KillmailValues {
  totalValue: number;
  destroyedValue: number;
  droppedValue: number;
  settled: boolean;
}

/**
 * Save a killmail's values and the denormalized copy `killmail_filters`
 * keeps for scope-and-value queries, in one transaction: this worker is the
 * copy's second writer, and a crash between the two would leave it stale.
 */
export async function saveValues(
  killmailId: number,
  values: KillmailValues,
): Promise<void> {
  await prismaWorker.$transaction(async (tx) => {
    await tx.killmail.update({
      where: { killmail_id: killmailId },
      data: {
        total_value: values.totalValue,
        destroyed_value: values.destroyedValue,
        dropped_value: values.droppedValue,
        values_settled: values.settled,
      },
    });
    await tx.$executeRaw`
      UPDATE killmail_filters
      SET total_value = ${values.totalValue}
      WHERE killmail_id = ${killmailId}
    `;
  });
}

/** Zero and settled: the value stays as it is, `values_settled` flips. */
export async function markSettled(killmailId: number): Promise<void> {
  await prismaWorker.killmail.update({
    where: { killmail_id: killmailId },
    data: { values_settled: true },
  });
}

async function backfillValuesWorker() {
  logger.info('💰 backfill killmail values worker started');
  logger.info(`📦 queue: ${QUEUE_NAME}`);
  logger.info(`⚡ prefetch: ${PREFETCH_COUNT} concurrent`);
  logger.info(`📊 stats interval: every ${STATS_INTERVAL} killmails\n`);

  let totalProcessed = 0;
  let totalUpdated = 0;
  let totalSkipped = 0;
  let totalErrors = 0;
  let startTime = Date.now();
  let lastMessageTime = Date.now();

  try {
    await ensureAllQueuesExist();
    const channel = await getRabbitMQChannel();

    channel.prefetch(PREFETCH_COUNT);

    logger.info('✅ connected to RabbitMQ');
    logger.info('⏳ waiting for killmails...\n');

    // Check if queue is empty periodically
    const emptyCheckInterval = setInterval(async () => {
      const timeSinceLastMessage = Date.now() - lastMessageTime;
      if (timeSinceLastMessage > 5000 && totalProcessed > 0) {
        const elapsedSeconds = (Date.now() - startTime) / 1000;
        const rate = totalProcessed / elapsedSeconds;

        logger.info('\n' + '━'.repeat(60));
        logger.info('✅ queue completed!');
        logger.info(`📊 total: ${totalProcessed.toLocaleString()} processed`);
        logger.info(`   ✓ updated: ${totalUpdated.toLocaleString()}`);
        logger.info(`   - skipped: ${totalSkipped.toLocaleString()}`);
        logger.info(`   ✗ errors: ${totalErrors.toLocaleString()}`);
        logger.info(`⏱️  rate: ${rate.toFixed(2)} killmails/sec`);
        logger.info(
          `🕐 time: ${Math.floor(elapsedSeconds / 60)}m ${Math.floor(elapsedSeconds % 60)}s`,
        );
        logger.info('━'.repeat(60) + '\n');
        logger.info('⏳ waiting for new messages...\n');
      }
    }, 5000);

    channel.consume(QUEUE_NAME, async (msg) => {
      if (msg) lastMessageTime = Date.now();
      if (!msg) return;

      const message: BackfillMessage = JSON.parse(msg.content.toString());
      const killmailId = message.killmailId;

      // Validate killmailId
      if (!killmailId || typeof killmailId !== 'number') {
        logger.warn(
          `⚠️  invalid killmailId in message: ${JSON.stringify(message)}`,
        );
        totalErrors++;
        totalProcessed++;
        channel.ack(msg); // Remove invalid message
        return;
      }

      try {
        // Fetch killmail with items
        const killmail = await prismaWorker.killmail.findUnique({
          where: { killmail_id: killmailId },
          select: {
            killmail_time: true,
            victim: { select: { ship_type_id: true } },
            items: {
              select: {
                item_type_id: true,
                quantity_destroyed: true,
                quantity_dropped: true,
                singleton: true,
              },
            },
          },
        });

        if (!killmail) {
          logger.warn(
            `⚠️  [${totalProcessed + 1}] killmail ${killmailId} not found`,
          );
          totalSkipped++;
          totalProcessed++;
          channel.ack(msg);
          return;
        }

        if (!killmail.victim) {
          logger.warn(
            `⚠️  [${totalProcessed + 1}] killmail ${killmailId} has no victim`,
          );
          totalSkipped++;
          totalProcessed++;
          channel.ack(msg);
          return;
        }

        // Calculate values using the shared helper function (includes BPO/BPC handling)
        const values = await calculateKillmailValues({
          killmailTime: killmail.killmail_time,
          victim: killmail.victim,
          items: killmail.items.map((item) => ({
            item_type_id: item.item_type_id,
            quantity_destroyed: item.quantity_destroyed ?? undefined,
            quantity_dropped: item.quantity_dropped ?? undefined,
            singleton: item.singleton,
          })),
        });

        // Log calculated values for debugging
        if (totalProcessed % 10 === 0) {
          logger.info(
            `💰 [${totalProcessed + 1}] KM ${killmailId}: total=${values.totalValue.toFixed(2)}, destroyed=${values.destroyedValue.toFixed(2)}, dropped=${values.droppedValue.toFixed(2)}, settled=${values.settled}`,
          );
        }

        // All values zero: no market data. Unsettled, the row keeps its
        // value and a later run tries again; settled, every price is final
        // and nothing has one, so only mark it.
        if (
          values.totalValue === 0 &&
          values.destroyedValue === 0 &&
          values.droppedValue === 0
        ) {
          if (values.settled) {
            await markSettled(killmailId);
            totalUpdated++;
          } else {
            logger.warn(
              `⚠️  [${totalProcessed + 1}] killmail ${killmailId} has zero values - skipping update`,
            );
            totalSkipped++;
          }
          totalProcessed++;
          channel.ack(msg);
          return;
        }

        await saveValues(killmailId, values);
        totalUpdated++;

        totalProcessed++;
        channel.ack(msg);

        // Log progress
        if (totalProcessed % STATS_INTERVAL === 0) {
          const rate = totalProcessed / ((Date.now() - startTime) / 1000);
          logger.info(
            `📊 [${totalProcessed}] rate: ${rate.toFixed(2)}/sec | ` +
              `updated: ${totalUpdated} | skipped: ${totalSkipped} | errors: ${totalErrors}`,
          );
        }
      } catch (error) {
        totalErrors++;
        totalProcessed++;
        // 404, the 420 backoff and the attempt count all live in the
        // shared path now; this worker only says which message it was.
        await handleWorkerError(channel, msg, QUEUE_NAME, error, {
          warn: (m) => logger.warn(`  ${m} (killmail ${killmailId})`),
          error: (m, e) => logger.error(`  ${m} (killmail ${killmailId})`, e),
        });
      }
    });

    // Graceful shutdown
    process.on('SIGINT', async () => {
      logger.info('\n🛑 shutting down gracefully...');
      clearInterval(emptyCheckInterval);
      await channel.close();
      await prismaWorker.$disconnect();
      process.exit(0);
    });
  } catch (error) {
    logger.error('worker failed to start', { error });
    await prismaWorker.$disconnect();
    process.exit(1);
  }
}

if (require.main === module) {
  backfillValuesWorker();
}
