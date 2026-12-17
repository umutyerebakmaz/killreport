import { Prisma } from '@generated/prisma/client';
import { utcTimestamp } from '@helpers/utc-timestamp';
import prisma from '@services/prisma';
import redis from '@services/redis';
import { rangesHash, type BattleRange } from './ranges';
import type { HostilityEdge } from './team-split';
import type {
  BattleLoss,
  BattlePilot,
  BattlePilotShip,
  BattleRaw,
  BattleShip,
  BattleUnit,
} from './types';

const NPC_CORP_MIN = 1_000_000;
const NPC_CORP_MAX = 1_999_999;
const DAY_MS = 86_400_000;
const LIVE_TTL_SECONDS = 300;
const HISTORICAL_TTL_SECONDS = 3600;

interface KillRow {
  killmail_id: number | bigint;
  time: string;
  value: number;
  victim_character_id: number | bigint | null;
  victim_corporation_id: number | bigint;
  victim_alliance_id: number | bigint | null;
  victim_ship_type_id: number | bigint;
}

interface AttackerRow {
  killmail_id: number | bigint;
  character_id: number | bigint | null;
  corporation_id: number | bigint | null;
  alliance_id: number | bigint | null;
  ship_type_id: number | bigint | null;
  damage_done: number | bigint;
}

const num = (value: number | bigint) => Number(value);
const numOrNull = (value: number | bigint | null) =>
  value === null ? null : Number(value);

const isNpcCorp = (corporationId: number | null) =>
  corporationId !== null &&
  corporationId >= NPC_CORP_MIN &&
  corporationId <= NPC_CORP_MAX;

/**
 * The unit a victim or attacker belongs to (docs/battle-report/rules.md), or
 * null when it is a rat (no character, NPC or no corporation) and so ignored.
 */
function unitKeyOf(
  characterId: number | null,
  corporationId: number | null,
  allianceId: number | null,
): string | null {
  if (
    characterId === null &&
    (corporationId === null || isNpcCorp(corporationId))
  )
    return null;
  if (allianceId !== null) return `alliance:${allianceId}`;
  if (corporationId !== null && !isNpcCorp(corporationId))
    return `corporation:${corporationId}`;
  return `character:${characterId}`;
}

function unitIds(key: string) {
  const [kind, id] = key.split(':');
  const value = Number(id);
  return {
    allianceId: kind === 'alliance' ? value : null,
    corporationId: kind === 'corporation' ? value : null,
    characterId: kind === 'character' ? value : null,
  };
}

/**
 * The kill set: killmails inside any range, without rat victims. Range bounds
 * are bound as zone-less UTC text, because `killmail_time` is a `timestamp`
 * holding UTC and a JS Date would cross the session time zone.
 */
function killSetWhere(ranges: BattleRange[]): Prisma.Sql {
  const inRange = Prisma.join(
    ranges.map(
      (r) => Prisma.sql`(k.solar_system_id = ${r.systemId}
        AND k.killmail_time >= ${utcTimestamp(r.start)}::timestamp
        AND k.killmail_time < ${utcTimestamp(r.end)}::timestamp)`,
    ),
    ' OR ',
  );
  return Prisma.sql`(${inRange})
    AND NOT (v.character_id IS NULL
             AND v.corporation_id BETWEEN ${NPC_CORP_MIN} AND ${NPC_CORP_MAX})`;
}

function queryKills(ranges: BattleRange[]) {
  return prisma.$queryRaw<KillRow[]>`
    SELECT
      k.killmail_id,
      to_char(k.killmail_time, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS time,
      COALESCE(k.total_value, 0)::float8 AS value,
      v.character_id AS victim_character_id,
      v.corporation_id AS victim_corporation_id,
      v.alliance_id AS victim_alliance_id,
      v.ship_type_id AS victim_ship_type_id
    FROM killmails k
    JOIN victims v ON v.killmail_id = k.killmail_id
    WHERE ${killSetWhere(ranges)}
    ORDER BY k.killmail_time, k.killmail_id
  `;
}

function queryAttackers(ranges: BattleRange[]) {
  return prisma.$queryRaw<AttackerRow[]>`
    SELECT
      a.killmail_id, a.character_id, a.corporation_id, a.alliance_id,
      a.ship_type_id, a.damage_done
    FROM attackers a
    JOIN killmails k ON k.killmail_id = a.killmail_id
    JOIN victims v ON v.killmail_id = k.killmail_id
    WHERE ${killSetWhere(ranges)}
      AND NOT (a.character_id IS NULL
               AND (a.corporation_id IS NULL
                    OR a.corporation_id BETWEEN ${NPC_CORP_MIN} AND ${NPC_CORP_MAX}))
  `;
}

interface PilotAcc {
  characterId: number;
  /** Affiliation on the pilot's latest killmail. */
  latest: { time: string; killmailId: number };
  unitKey: string;
  corporationId: number;
  allianceId: number | null;
  attacks: Map<number, { damageDealt: number; kills: Set<number> }>;
  losses: { shipTypeId: number; value: number; killmailId: number }[];
}

