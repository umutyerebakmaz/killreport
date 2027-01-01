import { config } from '@config/config';
import amqp from 'amqplib';
import { ALL_QUEUES, RETRY_TOPOLOGY, TOPOLOGY_QUEUES } from './queue-names';

let channel: amqp.Channel | null = null;
let connection: amqp.Connection | null = null;

// Shared connection for monitoring to avoid overwhelming RabbitMQ
let monitoringConnection: amqp.Connection | null = null;
let monitoringChannel: amqp.Channel | null = null;
let lastConnectionAttempt = 0;
const CONNECTION_RETRY_DELAY = 2000; // 2 seconds between retry attempts (frontend polls every 5s)

export async function getRabbitMQChannel(): Promise<amqp.Channel> {
  if (channel) {
    return channel;
  }

  try {
    const conn = (await amqp.connect(
      config.rabbitmq.url,
    )) as unknown as amqp.Connection;
    connection = conn;

    // Handle connection errors
    conn.on('error', (err) => {
      console.error('RabbitMQ connection error:', err.message);
      channel = null;
      connection = null;
    });

    conn.on('close', () => {
      console.log('RabbitMQ connection closed');
      channel = null;
      connection = null;
    });

    const ch = (await (conn as any).createChannel()) as amqp.Channel;
    channel = ch;
    // Each worker/queue script asserts its own queue - no need for global queue
    console.log('connected to RabbitMQ and channel is ready');
    return ch;
  } catch (error) {
    console.error('failed to connect to RabbitMQ', error);
    throw error;
  }
}

/**
 * A new confirm channel on the shared connection, for a publisher that must
 * know the broker has every message before it exits. Not cached: the caller
 * closes it. The plain channel above stays as it is for everything else.
 */
export async function getRabbitMQConfirmChannel(): Promise<amqp.ConfirmChannel> {
  await getRabbitMQChannel();
  if (!connection) {
    throw new Error('RabbitMQ connection is not open');
  }
  return (await (
    connection as any
  ).createConfirmChannel()) as amqp.ConfirmChannel;
}

async function getMonitoringChannel(): Promise<amqp.Channel | null> {
  try {
    // If we have a valid channel, return it
    if (monitoringChannel) {
      return monitoringChannel;
    }

    // If we have a connection but no channel, create channel
    if (monitoringConnection && !monitoringChannel) {
      const ch = (await (
        monitoringConnection as any
      ).createChannel()) as amqp.Channel;
      monitoringChannel = ch;
      return ch;
    }

    // Check rate limiting for NEW connections only
    const now = Date.now();
    if (now - lastConnectionAttempt < CONNECTION_RETRY_DELAY) {
      return null;
    }

    // Create new connection if needed
    lastConnectionAttempt = now;
    // The timeout covers a broker that accepts the connection but never
    // answers; without it every monitoring round would leave a socket hanging.
    const conn = (await amqp.connect(config.rabbitmq.url, {
      timeout: 5000,
    })) as unknown as amqp.Connection;
    monitoringConnection = conn;

    conn.on('error', () => {
      monitoringConnection = null;
      monitoringChannel = null;
    });

    conn.on('close', () => {
      monitoringConnection = null;
      monitoringChannel = null;
    });

    const ch = (await (conn as any).createChannel()) as amqp.Channel;
    monitoringChannel = ch;

    return ch;
  } catch (error) {
    lastConnectionAttempt = Date.now();
    monitoringConnection = null;
    monitoringChannel = null;
    return null;
  }
}

export async function publishToQueue(queueName: string, message: string) {
  try {
    const ch = await getRabbitMQChannel();
    // No assertQueue here. It passed `{ durable: true }` with NO
    // x-max-priority, which disagrees with ensureAllQueuesExist()'s
    // declaration — it only ever worked because the server declares every
    // queue correctly at startup, before this runs. Reverse that order once
    // and it is a 406. Declaration lives in ensureAllQueuesExist() alone.
    ch.sendToQueue(queueName, Buffer.from(message), { persistent: true });
  } catch (error) {
    console.error('failed to publish message to queue', error);
  }
}

/**
 * Ensure all queues exist in RabbitMQ
 * Called on server startup to make queues visible in management UI
 */
