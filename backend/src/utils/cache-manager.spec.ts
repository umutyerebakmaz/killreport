import { beforeEach, describe, expect, it, vi } from 'vitest';

const { redisMock, logger } = vi.hoisted(() => ({
  redisMock: {
    info: vi.fn(),
    dbsize: vi.fn(),
  },
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@services/redis-cache', () => ({
  default: redisMock,
  redisCache: redisMock,
}));
vi.mock('@services/logger', () => ({ default: logger }));

import CacheManager from './cache-manager';

beforeEach(() => {
  redisMock.dbsize.mockResolvedValue(0);
});

describe('getRedisMetrics', () => {
  const INFO: Record<string, string> = {
    memory: '# Memory\r\nused_memory_human:2.50M\r\n',
    server: '# Server\r\nredis_version:7.2.4\r\nuptime_in_seconds:86400\r\n',
    clients: '# Clients\r\nconnected_clients:12\r\n',
    stats:
      '# Stats\r\ntotal_commands_processed:987654\r\ninstantaneous_ops_per_sec:42\r\n',
  };

  it('parses memory, uptime, clients and command counters', async () => {
    redisMock.info.mockImplementation(
      async (section: string) => INFO[section] ?? '',
    );
    redisMock.dbsize.mockResolvedValue(1234);

    await expect(CacheManager.getRedisMetrics()).resolves.toEqual({
      connected: true,
      memoryUsage: '2.50M',
      totalKeys: 1234,
      connectedClients: 12,
      totalCommandsProcessed: 987654,
      commandsPerSecond: 42,
      uptimeInSeconds: 86400,
    });
  });

  it('falls back to zeros for fields the INFO output does not carry', async () => {
    redisMock.info.mockResolvedValue('');
    redisMock.dbsize.mockResolvedValue(0);

    await expect(CacheManager.getRedisMetrics()).resolves.toMatchObject({
      connected: true,
      memoryUsage: 'unknown',
      connectedClients: 0,
      totalCommandsProcessed: 0,
      commandsPerSecond: 0,
      uptimeInSeconds: 0,
    });
  });

  it('reports disconnected with zeroed counters when Redis fails', async () => {
    const failure = new Error('ECONNREFUSED');
    redisMock.info.mockRejectedValue(failure);

    await expect(CacheManager.getRedisMetrics()).resolves.toEqual({
      connected: false,
      memoryUsage: 'error',
      totalKeys: 0,
      connectedClients: 0,
      totalCommandsProcessed: 0,
      commandsPerSecond: 0,
      uptimeInSeconds: 0,
    });
    expect(logger.error).toHaveBeenCalledWith(
      'error getting Redis metrics:',
      failure,
    );
  });
});
