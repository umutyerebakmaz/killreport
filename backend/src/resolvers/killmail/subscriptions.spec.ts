import { createPubSub } from 'graphql-yoga';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { prisma, isInLiveScope } = vi.hoisted(() => ({
  prisma: { killmail: { findUnique: vi.fn() } },
  isInLiveScope: vi.fn(),
}));

vi.mock('@services/prisma', () => ({ default: prisma }));
vi.mock('@services/pubsub', () => ({
  pubsub: createPubSub<{ NEW_KILLMAIL: [{ killmailId: number }] }>(),
}));
vi.mock('@services/killmail/live-killmail.service', () => ({
  hasLiveScope: (scope?: object | null) => Object.keys(scope ?? {}).length > 0,
  isInLiveScope,
}));

import type { LiveKillmailScope } from '@generated-types';
import { pubsub } from '@services/pubsub';

import { killmailSubscriptions } from './subscriptions';

function subscribe(scope?: LiveKillmailScope) {
  const { subscribe: start } = killmailSubscriptions.newKillmail as unknown as {
    subscribe: (
      parent: object,
      args: { scope?: LiveKillmailScope },
    ) => AsyncIterable<{ killmailId: number }>;
  };
  return start({}, { scope })[Symbol.asyncIterator]();
}

describe('newKillmail', () => {
  beforeEach(() => {
    isInLiveScope.mockReset();
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  it('sends every killmail without a scope, and checks none', async () => {
    const feed = subscribe();
    const next = feed.next();
    pubsub.publish('NEW_KILLMAIL', { killmailId: 1 });

    expect((await next).value).toEqual({ killmailId: 1 });
    expect(isInLiveScope).not.toHaveBeenCalled();
    await feed.return?.();
  });

  it('sends only the killmails inside the scope', async () => {
    isInLiveScope.mockImplementation(async (id: number) => id === 2);
    const feed = subscribe({ allianceId: 13 });
    const next = feed.next();
    pubsub.publish('NEW_KILLMAIL', { killmailId: 1 });
    pubsub.publish('NEW_KILLMAIL', { killmailId: 2 });

    expect((await next).value).toEqual({ killmailId: 2 });
    expect(isInLiveScope).toHaveBeenCalledWith(1, { allianceId: 13 });
    await feed.return?.();
  });
});
