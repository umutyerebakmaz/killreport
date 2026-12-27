import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// These workers start consuming when they are imported, so the spec hands
// them a fake channel and keeps the callback each one registers.
const m = vi.hoisted(() => {
  const consumers = new Map<string, (msg: unknown) => Promise<void>>();
  const channel = {
    prefetch: vi.fn(),
    on: vi.fn(),
    ack: vi.fn(),
    checkQueue: vi.fn(async () => ({ messageCount: 1 })),
    sendToQueue: vi.fn(),
    consume: vi.fn((queue: string, fn: (msg: unknown) => Promise<void>) => {
      consumers.set(queue, fn);
    }),
  };
  type Confirm = (err: Error | null) => void;
  const sent: { queue: string; body: any; confirm: Confirm }[] = [];
  const confirmClosers: (() => void)[] = [];
  const confirmChannel = {
    on: vi.fn((event: string, listener: () => void) => {
      if (event === 'close') confirmClosers.push(listener);
    }),
    setMaxListeners: vi.fn(),
    once: vi.fn(),
    removeListener: vi.fn(),
    close: vi.fn(async () => {}),
    sendToQueue: vi.fn(
      (queue: string, body: Buffer, _options: unknown, confirm: Confirm) => {
        sent.push({ queue, body: JSON.parse(body.toString()), confirm });
      },
    ),
  };
  const table = () => ({
    findUnique: vi.fn(),
    findMany: vi.fn(),
    upsert: vi.fn(),
    update: vi.fn(),
  });
  return {
    consumers,
    channel,
    confirmChannel,
    confirmClosers,
    sent,
    prisma: {
      region: table(),
      constellation: table(),
      solarSystem: table(),
      planet: table(),
      $disconnect: vi.fn(),
    },
    esiGet: vi.fn(),
    getSystemInfo: vi.fn(),
    getPlanet: vi.fn(),
    handleWorkerError: vi.fn(),
  };
});

vi.mock('@config/config', () => ({
  config: { esi: { prefetch: 10, maxRequestsPerSecond: 50 } },
}));
vi.mock('@services/logger', () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock('@services/prisma-worker', () => ({ default: m.prisma }));
vi.mock('@services/rabbitmq', () => ({
  ensureAllQueuesExist: vi.fn(),
  getRabbitMQChannel: vi.fn(async () => m.channel),
  getRabbitMQConfirmChannel: vi.fn(async () => m.confirmChannel),
}));
vi.mock('@services/esi-client', () => ({ esiClient: { get: m.esiGet } }));
vi.mock('@services/solar-system/solar-system.service', () => ({
  SolarSystemService: { getSystemInfo: m.getSystemInfo },
}));
vi.mock('@services/universe/universe.service', () => ({
  UniverseService: { getPlanet: m.getPlanet },
}));
vi.mock('./worker-error', () => ({ handleWorkerError: m.handleWorkerError }));

const deliver = (queue: string, body: unknown) =>
  m.consumers.get(queue)!({ content: Buffer.from(JSON.stringify(body)) });

beforeAll(async () => {
  vi.useFakeTimers();
  vi.spyOn(process, 'on').mockReturnThis();
  await import('./worker-regions.js');
  await import('./worker-constellations.js');
  await import('./worker-solar-systems.js');
  await import('./worker-planets.js');
  await vi.waitFor(() => expect(m.consumers.size).toBe(4));
});

beforeEach(() => {
  vi.clearAllMocks();
  m.sent.length = 0;
});

describe('region and constellation workers', () => {
  it('refreshes a region that is already stored', async () => {
    m.prisma.region.findUnique.mockResolvedValue({ id: 10000002 });
    m.esiGet.mockResolvedValue({ data: { name: 'The Forge' } });

    const done = deliver('esi_regions_queue', 10000002);
    await vi.runOnlyPendingTimersAsync();
    await done;

    expect(m.prisma.region.upsert.mock.calls[0][0].update).toMatchObject({
      name: 'The Forge',
    });
    expect(m.channel.ack).toHaveBeenCalledTimes(1);
  });

  it('refreshes a constellation that is already stored', async () => {
    m.prisma.constellation.findUnique.mockResolvedValue({ id: 20000020 });
    m.esiGet.mockResolvedValue({ data: { name: 'Kimotoro' } });

    const done = deliver('esi_constellations_queue', 20000020);
    await vi.runOnlyPendingTimersAsync();
    await done;

    expect(m.prisma.constellation.upsert.mock.calls[0][0].update).toMatchObject(
      { name: 'Kimotoro' },
    );
    expect(m.channel.ack).toHaveBeenCalledTimes(1);
  });
});

describe('chain workers', () => {
  it('stops the process when the confirm channel closes', async () => {
    const exit = vi.spyOn(process, 'exit').mockReturnValue(undefined as never);
    expect(m.confirmClosers).toHaveLength(2);
    m.confirmClosers.forEach((close) => close());
    expect(exit.mock.calls).toEqual([[1], [1]]);
    exit.mockRestore();
  });

  const system = () => {
    m.getSystemInfo.mockResolvedValue({
      name: 'Jita',
      star_id: 40009076,
      planets: [{ planet_id: 40009082, moons: [40009083] }],
    });
    return deliver('esi_solar_systems_queue', 30000142);
  };
  const planet = () => {
    m.getPlanet.mockResolvedValue({ name: 'Jita IV' });
    return deliver('esi_planets_queue', {
      planetId: 40009082,
      solarSystemId: 30000142,
      orbitIndex: 4,
      moonIds: [40009083],
      asteroidBeltIds: [40009084],
    });
  };

  it.each([
    ['solar system', system, ['esi_stars_queue', 'esi_planets_queue']],
    ['planet', planet, ['esi_moons_queue', 'esi_asteroid_belts_queue']],
  ])(
    'acks a %s only once the broker has its children',
    async (_name, run, queues) => {
      const done = run();
      await vi.waitFor(() => expect(m.sent).toHaveLength(2));
      expect(m.sent.map((s) => s.queue)).toEqual(queues);
      expect(m.channel.ack).not.toHaveBeenCalled();

      m.sent.forEach((s) => s.confirm(null));
      await done;
      expect(m.channel.ack).toHaveBeenCalledTimes(1);
      expect(m.handleWorkerError).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['solar system', system],
    ['planet', planet],
  ])('does not ack a %s whose child was refused', async (_name, run) => {
    const done = run();
    await vi.waitFor(() => expect(m.sent).toHaveLength(2));
    m.sent[0].confirm(null);
    m.sent[1].confirm(new Error('nacked'));
    await done;

    expect(m.channel.ack).not.toHaveBeenCalled();
    expect(m.handleWorkerError).toHaveBeenCalledTimes(1);
  });
});
