/**
 * What a killmail names, and which of it the database lacks. Shared by the
 * workers that save a killmail they did not fetch from ESI themselves: the
 * R2Z2 stream (`workers/worker-redisq-stream.ts`) and the zKillboard history
 * import (`services/zkillboard/page.ts`). The Rust counterpart is
 * `backend-rs/crates/killmail-writer/src/missing.rs`.
 */

import prismaWorker from '@services/prisma-worker';
import type { KillmailDetail } from './killmail.service';

/** What the database lacks, each list sorted and without duplicates. */
export interface MissingEntities {
  alliances: number[];
  corporations: number[];
  characters: number[];
  types: number[];
}

/**
 * True when an embedded killmail (an R2Z2 payload's `esi`, a zKillboard page
 * element) is complete enough for `saveKillmail`: the fields it writes are
 * there and at least one attacker is.
 */
export function isUsableKillmailDetail(
  value: unknown,
): value is KillmailDetail {
  if (!value || typeof value !== 'object') return false;
  const k = value as Partial<KillmailDetail>;
  return (
    typeof k.killmail_id === 'number' &&
    typeof k.killmail_time === 'string' &&
    typeof k.solar_system_id === 'number' &&
    !!k.victim &&
    typeof k.victim.ship_type_id === 'number' &&
    typeof k.victim.corporation_id === 'number' &&
    typeof k.victim.damage_taken === 'number' &&
    Array.isArray(k.attackers) &&
    k.attackers.length > 0 &&
    k.attackers.every(
      (a) =>
        typeof a?.damage_done === 'number' &&
        typeof a?.final_blow === 'boolean',
    )
  );
}

function ids(values: (number | null | undefined)[]): number[] {
  return [...new Set(values.filter((id): id is number => !!id && id > 0))].sort(
    (a, b) => a - b,
  );
}

/**
 * The victim's character, corporation, alliance and ship; each attacker's
 * character, corporation, alliance, ship and weapon; the item types — those
 * with no row.
 */
export async function findMissingEntities(
  killmail: KillmailDetail,
): Promise<MissingEntities> {
  const v = killmail.victim;
  const a = killmail.attackers;
  const characters = ids([v.character_id, ...a.map((x) => x.character_id)]);
  const corporations = ids([
    v.corporation_id,
    ...a.map((x) => x.corporation_id),
  ]);
  const alliances = ids([v.alliance_id, ...a.map((x) => x.alliance_id)]);
  const types = ids([
    v.ship_type_id,
    ...a.flatMap((x) => [x.ship_type_id, x.weapon_type_id]),
    ...(v.items ?? []).flatMap((i) => [
      i.item_type_id,
      ...(i.items ?? []).map((c) => c.item_type_id),
    ]),
  ]);

  const where = (list: number[]) => ({
    where: { id: { in: list } },
    select: { id: true },
  });
  const [chars, corps, alls, typs] = await Promise.all([
    characters.length ? prismaWorker.character.findMany(where(characters)) : [],
    corporations.length
      ? prismaWorker.corporation.findMany(where(corporations))
      : [],
    alliances.length ? prismaWorker.alliance.findMany(where(alliances)) : [],
    types.length ? prismaWorker.type.findMany(where(types)) : [],
  ]);

  const absent = (list: number[], found: { id: number }[]) => {
    const have = new Set(found.map((f) => f.id));
    return list.filter((id) => !have.has(id));
  };
  return {
    alliances: absent(alliances, alls),
    corporations: absent(corporations, corps),
    characters: absent(characters, chars),
    types: absent(types, typs),
  };
}