/** Aggregates the kill set per unit, pilot and ship. Pure. */
function aggregate(
  ranges: BattleRange[],
  killRows: KillRow[],
  attackerRows: AttackerRow[],
): BattleRaw {
  const units = new Map<string, BattleUnit & { kills: Set<number> }>();
  const unit = (key: string) => {
    let entry = units.get(key);
    if (!entry) {
      entry = {
        key,
        ...unitIds(key),
        pilots: 0,
        iskLost: 0,
        shipsLost: 0,
        damageDealt: 0,
        involvedKills: 0,
        kills: new Set(),
      };
      units.set(key, entry);
    }
    return entry;
  };

  const pilots = new Map<number, PilotAcc>();
  const touchPilot = (
    characterId: number,
    unitKey: string,
    corporationId: number,
    allianceId: number | null,
    time: string,
    killmailId: number,
  ) => {
    let pilot = pilots.get(characterId);
    if (!pilot) {
      pilot = {
        characterId,
        latest: { time, killmailId },
        unitKey,
        corporationId,
        allianceId,
        attacks: new Map(),
        losses: [],
      };
      pilots.set(characterId, pilot);
    }
    const latest = pilot.latest;
    if (
      time > latest.time ||
      (time === latest.time && killmailId >= latest.killmailId)
    ) {
      pilot.latest = { time, killmailId };
      pilot.unitKey = unitKey;
      pilot.corporationId = corporationId;
      pilot.allianceId = allianceId;
    }
    return pilot;
  };

  const ships = new Map<string, BattleShip & { pilotIds: Set<number> }>();
  const ship = (unitKey: string, shipTypeId: number) => {
    const id = `${unitKey}|${shipTypeId}`;
    let entry = ships.get(id);
    if (!entry) {
      entry = {
        unitKey,
        shipTypeId,
        pilots: 0,
        lost: 0,
        iskLost: 0,
        pilotIds: new Set(),
      };
      ships.set(id, entry);
    }
    return entry;
  };

  const kills = new Map<
    number,
    { time: string; victimUnit: string; attackerUnits: Set<string> }
  >();
  const losses: BattleLoss[] = [];

  for (const row of killRows) {
    const killmailId = num(row.killmail_id);
    const characterId = numOrNull(row.victim_character_id);
    const corporationId = num(row.victim_corporation_id);
    const allianceId = numOrNull(row.victim_alliance_id);
    const shipTypeId = num(row.victim_ship_type_id);
    const value = Number(row.value ?? 0);
    const unitKey = unitKeyOf(characterId, corporationId, allianceId);
    if (unitKey === null) continue; // a rat; the query already drops these

    kills.set(killmailId, {
      time: row.time,
      victimUnit: unitKey,
      attackerUnits: new Set(),
    });
    const victimUnit = unit(unitKey);
    victimUnit.kills.add(killmailId);
    victimUnit.shipsLost += 1;
    victimUnit.iskLost += value;

    const lostShip = ship(unitKey, shipTypeId);
    lostShip.lost += 1;
    lostShip.iskLost += value;

    losses.push({
      killmailId,
      time: row.time,
      unitKey,
      characterId,
      corporationId,
      allianceId,
      shipTypeId,
      value,
    });

    if (characterId !== null) {
      lostShip.pilotIds.add(characterId);
      touchPilot(
        characterId,
        unitKey,
        corporationId,
        allianceId,
        row.time,
        killmailId,
      ).losses.push({ shipTypeId, value, killmailId });
    }
  }

  for (const row of attackerRows) {
    const killmailId = num(row.killmail_id);
    const kill = kills.get(killmailId);
    if (!kill) continue;
    const characterId = numOrNull(row.character_id);
    const corporationId = numOrNull(row.corporation_id);
    const allianceId = numOrNull(row.alliance_id);
    const unitKey = unitKeyOf(characterId, corporationId, allianceId);
    if (unitKey === null) continue; // a rat

    const damage = num(row.damage_done);
    const attackerUnit = unit(unitKey);
    attackerUnit.kills.add(killmailId);
    attackerUnit.damageDealt += damage;
    kill.attackerUnits.add(unitKey);

    if (characterId === null) continue; // a structure: damage only
    const shipTypeId = numOrNull(row.ship_type_id) ?? 0;
    ship(unitKey, shipTypeId).pilotIds.add(characterId);
    const pilot = touchPilot(
      characterId,
      unitKey,
      corporationId ?? 0,
      allianceId,
      kill.time,
      killmailId,
    );
    const attack = pilot.attacks.get(shipTypeId) ?? {
      damageDealt: 0,
      kills: new Set<number>(),
    };
    attack.damageDealt += damage;
    attack.kills.add(killmailId);
    pilot.attacks.set(shipTypeId, attack);
  }

  for (const loss of losses) {
    const kill = kills.get(loss.killmailId);
    loss.attackerUnitKeys = kill ? [...kill.attackerUnits].sort() : [];
  }

  // One edge per kill between the victim's unit and each other attacker unit.
  const edgeWeights = new Map<string, HostilityEdge>();
  for (const kill of kills.values()) {
    for (const attackerUnit of kill.attackerUnits) {
      if (attackerUnit === kill.victimUnit) continue;
      const [a, b] =
        attackerUnit < kill.victimUnit
          ? [attackerUnit, kill.victimUnit]
          : [kill.victimUnit, attackerUnit];
      const id = `${a}|${b}`;
      const edge = edgeWeights.get(id) ?? { a, b, weight: 0 };
      edge.weight += 1;
      edgeWeights.set(id, edge);
    }
  }

  const pilotList: BattlePilot[] = [...pilots.values()].map((pilot) => {
    unit(pilot.unitKey).pilots += 1;
    const entries = new Map<number, BattlePilotShip[]>();
    for (const [shipTypeId, attack] of pilot.attacks) {
      entries.set(shipTypeId, [
        {
          shipTypeId,
          damageDealt: attack.damageDealt,
          kills: attack.kills.size,
          lossValue: null,
          lossKillmailId: null,
        },
      ]);
    }
    // A loss joins the entry of its hull; a second loss of the same hull is
    // a ship of its own.
    for (const loss of pilot.losses) {
      const list = entries.get(loss.shipTypeId) ?? [];
      const open = list.find((entry) => entry.lossKillmailId === null);
      if (open) {
        open.lossValue = loss.value;
        open.lossKillmailId = loss.killmailId;
      } else {
        list.push({
          shipTypeId: loss.shipTypeId,
          damageDealt: 0,
          kills: 0,
          lossValue: loss.value,
          lossKillmailId: loss.killmailId,
        });
      }
      entries.set(loss.shipTypeId, list);
    }
    return {
      characterId: pilot.characterId,
      unitKey: pilot.unitKey,
      corporationId: pilot.corporationId,
      allianceId: pilot.allianceId,
      ships: [...entries.values()]
        .flat()
        .sort(
          (x, y) =>
            x.shipTypeId - y.shipTypeId ||
            (x.lossKillmailId ?? 0) - (y.lossKillmailId ?? 0),
        ),
    };
  });

  const byKey = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);
  const killTimes = [...kills.values()].map((k) => k.time);

  return {
    killCount: kills.size,
    firstKillAt: killTimes.length
      ? killTimes.reduce((m, t) => (t < m ? t : m))
      : null,
    lastKillAt: killTimes.length
      ? killTimes.reduce((m, t) => (t > m ? t : m))
      : null,
    systemIds: [...new Set(ranges.map((r) => r.systemId))].sort(
      (x, y) => x - y,
    ),
    units: [...units.values()]
      .map(({ kills: involved, ...rest }) => ({
        ...rest,
        involvedKills: involved.size,
      }))
      .sort((x, y) => byKey(x.key, y.key)),
    pilots: pilotList.sort(
      (x, y) => byKey(x.unitKey, y.unitKey) || x.characterId - y.characterId,
    ),
    ships: [...ships.values()]
      .map(({ pilotIds, ...rest }) => ({ ...rest, pilots: pilotIds.size }))
      .sort(
        (x, y) => byKey(x.unitKey, y.unitKey) || x.shipTypeId - y.shipTypeId,
      ),
    losses,
    edges: [...edgeWeights.values()].sort(
      (x, y) => byKey(x.a, y.a) || byKey(x.b, y.b),
    ),
  };
}