export async function ensureAllQueuesExist(): Promise<void> {
  try {
    const ch = await getRabbitMQChannel();

    console.log('📋 ensuring all RabbitMQ queues exist...');

    // The dead letter exchange is a FANOUT and the retry exchange is a
    // DIRECT, and the pair is the whole trick. A message carries its origin
    // queue's name as its routing key (sendToQueue publishes to the default
    // exchange with the queue name as the key), and RabbitMQ preserves that
    // key across a dead-letter hop. Fanout ignores the key, so one wait queue
    // catches them all without a binding per queue; the key survives the wait,
    // so the direct retry exchange sends the message back to exactly the
    // queue it failed in. A direct dlx would route on the origin queue's name,
    // the wait queue is bound under no such name, and every failure would be
    // dropped on its first attempt.
    await ch.assertExchange(RETRY_TOPOLOGY.dlx, 'fanout', { durable: true });
    await ch.assertExchange(RETRY_TOPOLOGY.retry, 'direct', { durable: true });

    // The wait queue has no consumer: the TTL is the delay, and expiry
    // dead-letters the message on to the retry exchange, which routes it back
    // to the queue it came from.
    await ch.assertQueue(RETRY_TOPOLOGY.wait, {
      durable: true,
      arguments: {
        'x-max-priority': 10,
        'x-message-ttl': RETRY_TOPOLOGY.waitTtlMs,
        'x-dead-letter-exchange': RETRY_TOPOLOGY.retry,
      },
    });

    await ch.assertQueue(RETRY_TOPOLOGY.parking, {
      durable: true,
      arguments: { 'x-max-priority': 10 },
    });

    // Empty routing key, which is what a fanout binding takes: it binds the
    // wait queue to everything the dead letter exchange receives.
    await ch.bindQueue(RETRY_TOPOLOGY.wait, RETRY_TOPOLOGY.dlx, '');

    for (const queueName of ALL_QUEUES) {
      await ch.assertQueue(queueName, {
        durable: true,
        arguments: { 'x-max-priority': 10 },
      });
      // Every application queue binds to the retry exchange under its own
      // name, so an expired message returns to exactly where it failed.
      await ch.bindQueue(queueName, RETRY_TOPOLOGY.retry, queueName);
    }

    console.log(`✅ all ${ALL_QUEUES.length} queues verified in RabbitMQ`);
  } catch (error) {
    console.error('❌ failed to ensure queues exist:', error);
    // Don't throw - server should still start
  }
}

/**
 * Get queue statistics for monitoring
 * Returns 0s if queue doesn't exist instead of throwing error
 * Uses separate channel to avoid conflicts with main channel
 */
export async function getQueueStats(queueName: string): Promise<{
  messageCount: number;
  consumerCount: number;
  exists: boolean;
}> {
  try {
    const ch = await getMonitoringChannel();

    if (!ch) {
      // Connection not available, return zeros silently
      return {
        messageCount: 0,
        consumerCount: 0,
        exists: false,
      };
    }

    // Use checkQueue to get stats without creating queue
    const queueInfo = await ch.checkQueue(queueName);

    return {
      messageCount: queueInfo.messageCount,
      consumerCount: queueInfo.consumerCount,
      exists: true,
    };
  } catch (error: any) {
    // Queue doesn't exist (404) - return zeros silently
    if (error.code === 404) {
      return {
        messageCount: 0,
        consumerCount: 0,
        exists: false,
      };
    }

    // Connection errors - return zeros silently and reset connection
    if (
      error.code === 'ECONNRESET' ||
      error.code === 'ECONNREFUSED' ||
      error.syscall === 'read'
    ) {
      monitoringConnection = null;
      monitoringChannel = null;
      return {
        messageCount: 0,
        consumerCount: 0,
        exists: false,
      };
    }

    // Other errors - return zeros silently
    return {
      messageCount: 0,
      consumerCount: 0,
      exists: false,
    };
  }
} /**
 * Get all queue statistics
 */
// Track RabbitMQ connection state
let lastConnectionError: Date | null = null;
let connectionErrorLogged = false;

export async function getAllQueueStats(): Promise<
  Array<{
    name: string;
    messageCount: number;
    consumerCount: number;
    active: boolean;
  }>
> {
  const results: Array<{
    name: string;
    messageCount: number;
    consumerCount: number;
    active: boolean;
  }> = [];

  let hasConnectionError = false;

  // Check each queue sequentially to avoid connection issues
  for (const queueName of [...ALL_QUEUES, ...TOPOLOGY_QUEUES]) {
    try {
      const { messageCount, consumerCount, exists } =
        await getQueueStats(queueName);
      results.push({
        name: queueName,
        messageCount,
        consumerCount,
        active: consumerCount > 0 && exists,
      });

      // Connection successful - reset error tracking
      if (connectionErrorLogged) {
        console.log('✅ RabbitMQ connection restored');
        connectionErrorLogged = false;
      }
    } catch (error: any) {
      hasConnectionError = true;

      // Add queue with zeros if error
      results.push({
        name: queueName,
        messageCount: 0,
        consumerCount: 0,
        active: false,
      });
    }
  }

  // Log connection error only once every 60 seconds
  if (hasConnectionError) {
    const now = new Date();
    if (
      !lastConnectionError ||
      now.getTime() - lastConnectionError.getTime() > 60000
    ) {
      console.warn(
        '⚠️  RabbitMQ connection failed - worker monitoring unavailable (will retry silently)',
      );
      lastConnectionError = now;
      connectionErrorLogged = true;
    }
  }

  return results;
}
