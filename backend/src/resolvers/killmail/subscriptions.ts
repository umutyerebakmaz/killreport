import { SubscriptionResolvers } from '@generated-types';
import {
  hasLiveScope,
  isInLiveScope,
} from '@services/killmail/live-killmail.service';
import prisma from '@services/prisma';
import { pubsub } from '@services/pubsub';
import { filter, pipe } from 'graphql-yoga';

/**
 * Killmail Subscription Resolvers
 * Handles real-time killmail updates via GraphQL subscriptions
 */
export const killmailSubscriptions: SubscriptionResolvers = {
  newKillmail: {
    subscribe: (_, { scope }) => {
      console.log('🔔 client subscribed to NEW_KILLMAIL');
      const killmails = pubsub.subscribe('NEW_KILLMAIL');
      if (!hasLiveScope(scope)) return killmails;
      return pipe(
        killmails,
        filter(({ killmailId }) => isInLiveScope(killmailId, scope)),
      );
    },
    resolve: async (payload: { killmailId: number }) => {
      console.log(
        '📨 resolving NEW_KILLMAIL for killmail_id:',
        payload.killmailId,
      );

      // Fetch only killmail data - field resolvers will handle relations
      const killmail = await prisma.killmail.findUnique({
        where: { killmail_id: payload.killmailId },
        select: {
          killmail_id: true,
          killmail_hash: true,
          killmail_time: true,
          solar_system_id: true,
          created_at: true,
          total_value: true,
          destroyed_value: true,
          dropped_value: true,
          attacker_count: true,
          is_war_related: true,
        },
      });

      if (!killmail) {
        console.error('❌ killmail not found:', payload.killmailId);
        return null;
      }

      // Field resolvers will populate victim, attackers, items via DataLoaders
      return {
        id: killmail.killmail_id.toString(),
        killmailHash: killmail.killmail_hash,
        killmailTime: killmail.killmail_time.toISOString(),
        solarSystemId: killmail.solar_system_id,
        createdAt: killmail.created_at.toISOString(),
        totalValue: killmail.total_value,
        destroyedValue: killmail.destroyed_value,
        droppedValue: killmail.dropped_value,
        attackerCount: killmail.attacker_count ?? 0,
        isWarRelated: killmail.is_war_related,
      } as any;
    },
  },
};
