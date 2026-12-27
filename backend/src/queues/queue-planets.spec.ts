import { beforeEach, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  channel: { sendToQueue: vi.fn(), close: vi.fn() },
  children: vi.fn(async () => [{ id: 40009084, planet_id: 40009082 }]),
}));

vi.mock('@services/logger', () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock('@services/prisma-worker', () => ({
  default: {
    planet: {
      findMany: vi.fn(async () => [
        { id: 40009082, solar_system_id: 30000142, orbit_index: 4 },
      ]),
    },
    moon: { findMany: m.children },
    asteroidBelt: { findMany: m.children },
    $disconnect: vi.fn(),
  },
}));
vi.mock('@services/rabbitmq', () => ({
  ensureAllQueuesExist: vi.fn(),
  getRabbitMQChannel: vi.fn(async () => m.channel),
  getRabbitMQConfirmChannel: vi.fn(),
}));

beforeEach(() => {
  vi.spyOn(process, 'exit').mockReturnValue(undefined as never);
});

// worker-planets numbers children by their place in the list, so a repair
// that listed the stored ones could renumber them.
it('queues a nameless planet without its children', async () => {
  await import('./queue-planets.js');
  await vi.waitFor(() => expect(m.channel.sendToQueue).toHaveBeenCalled());

  const body = JSON.parse(m.channel.sendToQueue.mock.calls[0][1].toString());
  expect(body).toMatchObject({
    planetId: 40009082,
    orbitIndex: 4,
    moonIds: [],
    asteroidBeltIds: [],
  });
});
