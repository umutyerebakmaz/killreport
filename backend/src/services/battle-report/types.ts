import type { BattleRange } from './ranges';
import type { HostilityEdge } from './team-split';

/**
 * A unit is what gets assigned to a team: an alliance, a corporation without
 * an alliance, or a pilot in an NPC corporation (see
 * docs/battle-report/rules.md). Only the ID that names the unit is set.
 */
export interface BattleUnit {
  key: string;
  allianceId: number | null;
  corporationId: number | null;
  characterId: number | null;
  /** Distinct pilots whose unit this is; structures are not pilots. */
  pilots: number;
  iskLost: number;
  shipsLost: number;
  damageDealt: number;
  /** Distinct kills the unit was on, as victim or attacker: its team-split size. */
  involvedKills: number;
}

export interface BattlePilotShip {
  /** 0 when the killmail does not name the attacker's ship. */
  shipTypeId: number;
  damageDealt: number;
  /** Distinct kills the pilot was an attacker on in this ship. */
  kills: number;
  lossValue: number | null;
  lossKillmailId: number | null;
  /** Damage the ship took on the killmail that lost it; null if it survived. */
  damageTaken: number | null;
}

export interface BattlePilot {
  characterId: number;
  unitKey: string;
  corporationId: number;
  allianceId: number | null;
  ships: BattlePilotShip[];
}

export interface BattleShip {
  unitKey: string;
  shipTypeId: number;
  pilots: number;
  lost: number;
  iskLost: number;
}

export interface BattleLoss {
  killmailId: number;
  time: string;
  unitKey: string;
  characterId: number | null;
  corporationId: number;
  allianceId: number | null;
  shipTypeId: number;
  value: number;
  /** The solar system the ship died in. */
  systemId: number;
  /** Damage the ship took before it died, as its killmail records it. */
  damageTaken: number;
  /**
   * Units with an attacker on the killmail, sorted; rats are left out. May
   * include the victim's own unit (friendly fire). Absent on raw data cached
   * before the field existed.
   */
  attackerUnitKeys?: string[];
}

/** Totals of one range's kills; a pilot in two ranges counts in each. */
export interface BattleRangeStats {
  killCount: number;
  /** Distinct characters, victims and attackers; structures are not pilots. */
  pilotCount: number;
  iskLost: number;
  firstKillAt: string | null;
  lastKillAt: string | null;
}

/** A saved range with the totals of its kills, as the report shows it. */
export interface BattleRangeWithStats extends BattleRange {
  stats: BattleRangeStats;
}

export interface BattleRaw {
  killCount: number;
  firstKillAt: string | null;
  lastKillAt: string | null;
  systemIds: number[];
  /** One entry per range, in the order of the ranges asked for. */
  ranges: BattleRangeStats[];
  units: BattleUnit[];
  pilots: BattlePilot[];
  ships: BattleShip[];
  losses: BattleLoss[];
  edges: HostilityEdge[];
}
