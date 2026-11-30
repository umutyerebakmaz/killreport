import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * `killmails` and its denormalized copy in `killmail_filters` are written
 * in one transaction, so a crash between them cannot leave the copy stale.
 * `backfill` is the per-message decision the consume loop acts on.
 */

const { prisma, tx, calculate } = vi.hoisted(() => {
  const tx = { killmail: { update: vi.fn() }, $executeRaw: vi.fn() };
  return {
    tx,
    calculate: vi.fn(),
    prisma: {
      killmail: { update: vi.fn(), findUnique: vi.fn() },
      $transaction: vi.fn(),
      $disconnect: vi.fn(),
    },
  };
});

vi.mock('@services/prisma-worker', () => ({ default: prisma }));
vi.mock('@services/logger', () => ({
  default: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock('@services/rabbitmq', () => ({}));
vi.mock('@helpers/calculate-killmail-values', () => ({
  calculateKillmailValues: calculate,
}));
// The real one pulls in rate-limiter and with it config.ts, which exits
// the process when the environment has no .env (CI).
vi.mock('./worker-error', () => ({ handleWorkerError: vi.fn() }));

import { backfill, saveValues } from './worker-backfill-values';

const VALUES = {
  totalValue: 501500,
  destroyedValue: 501000,
  droppedValue: 500,
  settled: true,
};

const ZERO = { totalValue: 0, destroyedValue: 0, droppedValue: 0 };

const KILLMAIL = {
  killmail_time: new Date('2026-01-01T00:00:00Z'),
  victim: { ship_type_id: 99999 },
  items: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  prisma.$transaction.mockImplementation(async (fn) => fn(tx));
});

describe('saveValues', () => {
  it('writes both tables inside one transaction', async () => {
    await saveValues(133900250, VALUES);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.killmail.update).toHaveBeenCalledWith({
      where: { killmail_id: 133900250 },
      data: {
        total_value: 501500,
        destroyed_value: 501000,
        dropped_value: 500,
        values_settled: true,
      },
    });
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    const [sql, ...params] = tx.$executeRaw.mock.calls[0];
    expect(sql.join('?')).toContain('UPDATE killmail_filters');
    expect(params).toEqual([501500, 133900250]);
  });

  it('writes values_settled false for unsettled values', async () => {
    await saveValues(1, { ...VALUES, settled: false });

    expect(tx.killmail.update.mock.calls[0][0].data.values_settled).toBe(false);
  });

  it('fails when the filters update fails', async () => {
    tx.$executeRaw.mockRejectedValueOnce(new Error('boom'));

    await expect(saveValues(133900250, VALUES)).rejects.toThrow('boom');
  });
});

describe('backfill', () => {
  it('saves a settled zero to both tables, like any other result', async () => {
    prisma.killmail.findUnique.mockResolvedValue(KILLMAIL);
    calculate.mockResolvedValue({ ...ZERO, settled: true });

    expect(await backfill(133900250)).toEqual({
      kind: 'saved',
      values: { ...ZERO, settled: true },
    });
    expect(tx.killmail.update).toHaveBeenCalledWith({
      where: { killmail_id: 133900250 },
      data: {
        total_value: 0,
        destroyed_value: 0,
        dropped_value: 0,
        values_settled: true,
      },
    });
    const [, ...params] = tx.$executeRaw.mock.calls[0];
    expect(params).toEqual([0, 133900250]);
  });

  it('leaves the row untouched for an unsettled zero', async () => {
    prisma.killmail.findUnique.mockResolvedValue(KILLMAIL);
    calculate.mockResolvedValue({ ...ZERO, settled: false });

    expect(await backfill(133900250)).toEqual({ kind: 'zero' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.killmail.update).not.toHaveBeenCalled();
    expect(tx.killmail.update).not.toHaveBeenCalled();
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });

  it('saves non-zero values', async () => {
    prisma.killmail.findUnique.mockResolvedValue(KILLMAIL);
    calculate.mockResolvedValue({ ...VALUES, settled: false });

    expect(await backfill(1)).toEqual({
      kind: 'saved',
      values: { ...VALUES, settled: false },
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('skips a missing killmail', async () => {
    prisma.killmail.findUnique.mockResolvedValue(null);

    expect(await backfill(1)).toEqual({ kind: 'no-killmail' });
    expect(calculate).not.toHaveBeenCalled();
  });

  it('skips a killmail without a victim', async () => {
    prisma.killmail.findUnique.mockResolvedValue({ ...KILLMAIL, victim: null });

    expect(await backfill(1)).toEqual({ kind: 'no-victim' });
    expect(calculate).not.toHaveBeenCalled();
  });
});
