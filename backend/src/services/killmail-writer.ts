import { DISCORD_WEBHOOK_QUEUE } from '@services/discord-webhook/discord-webhook-message';
import { calculateKillmailValues } from '@helpers/calculate-killmail-values';
import type { Prisma } from '@generated/prisma/client';
import { updateDailyAggregatesRealtime } from '@services/kill-stats-realtime';
import { toAggregateInput, toFilterInput } from '@services/killmail-derived';
import { insertKillmailFilter } from '@services/killmail-filters-realtime';
import type { KillmailDetail } from '@services/killmail/killmail.service';
import logger from '@services/logger';
import prismaWorker from '@services/prisma-worker';
import { pubsub } from '@services/pubsub';
import { publishToQueue } from '@services/rabbitmq';

export interface SaveKillmailOptions {
  /**
   * Whether to publish NEW_KILLMAIL.
   *
   * Defaults to true. Bulk backfills pass false: sending subscribers 20,000
   * historical killmails as "new" makes the frontend's live list unusable
   * (`frontend/src/app/killmails/page.tsx:158` prepends each incoming event
   * to the list).
   */
  publish?: boolean;
}

/**
 * The one place a killmail is written to the database.
 *
 * `true` = newly written, `false` = already there. "Already there" is a
 * result, not an error: two sources can find the same killmail.
 *
 * Everything is written in one transaction, and its first statement claims
 * the killmail row (`createMany` with `skipDuplicates` is
 * `ON CONFLICT DO NOTHING`). A writer that finds the row taken writes
 * nothing else; a failure anywhere, the filter row included, rolls the
 * killmail back so that it is fetched again rather than left without the
 * derived rows no later writer would add. The Rust writer
 * (`backend-rs/crates/killmail-writer`) does the same.
 */
export async function saveKillmail(
  detail: KillmailDetail,
  hash: string,
  options: SaveKillmailOptions = {},
): Promise<boolean> {
  // A killmail has at least one attacker. An empty list writes it with
  // attacker_count: 0 and leaves the aggregates counting nobody — "saved but
  // shown nowhere", the same silent breakage we chased in #245. The source
  // has to fetch it again.
  if (!detail.attackers?.length) {
    throw new Error(
      `killmail ${detail.killmail_id} has no attackers; refusing to write it`,
    );
  }

  const { victim, attackers, killmail_time, solar_system_id } = detail;

  const { typed, skipped } = typedItems(victim.items ?? []);

  try {
    const values = await calculateKillmailValues({
      killmailTime: killmail_time,
      victim: { ship_type_id: victim.ship_type_id },
      items: typed
        .flatMap(({ item, contents }) => [item, ...contents])
        .map((item) => ({
          item_type_id: item.item_type_id,
          quantity_destroyed: item.quantity_destroyed,
          quantity_dropped: item.quantity_dropped,
          singleton: item.singleton,
        })),
    });

    const written = await prismaWorker.$transaction(async (tx) => {
      const claimed = await tx.killmail.createMany({
        data: [
          {
            killmail_id: detail.killmail_id,
            killmail_hash: hash,
            killmail_time: new Date(killmail_time),
            solar_system_id,
            total_value: values.totalValue,
            destroyed_value: values.destroyedValue,
            dropped_value: values.droppedValue,
            values_settled: values.settled,
            attacker_count: attackers.length,
          },
        ],
        skipDuplicates: true,
      });
      if (claimed.count === 0) return false;

      await tx.victim.create({
        data: {
          killmail_id: detail.killmail_id,
          character_id: victim.character_id || null,
          corporation_id: victim.corporation_id,
          alliance_id: victim.alliance_id || null,
          ship_type_id: victim.ship_type_id,
          damage_taken: victim.damage_taken,
          position_x: victim.position?.x ?? null,
          position_y: victim.position?.y ?? null,
          position_z: victim.position?.z ?? null,
          faction_id: victim.faction_id ?? null,
        },
      });

      await tx.attacker.createMany({
        skipDuplicates: true,
        data: attackers.map((attacker) => ({
          killmail_id: detail.killmail_id,
          character_id: attacker.character_id || null,
          corporation_id: attacker.corporation_id || null,
          alliance_id: attacker.alliance_id || null,
          ship_type_id: attacker.ship_type_id || null,
          weapon_type_id: attacker.weapon_type_id || null,
          damage_done: attacker.damage_done,
          final_blow: attacker.final_blow,
          security_status: attacker.security_status ?? null,
          faction_id: attacker.faction_id ?? null,
        })),
      });

      await updateDailyAggregatesRealtime(tx, toAggregateInput(detail));

      if (skipped > 0) {
        logger.warn(
          `   ⚠️  skipping ${skipped} invalid items (null item_type_id) for killmail ${detail.killmail_id}`,
        );
      }
      await writeItems(tx, detail.killmail_id, typed);

      await insertKillmailFilter(toFilterInput(detail), tx);
      return true;
    });
    if (!written) return false;

    if (options.publish ?? true) {
      await pubsub.publish('NEW_KILLMAIL', { killmailId: detail.killmail_id });
      await publishToQueue(
        DISCORD_WEBHOOK_QUEUE,
        JSON.stringify({ killmailId: detail.killmail_id }),
      );
    }

    return true;
  } catch (error: unknown) {
    logger.error(`❌ failed to write killmail ${detail.killmail_id}`, error);
    throw error;
  }
}

