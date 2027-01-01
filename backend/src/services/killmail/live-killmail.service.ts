import type { LiveKillmailScope } from '@generated-types';
import prisma from '@services/prisma';

/**
 * Which live killmails belong to a page. The rules are `filtersMaterialized`'s
 * for the same fields, so the feed adds what the page's own list would show.
 */

interface ScopeRow {
  victim_character_id: number | null;
  victim_corporation_id: number | null;
  victim_alliance_id: number | null;
  victim_faction_id: number | null;
  attacker_character_ids: number[] | null;
  attacker_corporation_ids: number[] | null;
  attacker_alliance_ids: number[] | null;
  attacker_faction_ids: number[] | null;
  region_id: number | null;
  constellation_id: number | null;
  solar_system_id: number | null;
}

/**
 * One killmail is checked for every open page within moments, so its row is
 * read once and shared. Only for that moment: a few rows, a minute at most.
 */
const MAX_ROWS = 100;
const ROW_TTL_MS = 60_000;
const rows = new Map<
  number,
  { readAt: number; row: Promise<ScopeRow | null> }
>();

async function readRow(killmailId: number): Promise<ScopeRow | null> {
  const [row] = await prisma.$queryRaw<ScopeRow[]>`
    SELECT
      victim_character_id, victim_corporation_id,
      victim_alliance_id, victim_faction_id,
      attacker_character_ids, attacker_corporation_ids,
      attacker_alliance_ids, attacker_faction_ids,
      region_id, constellation_id, solar_system_id
    FROM killmail_filters
    WHERE killmail_id = ${killmailId}
  `;
  return row ?? null;
}

/** The killmail's row, or null when there is none or it cannot be read. */
function rowOf(killmailId: number): Promise<ScopeRow | null> {
  const known = rows.get(killmailId);
  if (known && Date.now() - known.readAt < ROW_TTL_MS) return known.row;

  const row = readRow(killmailId)
    .catch((error) => {
      console.error(`❌ live killmail ${killmailId}: row not read:`, error);
      return null;
    })
    .then((found) => {
      // Nothing to remember: the next subscriber asks again
      if (!found) rows.delete(killmailId);
      return found;
    });

  rows.delete(killmailId);
  rows.set(killmailId, { readAt: Date.now(), row });
  if (rows.size > MAX_ROWS) rows.delete(rows.keys().next().value!);
  return row;
}

/** Whether the scope names anything to match. */
export function hasLiveScope(
  scope: LiveKillmailScope | null | undefined,
): scope is LiveKillmailScope {
  return Object.values(scope ?? {}).some((id) => id != null);
}

/** Whether the killmail matches every field the scope names. */
export async function isInLiveScope(
  killmailId: number,
  scope: LiveKillmailScope,
): Promise<boolean> {
  const row = await rowOf(killmailId);
  if (!row) return false;

  const involves = (
    id: number | null | undefined,
    victim: number | null,
    attackers: number[] | null,
  ) => id == null || victim === id || (attackers?.includes(id) ?? false);
  const happenedIn = (id: number | null | undefined, place: number | null) =>
    id == null || place === id;

  return (
    involves(
      scope.characterId,
      row.victim_character_id,
      row.attacker_character_ids,
    ) &&
    involves(
      scope.corporationId,
      row.victim_corporation_id,
      row.attacker_corporation_ids,
    ) &&
    involves(
      scope.allianceId,
      row.victim_alliance_id,
      row.attacker_alliance_ids,
    ) &&
    involves(
      scope.factionId,
      row.victim_faction_id,
      row.attacker_faction_ids,
    ) &&
    happenedIn(scope.regionId, row.region_id) &&
    happenedIn(scope.constellationId, row.constellation_id) &&
    happenedIn(scope.systemId, row.solar_system_id)
  );
}
