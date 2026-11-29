/**
 * Save one zKillboard page: complete killmails go through the shared killmail
 * writer, the rest wait in `killmail_refs`, and the entities the saved
 * killmails name that the database lacks are queued to their info queues.
 * Nothing is announced: an imported history is not news. The Rust
 * counterpart is `backend-rs/workers/worker-zkillboard/src/{element,page}.rs`.
 */

import type { KillmailDetail } from '@services/killmail/killmail.service';
import {
  findMissingEntities,
  isUsableKillmailDetail,
} from '@services/killmail/killmail-entities';
import { type KillmailRef, recordRefs } from '@services/killmail-refs';
import { saveKillmail } from '@services/killmail-writer';
import logger from '@services/logger';
import prismaWorker from '@services/prisma-worker';
import { getRabbitMQChannel } from '@services/rabbitmq';

/** `killmail_refs.source` of what this import could not save itself. */
export const REF_SOURCE = 'zkillboard';
/** `source` of the entity messages. */
const MESSAGE_SOURCE = 'worker-zkillboard';
const INT_MAX = 2_147_483_647;

/**
 * What one element of a `/page/N/` array is good for. The element is the ESI
 * killmail at top level plus a `zkb` object holding the hash.
 */
export type Element =
  /** Complete: save it as it is. */
  | { kind: 'killmail'; id: number; hash: string; detail: KillmailDetail }
  /** Has an ID and hash but not a usable body; the detail comes from ESI. */
  | { kind: 'ref'; id: number; hash: string }
  /** No ID or no hash; nothing can be done with it. */
  | { kind: 'invalid'; reason: string };

/** What one page came to. */
export interface PageTally {
  saved: number;
  /** Already in `killmails`, or seen twice on the page. */
  stored: number;
  /** Written to `killmail_refs` for the detail worker. */
  deferred: number;
  invalid: number;
  /** Entity messages published. */
  queuedEntities: number;
}

export function emptyTally(): PageTally {
  return { saved: 0, stored: 0, deferred: 0, invalid: 0, queuedEntities: 0 };
}

export function parseElement(value: unknown): Element {
  const v = (value && typeof value === 'object' ? value : {}) as Record<
    string,
    any
  >;
  const id = v.killmail_id;
  if (!Number.isInteger(id) || id > INT_MAX || id < -INT_MAX - 1) {
    return { kind: 'invalid', reason: 'element has no killmail_id' };
  }
  const hash = v.zkb?.hash;
  if (typeof hash !== 'string' || hash === '') {
    return { kind: 'invalid', reason: `killmail ${id} has no hash` };
  }
  return isUsableKillmailDetail(v)
    ? { kind: 'killmail', id, hash, detail: v }
    : { kind: 'ref', id, hash };
}

/**
 * A `saveKillmail` error only sends that killmail to `killmail_refs`. Any
 * other error once a killmail is written (`findMissingEntities`,
 * `recordRefs`, an entity publish) throws and drops what the page collected
 * so far: the refs not yet recorded and the entity messages for the
 * killmails already written, which stay written. It heals: the retry, or the
 * next login, walks the month again, the stored killmails are skipped and
 * the rest are saved or recorded, and the entities the dropped messages
 * named are found by `scan:entities`.
 */
export async function saveZkillPage(
  elements: unknown[],
  now: Date,
): Promise<PageTally> {
  const parsed = elements.map(parseElement);
  const tally = emptyTally();

  const ids = parsed.flatMap((e) => (e.kind === 'invalid' ? [] : [e.id]));
  const existing = new Set(
    ids.length === 0
      ? []
      : (
          await prismaWorker.$queryRaw<{ killmail_id: number }[]>`
            SELECT killmail_id FROM killmails WHERE killmail_id = ANY(${ids}::int[])
          `
        ).map((r) => r.killmail_id),
  );

  const refs: KillmailRef[] = [];
  const queues = {
    esi_alliance_info_queue: new Set<number>(),
    esi_corporation_info_queue: new Set<number>(),
    esi_character_info_queue: new Set<number>(),
    esi_type_info_queue: new Set<number>(),
  };
  for (const element of parsed) {
    if (element.kind === 'invalid') {
      logger.warn(`   ⚠️  zKillboard element skipped: ${element.reason}`);
      tally.invalid++;
      continue;
    }
    if (existing.has(element.id)) {
      tally.stored++;
      continue;
    }
    if (element.kind === 'ref') {
      refs.push({ killmail_id: element.id, killmail_hash: element.hash });
      continue;
    }
    let written: boolean;
    try {
      written = await saveKillmail(element.detail, element.hash, {
        publish: false,
      });
    } catch (error) {
      logger.warn(
        `   ⚠️  killmail ${element.id} not saved, left to the detail worker: ${(error as Error)?.message ?? error}`,
      );
      refs.push({ killmail_id: element.id, killmail_hash: element.hash });
      continue;
    }
    if (!written) {
      tally.stored++;
      continue;
    }
    tally.saved++;
    const gaps = await findMissingEntities(element.detail);
    gaps.alliances.forEach((id) => queues.esi_alliance_info_queue.add(id));
    gaps.corporations.forEach((id) =>
      queues.esi_corporation_info_queue.add(id),
    );
    gaps.characters.forEach((id) => queues.esi_character_info_queue.add(id));
    gaps.types.forEach((id) => queues.esi_type_info_queue.add(id));
  }

  tally.deferred = refs.length;
  await recordRefs(refs, REF_SOURCE, now);

  const queuedAt = now.toISOString();
  for (const [queue, set] of Object.entries(queues)) {
    if (set.size === 0) continue;
    const channel = await getRabbitMQChannel();
    for (const entityId of [...set].sort((a, b) => a - b)) {
      channel.sendToQueue(
        queue,
        Buffer.from(
          JSON.stringify({ entityId, queuedAt, source: MESSAGE_SOURCE }),
        ),
        { persistent: true },
      );
      tally.queuedEntities++;
    }
  }
  return tally;
}
