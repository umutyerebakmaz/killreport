/**
 * Queue Planets Script
 *
 * Repair tool, not part of the normal flow. The chain creates planet rows:
 * worker-solar-systems publishes them and worker-planets writes them. A planet
 * row with no name means its ESI enrichment failed at some point.
 *
 * The child lists stay empty. worker-planets numbers children by their place in
 * the list, so sending the ones the database has could renumber them when one is
 * missing, and nameless children have repair queues of their own.
 *
 * Usage: yarn queue:planets
 */

import logger from '@services/logger';
import prismaWorker from '@services/prisma-worker';
import { ensureAllQueuesExist, getRabbitMQChannel } from '@services/rabbitmq';
import {
  TOPOLOGY_QUEUES,
  envelope,
  publishTopology,
} from './topology-messages';

const QUEUE_NAME = TOPOLOGY_QUEUES.planets;
const SOURCE = 'queue-planets';

async function queuePlanets() {
  logger.info('planet repair queue script started');

  try {
    // The IDs come from the database with WHERE name IS NULL, so a re-run queues
    // only what is still missing. None of the six celestial types has a list
    // endpoint, so the database is the only possible source; POST
    // /universe/names cannot resolve them either.
    const rows = await prismaWorker.planet.findMany({
      where: { name: null },
      select: { id: true, solar_system_id: true, orbit_index: true },
      orderBy: { id: 'asc' },
    });

    if (rows.length === 0) {
      logger.info('nothing to do: every planet row already has a name.');
      await prismaWorker.$disconnect();
      process.exit(0);
    }

    logger.info(`found ${rows.length} planet rows with no name`);

    await ensureAllQueuesExist();
    const channel = await getRabbitMQChannel();

    for (const row of rows) {
      publishTopology(channel, QUEUE_NAME, {
        ...envelope(SOURCE),
        planetId: row.id,
        solarSystemId: row.solar_system_id,
        // orbit_index is nullable in the schema but always written by the chain;
        // 0 marks a row that predates it and is worth spotting in the logs.
        orbitIndex: row.orbit_index ?? 0,
        moonIds: [],
        asteroidBeltIds: [],
      });
    }

    logger.info(`queued ${rows.length} messages to ${QUEUE_NAME}`);
    logger.info('now run the worker to process them: yarn worker:planets');

    await channel.close();
    await prismaWorker.$disconnect();
    process.exit(0);
  } catch (error) {
    logger.error('failed to queue planets', { error });
    process.exit(1);
  }
}

queuePlanets();
