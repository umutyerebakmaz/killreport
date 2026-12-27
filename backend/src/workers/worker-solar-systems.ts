/**
 * Solar System Worker
 *
 * Writes exactly one table - solar_systems - and publishes the celestial IDs the
 * same ESI response already contains onto their own queues.
 *
 * This is a root scanner: it never skips a message. The "already in the
 * database?" filter belongs to the repair queues, exactly as queue-alliances
 * (unfiltered) and queue-alliance-corporation-characters (filtered) are split.
 *
 * The planet message carries moonIds and asteroidBeltIds because the
 * planet -> moon / belt nesting exists ONLY in this response: neither
 * /universe/moons/{id}/ nor /universe/asteroid_belts/{id}/ returns planet_id. If
 * the chain does not carry it, it is unrecoverable.
 *
 * Usage: yarn worker:solar-systems
 */

import { config } from '@config/config';
import logger from '@services/logger';
import prismaWorker from '@services/prisma-worker';
import { ensureAllQueuesExist, getRabbitMQChannel } from '@services/rabbitmq';
import { SolarSystemService } from '@services/solar-system/solar-system.service';
import {
  TOPOLOGY_QUEUES,
  envelope,
  openChainPublisher,
  publishTopologyConfirmed,
} from '../queues/topology-messages';
import { handleWorkerError } from './worker-error';
import type amqp from 'amqplib';

const QUEUE_NAME = 'esi_solar_systems_queue';
const SOURCE = 'worker-solar-systems';
// Concurrency, not a rate limit - the shared limiter (esiLimiter) owns the dispatch ceiling.
// Its job is to keep that ceiling fed, so it has to be at least a fraction of
// the target rate. Override per run with ESI_PREFETCH.
const PREFETCH_COUNT = Math.max(
  config.esi.prefetch,
  Math.ceil(config.esi.maxRequestsPerSecond / 2),
);
/** Queue quiet for this long, with nothing in flight, means the run is done. */
const IDLE_EXIT_MS = 5000;

interface EsiPlanet {
  planet_id: number;
  moons?: number[];
  asteroid_belts?: number[];
}

let emptyCheckInterval: NodeJS.Timeout | null = null;

async function processSolarSystem(
  publisher: amqp.ConfirmChannel,
  systemId: number,
  seq: number,
): Promise<void> {
  const data = await SolarSystemService.getSystemInfo(systemId);

  // Every one of these keys can be absent from the response, not merely empty:
  // 4-HWWF has no `stations`, Thera has no `stargates` and no `security_class`,
  // and Jita has planets with no `asteroid_belts`.
  const stargateIds: number[] = data.stargates ?? [];
  const stationIds: number[] = data.stations ?? [];
  const planets: EsiPlanet[] = data.planets ?? [];
  const starId: number | null = data.star_id ?? null;

  const systemRow = {
    name: data.name,
    constellation_id: data.constellation_id ?? null,
    security_status: data.security_status ?? null,
    security_class: data.security_class ?? null,
    star_id: starId,
    position_x: data.position?.x ?? null,
    position_y: data.position?.y ?? null,
    position_z: data.position?.z ?? null,
  };

  // One row, one table, no transaction. Every other table in the topology has a
  // single writer of its own now.
  await prismaWorker.solarSystem.upsert({
    where: { id: systemId },
    update: systemRow,
    create: { id: systemId, ...systemRow },
  });

  // The caller acks the system after this, so every child has to be safe with
  // the broker by then.
  await publishTopologyConfirmed(publisher, [
    ...(starId === null ? [] : [starId]).map((id) => ({
      queue: TOPOLOGY_QUEUES.stars,
      body: { ...envelope(SOURCE), starId: id, solarSystemId: systemId },
    })),
    ...stargateIds.map((stargateId) => ({
      queue: TOPOLOGY_QUEUES.stargates,
      body: { ...envelope(SOURCE), stargateId, solarSystemId: systemId },
    })),
    ...stationIds.map((stationId) => ({
      queue: TOPOLOGY_QUEUES.stations,
      body: { ...envelope(SOURCE), stationId, solarSystemId: systemId },
    })),
    ...planets.map((planet, p) => ({
      queue: TOPOLOGY_QUEUES.planets,
      body: {
        ...envelope(SOURCE),
        planetId: planet.planet_id,
        solarSystemId: systemId,
        orbitIndex: p + 1,
        moonIds: planet.moons ?? [],
        asteroidBeltIds: planet.asteroid_belts ?? [],
      },
    })),
  ]);

  const moonCount = planets.reduce((n, p) => n + (p.moons?.length ?? 0), 0);
  const beltCount = planets.reduce(
    (n, p) => n + (p.asteroid_belts?.length ?? 0),
    0,
  );
  logger.info(
    `  ✅ [${seq}] solar system ${systemId} - ${data.name} ` +
      `(${stargateIds.length} gates, ${stationIds.length} stations, ` +
      `${planets.length} planets -> ${moonCount} moons, ${beltCount} belts queued)`,
  );
}