/**
 * Everything a Battle Report shows, per unit, computed from the killmails in
 * the ranges. Cached under the ranges' hash: 5 minutes while the last range
 * ended less than a day before `now` (late killmails still arrive), an hour
 * after that.
 */
export async function getBattleRaw(
  ranges: BattleRange[],
  now: Date,
): Promise<BattleRaw> {
  const cacheKey = `battle-report:raw:${rangesHash(ranges)}`;
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached) as BattleRaw;

  const [killRows, attackerRows] = await Promise.all([
    queryKills(ranges),
    queryAttackers(ranges),
  ]);
  const raw = aggregate(ranges, killRows, attackerRows);

  const lastEnd = Math.max(...ranges.map((r) => r.end.getTime()));
  const ttl =
    now.getTime() - lastEnd < DAY_MS
      ? LIVE_TTL_SECONDS
      : HISTORICAL_TTL_SECONDS;
  await redis.setex(cacheKey, ttl, JSON.stringify(raw));
  return raw;
}

/** How many kills the ranges hold, counted as `getBattleRaw` counts them. */
export async function countBattleKills(ranges: BattleRange[]): Promise<number> {
  const [row] = await prisma.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(*)::bigint AS count
    FROM killmails k
    JOIN victims v ON v.killmail_id = k.killmail_id
    WHERE ${killSetWhere(ranges)}
  `;
  return Number(row?.count ?? 0);
}
