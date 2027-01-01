import { describe, expect, it } from 'vitest';
import {
  parkedMessages,
  splitWorkerCards,
  summarize,
  toWorkerCards,
} from './workerCards';

const queue = (name: string, messageCount = 0, consumerCount = 0) => ({
  name,
  messageCount,
  consumerCount,
  health: messageCount > 0 && consumerCount === 0 ? 'STALLED' : 'OK',
  workerName: 'worker:x',
});
const redisq = (running = true) => ({
  name: 'worker:redisq',
  running,
  lastProgressAt: '2027-01-01T12:00:00.000Z',
});
const cards = (
  queues: ReturnType<typeof queue>[],
  workers: ReturnType<typeof redisq>[] = [],
) => toWorkerCards({ queues, standaloneWorkers: workers });

describe('toWorkerCards', () => {
  it.each([
    [5, 0, 'stalled'],
    [5, 1, 'working'],
    [0, 1, 'ready'],
    [0, 0, 'off'],
  ])('%i waiting with %i consumers is %s', (messages, consumers, state) => {
    const [card] = cards([queue('esi_type_info_queue', messages, consumers)]);
    expect(card.state).toBe(state);
  });

  it('reads redisq from its running flag', () => {
    expect(cards([], [redisq(true)])[0]).toMatchObject({
      title: 'RedisQ Stream',
      workerName: 'worker:redisq',
      queueName: null,
      state: 'running',
      lastProgressAt: '2027-01-01T12:00:00.000Z',
    });
    expect(cards([], [redisq(false)])[0].state).toBe('stopped');
  });

  it('titles a queue so it cannot be taken for another', () => {
    const titles = cards([
      queue('zkillboard_character_queue'),
      queue('esi_character_info_queue'),
      queue('everef_market_history_queue'),
    ]).map((card) => card.title);
    expect(titles).toEqual([
      'zKillboard Character',
      'Character Info',
      'EVE Ref Market History',
    ]);
  });

  it('makes no card for the retry queues', () => {
    expect(
      cards([queue('killreport.wait', 4), queue('killreport.parking', 2)]),
    ).toEqual([]);
  });
});

describe('splitWorkerCards', () => {
  it('shows a stalled queue only under attention', () => {
    const { attention, groups } = splitWorkerCards(
      cards([
        queue('esi_type_info_queue', 5),
        queue('esi_character_info_queue', 0, 1),
      ]),
    );
    expect(attention.map((c) => c.queueName)).toEqual(['esi_type_info_queue']);
    expect(groups.flatMap((g) => g.queues.map((c) => c.queueName))).toEqual([
      'esi_character_info_queue',
    ]);
  });

  it('puts a stopped redisq under attention', () => {
    const { attention, groups } = splitWorkerCards(cards([], [redisq(false)]));
    expect(attention).toHaveLength(1);
    expect(groups).toEqual([]);
  });

  it('leads the zKillboard group with a running redisq', () => {
    const { groups } = splitWorkerCards(
      cards([queue('zkillboard_character_queue')], [redisq()]),
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].title).toBe('zKillboard Workers');
    expect(groups[0].queues.map((c) => c.title)).toEqual([
      'RedisQ Stream',
      'zKillboard Character',
    ]);
  });
});

describe('summarize', () => {
  const stalled = (...names: string[]) =>
    cards(names.map((name) => queue(name, 1)));

  it('says so when nothing is wrong', () => {
    expect(summarize(cards([queue('a_queue')], [redisq()]), 0)).toEqual({
      healthy: true,
      text: 'All systems healthy',
    });
  });

  it('names the stalled queues', () => {
    expect(summarize(stalled('discord_webhook_queue'), 0)).toEqual({
      healthy: false,
      text: '1 queue stalled: Discord Webhook',
    });
    expect(
      summarize(stalled('esi_moons_queue', 'esi_stars_queue'), 0).text,
    ).toBe('2 queues stalled: Moons, Stars');
  });

  it('names three stalled queues and counts the rest', () => {
    expect(
      summarize(stalled('a_queue', 'b_queue', 'c_queue', 'd_queue'), 0).text,
    ).toBe('4 queues stalled: A, B, C and 1 more');
  });

  it('reports every problem at once', () => {
    const all = cards([queue('esi_moons_queue', 1)], [redisq(false)]);
    expect(summarize(all, 2).text).toBe(
      '1 queue stalled: Moons · RedisQ Stream stopped · 2 parked messages',
    );
    expect(summarize([], 1)).toEqual({
      healthy: false,
      text: '1 parked message',
    });
  });
});

describe('summarize with Redis down', () => {
  it('reports it, after the worker problems', () => {
    expect(summarize([], 0, true)).toEqual({
      healthy: false,
      text: 'Redis disconnected',
    });
    expect(summarize(cards([queue('esi_moons_queue', 1)]), 2, true).text).toBe(
      '1 queue stalled: Moons · 2 parked messages · Redis disconnected',
    );
  });
});

describe('parkedMessages', () => {
  it('reads the parking queue', () => {
    expect(parkedMessages([queue('killreport.parking', 7)])).toBe(7);
    expect(parkedMessages([])).toBe(0);
  });
});
