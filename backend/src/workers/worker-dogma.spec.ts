import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// The three dogma workers start consuming when they are imported, so the
// spec hands them a fake channel and keeps the callback each one registers.
const m = vi.hoisted(() => {
  const consumers = new Map<string, (msg: unknown) => Promise<void>>();
  const channel = {
    prefetch: vi.fn(),
    on: vi.fn(),
    ack: vi.fn(),
    consume: vi.fn((queue: string, fn: (msg: unknown) => Promise<void>) => {
      consumers.set(queue, fn);
    }),
  };
  const table = () => ({
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    upsert: vi.fn(),
    deleteMany: vi.fn(),
    createMany: vi.fn(),
  });
  const prisma = {
    type: table(),
    dogmaAttribute: table(),
    dogmaEffect: table(),
    typeDogmaAttribute: table(),
    typeDogmaEffect: table(),
    $disconnect: vi.fn(),
    $transaction: vi.fn(),
  };
  return {
    consumers,
    channel,
    prisma,
    getAttributeInfo: vi.fn(),
    getEffectInfo: vi.fn(),
    getTypeInfo: vi.fn(),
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
}));
vi.mock('@services/esi-client', () => ({ esiClient: { get: vi.fn() } }));
vi.mock('@services/dogma', async (original) => ({
  ...(await original<object>()),
  DogmaAttributeService: { getAttributeInfo: m.getAttributeInfo },
  DogmaEffectService: { getEffectInfo: m.getEffectInfo },
}));
vi.mock('@services/type', () => ({
  TypeService: { getTypeInfo: m.getTypeInfo },
}));
vi.mock('./worker-error', () => ({ handleWorkerError: m.handleWorkerError }));

const deliver = (queue: string, entityId: number) =>
  m.consumers.get(queue)!({
    content: Buffer.from(JSON.stringify({ entityId })),
  });

beforeAll(async () => {
  vi.useFakeTimers();
  vi.spyOn(process, 'on').mockReturnThis();
  await import('./worker-info-dogma-attributes.js');
  await import('./worker-info-dogma-effects.js');
  await import('./worker-type-dogma.js');
  await vi.waitFor(() => expect(m.consumers.size).toBe(3));
});

beforeEach(() => {
  vi.clearAllMocks();
  m.prisma.$transaction.mockImplementation(async (fn) => fn(m.prisma));
});

describe('dogma info workers', () => {
  it('updates an attribute that is already stored', async () => {
    m.prisma.dogmaAttribute.findUnique.mockResolvedValue({ id: 37 });
    m.getAttributeInfo.mockResolvedValue({ name: 'maxVelocity' });

    await deliver('esi_dogma_attribute_info_queue', 37);

    const { create, update } = m.prisma.dogmaAttribute.upsert.mock.calls[0][0];
    expect(create).toMatchObject({ id: 37, name: 'maxVelocity' });
    expect(update).toMatchObject({ name: 'maxVelocity', published: false });
    expect(m.channel.ack).toHaveBeenCalledTimes(1);
  });

  it('updates an effect that is already stored', async () => {
    m.prisma.dogmaEffect.findUnique.mockResolvedValue({ id: 11 });
    m.getEffectInfo.mockResolvedValue({ name: 'loPower', effect_category: 0 });

    await deliver('esi_dogma_effect_info_queue', 11);

    const { create, update } = m.prisma.dogmaEffect.upsert.mock.calls[0][0];
    expect(create).toMatchObject({ id: 11, effect_category: 0 });
    expect(update).toMatchObject({ name: 'loPower', effect_category: 0 });
    expect(m.channel.ack).toHaveBeenCalledTimes(1);
  });
});

describe('type dogma worker', () => {
  beforeEach(() => {
    m.prisma.type.findUnique.mockResolvedValue({ id: 587, name: 'Rifter' });
    m.prisma.typeDogmaAttribute.findFirst.mockResolvedValue({ type_id: 587 });
  });

  it('refreshes a type that already has dogma', async () => {
    m.getTypeInfo.mockResolvedValue({
      type_id: 587,
      dogma_attributes: [{ attribute_id: 37, value: 400 }],
    });
    m.prisma.dogmaAttribute.findMany.mockResolvedValue([{ id: 37 }]);

    await deliver('esi_type_dogma_queue', 587);

    expect(m.prisma.typeDogmaAttribute.createMany).toHaveBeenCalledWith({
      data: [{ type_id: 587, attribute_id: 37, value: 400 }],
      skipDuplicates: true,
    });
    expect(m.channel.ack).toHaveBeenCalledTimes(1);
  });

  it('deletes the rows of a type ESI lists no dogma for', async () => {
    m.getTypeInfo.mockResolvedValue({ type_id: 587 });

    await deliver('esi_type_dogma_queue', 587);

    const where = { where: { type_id: 587 } };
    expect(m.prisma.typeDogmaAttribute.deleteMany).toHaveBeenCalledWith(where);
    expect(m.prisma.typeDogmaEffect.deleteMany).toHaveBeenCalledWith(where);
    expect(m.channel.ack).toHaveBeenCalledTimes(1);
  });

  it('keeps the rows when the answer is not a type', async () => {
    m.getTypeInfo.mockResolvedValue({});

    await deliver('esi_type_dogma_queue', 587);

    expect(m.prisma.typeDogmaAttribute.deleteMany).not.toHaveBeenCalled();
    expect(m.handleWorkerError).toHaveBeenCalledTimes(1);
  });

  it('keeps the rows when ESI fails', async () => {
    m.getTypeInfo.mockRejectedValue(new Error('ESI 500'));

    await deliver('esi_type_dogma_queue', 587);

    expect(m.prisma.typeDogmaAttribute.deleteMany).not.toHaveBeenCalled();
    expect(m.handleWorkerError).toHaveBeenCalledTimes(1);
  });
});