async function startWorker() {
  logger.info('🚀 solar system worker started');
  logger.info(`📦 queue: ${QUEUE_NAME}`);
  logger.info(`⚡ prefetch: ${PREFETCH_COUNT} concurrent`);
  logger.info(
    `🚦 ESI ceiling: ${config.esi.maxRequestsPerSecond} req/sec (ESI_MAX_RPS)\n`,
  );

  try {
    await ensureAllQueuesExist();
    const channel = await getRabbitMQChannel();
    const publisher = await openChainPublisher();

    channel.prefetch(PREFETCH_COUNT);

    const queueInfo = await channel.checkQueue(QUEUE_NAME);
    logger.info(
      `📊 queue status: ${queueInfo.messageCount} messages waiting\n`,
    );

    let processed = 0;
    let errors = 0;
    let inFlight = 0;
    let lastMessageTime = Date.now();
    const startTime = Date.now();

    // One exit path for both the idle check below and Ctrl+C.
    const shutdown = async (code: number): Promise<void> => {
      if (emptyCheckInterval) clearInterval(emptyCheckInterval);
      try {
        await channel.close();
      } catch {
        // Already closing; nothing to do.
      }
      await prismaWorker.$disconnect();
      logger.info('✅ worker stopped gracefully');
      process.exit(code);
    };

    // Done means two things at once: nothing still in flight, and the queue
    // quiet for a full idle window. inFlight is what makes this safe to exit
    // on - with PREFETCH_COUNT > 1 the queue goes quiet while messages are
    // still being processed, and closing the channel then would requeue them
    // with their rows unwritten.
    emptyCheckInterval = setInterval(() => {
      if (inFlight > 0 || Date.now() - lastMessageTime <= IDLE_EXIT_MS) return;

      if (processed + errors === 0) {
        logger.info('💤 nothing to do: the queue was already empty.');
      } else {
        const duration = ((Date.now() - startTime) / 1000).toFixed(2);
        logger.info('\n' + '='.repeat(60));
        logger.info('🎉 all tasks completed!');
        logger.info(
          `✅ processed: ${processed}   ❌ errors: ${errors}   ⏱️  ${duration}s`,
        );
        logger.info('='.repeat(60));
        logger.info(
          '\n💡 the system queue is empty, but the chain is not done ',
        );
        logger.info('   until stars, stargates, stations, planets, moons and ');
        logger.info('   asteroid belts are all empty too.\n');
      }

      void shutdown(errors > 0 ? 1 : 0);
    }, 1000);

    await channel.consume(
      QUEUE_NAME,
      async (msg) => {
        if (!msg) return;
        lastMessageTime = Date.now();
        inFlight++;

        try {
          const systemId = parseInt(msg.content.toString());

          if (isNaN(systemId)) {
            logger.error('❌ invalid solar system ID:', msg.content.toString());
            errors++;
            channel.ack(msg);
            return;
          }

          try {
            await processSolarSystem(publisher, systemId, processed + 1);
            processed++;
            if (processed % 100 === 0) {
              logger.info(
                `📊 progress: ${processed} processed, ${errors} errors`,
              );
            }
            channel.ack(msg);
          } catch (error) {
            errors++;
            // 404, the 420 backoff and the attempt count all live in the
            // shared path now; this worker only says which message it was.
            await handleWorkerError(channel, msg, QUEUE_NAME, error, {
              warn: (m) => logger.warn(`  ${m} (solar system ${systemId})`),
              error: (m, e) =>
                logger.error(`  ${m} (solar system ${systemId})`, e),
            });
          }
        } finally {
          inFlight--;
        }
      },
      { noAck: false },
    );

    // SIGTERM too, not just SIGINT: timeout(1) and PM2 both send SIGTERM,
    // and without it the channel dies mid-message instead of draining.
    for (const signal of ['SIGINT', 'SIGTERM'] as const) {
      process.on(signal, () => {
        logger.warn(`\n🛑 ${signal} received, shutting down worker...`);
        void shutdown(0);
      });
    }
  } catch (error) {
    logger.error('❌ failed to start solar system worker:', error);
    process.exit(1);
  }
}

startWorker();