type EsiItem = NonNullable<KillmailDetail['victim']['items']>[number];
type EsiContent = NonNullable<EsiItem['items']>[number];
type ItemWriteClient = Pick<Prisma.TransactionClient, 'killmailItem'>;

/**
 * The items that can be written, and how many cannot: an item without a
 * type (ESI sends some in real data, and writing one blows up the
 * transaction), and the contents of such an item, which have nothing to
 * hang from. ESI nests one level. Same rule as `typed` in the Rust writer.
 */
function typedItems(items: EsiItem[]): {
  typed: { item: EsiItem; contents: EsiContent[] }[];
  skipped: number;
} {
  let skipped = 0;
  const typed: { item: EsiItem; contents: EsiContent[] }[] = [];
  for (const item of items) {
    const contents = item.items ?? [];
    if (item.item_type_id == null) {
      skipped += 1 + contents.length;
      continue;
    }
    const typedContents = contents.filter((c) => c.item_type_id != null);
    skipped += contents.length - typedContents.length;
    typed.push({ item, contents: typedContents });
  }
  return { typed, skipped };
}

const itemRow = (killmailId: number, item: EsiItem | EsiContent) => ({
  killmail_id: killmailId,
  item_type_id: item.item_type_id,
  flag: item.flag,
  quantity_dropped: item.quantity_dropped || null,
  quantity_destroyed: item.quantity_destroyed || null,
  singleton: item.singleton,
});

/**
 * Items without contents go in one `createMany`; an item with contents is
 * created alone to learn its id, and its contents point at it through
 * `parent_item_id`. Containers are rare.
 */
async function writeItems(
  tx: ItemWriteClient,
  killmailId: number,
  typed: { item: EsiItem; contents: EsiContent[] }[],
): Promise<void> {
  const plain = typed.filter(({ contents }) => contents.length === 0);
  if (plain.length > 0) {
    await tx.killmailItem.createMany({
      skipDuplicates: true,
      data: plain.map(({ item }) => itemRow(killmailId, item)),
    });
  }
  for (const { item, contents } of typed) {
    if (contents.length === 0) continue;
    const parent = await tx.killmailItem.create({
      data: itemRow(killmailId, item),
      select: { id: true },
    });
    await tx.killmailItem.createMany({
      skipDuplicates: true,
      data: contents.map((content) => ({
        ...itemRow(killmailId, content),
        parent_item_id: parent.id,
      })),
    });
  }
}
