import logger from '@services/logger';
import redis from '@services/redis-cache';

/**
 * Cache Manager Utility
 *
 * Reads Redis metrics for the workers page
 */

export class CacheManager {
  /**
   * Get comprehensive Redis metrics
   */
  static async getRedisMetrics(): Promise<{
    connected: boolean;
    memoryUsage: string;
    totalKeys: number;
    connectedClients: number;
    totalCommandsProcessed: number;
    commandsPerSecond: number;
    uptimeInSeconds: number;
  }> {
    try {
      const [memoryInfo, serverInfo, clientsInfo, statsInfo] =
        await Promise.all([
          redis.info('memory'),
          redis.info('server'),
          redis.info('clients'),
          redis.info('stats'),
        ]);

      // Parse memory usage
      const memoryLines = memoryInfo.split('\r\n');
      const usedMemoryLine = memoryLines.find((line) =>
        line.startsWith('used_memory_human:'),
      );
      const memoryUsage = usedMemoryLine
        ? usedMemoryLine.split(':')[1]
        : 'unknown';

      // Parse uptime
      const serverLines = serverInfo.split('\r\n');
      const uptimeLine = serverLines.find((line) =>
        line.startsWith('uptime_in_seconds:'),
      );
      const uptimeInSeconds = uptimeLine
        ? parseInt(uptimeLine.split(':')[1])
        : 0;

      // Parse connected clients
      const clientsLines = clientsInfo.split('\r\n');
      const connectedClientsLine = clientsLines.find((line) =>
        line.startsWith('connected_clients:'),
      );
      const connectedClients = connectedClientsLine
        ? parseInt(connectedClientsLine.split(':')[1])
        : 0;

      // Parse stats
      const statsLines = statsInfo.split('\r\n');
      const totalCommandsLine = statsLines.find((line) =>
        line.startsWith('total_commands_processed:'),
      );
      const totalCommandsProcessed = totalCommandsLine
        ? parseInt(totalCommandsLine.split(':')[1])
        : 0;

      const commandsPerSecLine = statsLines.find((line) =>
        line.startsWith('instantaneous_ops_per_sec:'),
      );
      const commandsPerSecond = commandsPerSecLine
        ? parseInt(commandsPerSecLine.split(':')[1])
        : 0;

      // Count total keys
      const totalKeys = await redis.dbsize();

      return {
        connected: true,
        memoryUsage,
        totalKeys,
        connectedClients,
        totalCommandsProcessed,
        commandsPerSecond,
        uptimeInSeconds,
      };
    } catch (error) {
      logger.error('error getting Redis metrics:', error);
      return {
        connected: false,
        memoryUsage: 'error',
        totalKeys: 0,
        connectedClients: 0,
        totalCommandsProcessed: 0,
        commandsPerSecond: 0,
        uptimeInSeconds: 0,
      };
    }
  }
}

export default CacheManager;
