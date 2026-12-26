import { gql } from '@apollo/client';
import * as Apollo from '@apollo/client';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
const defaultOptions = {} as const;
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
};

export type ActiveUsersPayload = {
  __typename?: 'ActiveUsersPayload';
  count: Scalars['Int']['output'];
  timestamp: Scalars['String']['output'];
};

export type Alliance = {
  __typename?: 'Alliance';
  corporationCount: Scalars['Int']['output'];
  corporations: Array<Corporation>;
  createdBy?: Maybe<Character>;
  createdByCorporation?: Maybe<Corporation>;
  date_founded: Scalars['String']['output'];
  executor?: Maybe<Corporation>;
  faction_id?: Maybe<Scalars['Int']['output']>;
  id: Scalars['Int']['output'];
  memberCount: Scalars['Int']['output'];
  metrics?: Maybe<AllianceMetrics>;
  name: Scalars['String']['output'];
  snapshots: Array<AllianceSnapshot>;
  sovereigntySystemCount: Scalars['Int']['output'];
  ticker: Scalars['String']['output'];
  topAllianceTargets: Array<AllianceTopTarget>;
  topCorporationTargets: Array<CorporationTopTarget>;
  topShipTargets: Array<ShipTopKill>;
};


export type AllianceSnapshotsArgs = {
  days?: InputMaybe<Scalars['Int']['input']>;
};


export type AllianceTopAllianceTargetsArgs = {
  filter?: InputMaybe<TopTargetFilter>;
};


export type AllianceTopCorporationTargetsArgs = {
  filter?: InputMaybe<TopTargetFilter>;
};


export type AllianceTopShipTargetsArgs = {
  filter?: InputMaybe<TopTargetFilter>;
};

/** An alliance ranked by activity level from its latest daily territory snapshot. */
export type AllianceActivityRank = {
  __typename?: 'AllianceActivityRank';
  allianceId: Scalars['Int']['output'];
  allianceName?: Maybe<Scalars['String']['output']>;
  allianceTicker?: Maybe<Scalars['String']['output']>;
  campaignsAttacking: Scalars['Int']['output'];
  campaignsDefending: Scalars['Int']['output'];
  rank: Scalars['Int']['output'];
  systemsGained: Scalars['Int']['output'];
  systemsLost: Scalars['Int']['output'];
};

/** An alliance's defensive record across resolved campaigns it defended. */
export type AllianceDefenseRecord = {
  __typename?: 'AllianceDefenseRecord';
  allianceId: Scalars['Int']['output'];
  allianceName?: Maybe<Scalars['String']['output']>;
  allianceTicker?: Maybe<Scalars['String']['output']>;
  /** Won / total, 0..1. */
  defenseSuccessRate: Scalars['Float']['output'];
  defensesTotal: Scalars['Int']['output'];
  defensesWon: Scalars['Int']['output'];
  rank: Scalars['Int']['output'];
};

export type AllianceFilter = {
  dateFoundedFrom?: InputMaybe<Scalars['String']['input']>;
  dateFoundedTo?: InputMaybe<Scalars['String']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  orderBy?: InputMaybe<AllianceOrderBy>;
  page?: InputMaybe<Scalars['Int']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  ticker?: InputMaybe<Scalars['String']['input']>;
};

export type AllianceMetrics = {
  __typename?: 'AllianceMetrics';
  corporationCountDelta1d?: Maybe<Scalars['Int']['output']>;
  corporationCountDelta7d?: Maybe<Scalars['Int']['output']>;
  corporationCountDelta30d?: Maybe<Scalars['Int']['output']>;
  corporationCountGrowthRate1d?: Maybe<Scalars['Float']['output']>;
  corporationCountGrowthRate7d?: Maybe<Scalars['Float']['output']>;
  corporationCountGrowthRate30d?: Maybe<Scalars['Float']['output']>;
  memberCountDelta1d?: Maybe<Scalars['Int']['output']>;
  memberCountDelta7d?: Maybe<Scalars['Int']['output']>;
  memberCountDelta30d?: Maybe<Scalars['Int']['output']>;
  memberCountGrowthRate1d?: Maybe<Scalars['Float']['output']>;
  memberCountGrowthRate7d?: Maybe<Scalars['Float']['output']>;
  memberCountGrowthRate30d?: Maybe<Scalars['Float']['output']>;
};

export enum AllianceOrderBy {
  MemberCountAsc = 'memberCountAsc',
  MemberCountDesc = 'memberCountDesc',
  NameAsc = 'nameAsc',
  NameDesc = 'nameDesc'
}

export type AllianceSnapshot = {
  __typename?: 'AllianceSnapshot';
  corporationCount: Scalars['Int']['output'];
  date: Scalars['String']['output'];
  memberCount: Scalars['Int']['output'];
};

/** An alliance ranked by the number of systems it currently holds sovereignty over. */
export type AllianceTerritoryRank = {
  __typename?: 'AllianceTerritoryRank';
  allianceId: Scalars['Int']['output'];
  allianceName?: Maybe<Scalars['String']['output']>;
  allianceTicker?: Maybe<Scalars['String']['output']>;
  /** From the alliance's most recent daily territory snapshot (0 if no snapshot yet). */
  campaignsAttacking: Scalars['Int']['output'];
  campaignsDefending: Scalars['Int']['output'];
  ihubCount: Scalars['Int']['output'];
  rank: Scalars['Int']['output'];
  systemsControlled: Scalars['Int']['output'];
  systemsGained: Scalars['Int']['output'];
  systemsLost: Scalars['Int']['output'];
};

export type AllianceTopTarget = {
  __typename?: 'AllianceTopTarget';
  alliance: Alliance;
  killCount: Scalars['Int']['output'];
};

export type AlliancesResponse = {
  __typename?: 'AlliancesResponse';
  items: Array<Alliance>;
  pageInfo: PageInfo;
};

export type AsteroidBelt = {
  __typename?: 'AsteroidBelt';
  id: Scalars['Int']['output'];
  name?: Maybe<Scalars['String']['output']>;
  orbitIndex?: Maybe<Scalars['Int']['output']>;
  planet?: Maybe<Planet>;
  position?: Maybe<Position>;
  solarSystem?: Maybe<SolarSystem>;
};

export type Attacker = {
  __typename?: 'Attacker';
  alliance?: Maybe<Alliance>;
  character?: Maybe<Character>;
  corporation?: Maybe<Corporation>;
  damageDone: Scalars['Int']['output'];
  factionId?: Maybe<Scalars['Int']['output']>;
  finalBlow: Scalars['Boolean']['output'];
  securityStatus?: Maybe<Scalars['Float']['output']>;
  shipType?: Maybe<Type>;
  weaponType?: Maybe<Type>;
};

export type AuthPayload = {
  __typename?: 'AuthPayload';
  /** JWT access token */
  accessToken: Scalars['String']['output'];
  /** Token lifetime (seconds) */
  expiresIn: Scalars['Int']['output'];
  /** The authenticated user */
  user: User;
};

export type AuthUrl = {
  __typename?: 'AuthUrl';
  /**
   * State parameter for CSRF protection. Stored on the server and consumed once
   * in the callback.
   */
  state: Scalars['String']['output'];
  /** Eve Online SSO authorization URL */
  url: Scalars['String']['output'];
};

/** A saved Battle Report: killmails of a fight, split into two to four teams. */
export type BattleReport = {
  __typename?: 'BattleReport';
  /** True when the logged-in character created the report and may change it. */
  canEdit: Scalars['Boolean']['output'];
  /** When the report was saved, ISO 8601 UTC. */
  createdAt: Scalars['String']['output'];
  /** The character who created the report; null on reports saved before reports had a creator. */
  creator?: Maybe<BattleReportCreator>;
  /** Identifier used in the report's link. */
  id: Scalars['ID']['output'];
  /** Every ship lost in the fight, in time order. */
  losses: Array<BattleReportLoss>;
  /** Every pilot that flew in the fight, with the ships they used. */
  pilots: Array<BattleReportPilot>;
  /** The saved time ranges in the order they were added, after overlapping ranges were merged. */
  ranges: Array<BattleReportRange>;
  /** Ships per unit and hull type: how many pilots flew one and how many were lost. */
  ships: Array<BattleReportShip>;
  /** Totals over all the report's killmails. */
  summary: BattleReportSummary;
  /**
   * The teams as unit keys, team A first: the saved teams, with units that
   * appeared after saving placed. A saved team whose units are all gone is empty.
   */
  teams: Array<Array<Scalars['String']['output']>>;
  /** Every unit that took part, as a victim or an attacker. */
  units: Array<BattleReportUnit>;
  /** Times the report page was opened, once per browser session. */
  views: Scalars['Int']['output'];
};

/** The character who created a Battle Report. */
export type BattleReportCreator = {
  __typename?: 'BattleReportCreator';
  /** The character's ID, for the portrait. */
  characterId: Scalars['Int']['output'];
  /** The character's name as it logged in. */
  name: Scalars['String']['output'];
};

/** One page of saved Battle Reports. */
export type BattleReportList = {
  __typename?: 'BattleReportList';
  items: Array<BattleReportListItem>;
  pageInfo: PageInfo;
};

/** A saved Battle Report as the list shows it. */
export type BattleReportListItem = {
  __typename?: 'BattleReportListItem';
  /** When the report was saved, ISO 8601 UTC. */
  createdAt: Scalars['String']['output'];
  /** End of the latest range, ISO 8601 UTC. */
  end: Scalars['String']['output'];
  /** Identifier used in the report's link. */
  id: Scalars['ID']['output'];
  /** Value of every ship and structure lost, in ISK; null like kills. */
  iskDestroyed?: Maybe<Scalars['Float']['output']>;
  /** Distinct killmails; null until a report saved before totals were stored is read. */
  kills?: Maybe<Scalars['Int']['output']>;
  /** Distinct pilots; null like kills. */
  pilots?: Maybe<Scalars['Int']['output']>;
  /** The report's solar systems, each once, in saved order. */
  solarSystems: Array<SolarSystem>;
  /** Start of the earliest range, ISO 8601 UTC. */
  start: Scalars['String']['output'];
  /** The saved teams, team A first, each unit in saved order. */
  teams: Array<Array<BattleReportTeamUnit>>;
  /** Times the report page was opened, once per browser session. */
  views: Scalars['Int']['output'];
};

/** One ship lost in a Battle Report. */
export type BattleReportLoss = {
  __typename?: 'BattleReportLoss';
  /** The victim's alliance, if any. */
  alliance?: Maybe<Alliance>;
  /**
   * Keys of the units with an attacker on the killmail, sorted. NPCs are left
   * out; the victim's own unit is in it when it shot its own ship.
   */
  attackerUnitKeys: Array<Scalars['String']['output']>;
  /** The pilot; null for a structure or until the character is fetched from ESI. */
  character?: Maybe<Character>;
  /** The victim's corporation; null until it is fetched from ESI. */
  corporation?: Maybe<Corporation>;
  /** The victim's corporation ID; always set, for a fallback when the corporation is not fetched yet. */
  corporationId: Scalars['Int']['output'];
  /** Damage the ship took before it died, as its killmail records it. */
  damageTaken: Scalars['Float']['output'];
  /** The killmail's ID. */
  killmailId: Scalars['Int']['output'];
  /** The hull that was lost; null when the hull is not in the type table. */
  shipType?: Maybe<Type>;
  /** The solar system the ship died in. */
  solarSystem: SolarSystem;
  /** When the ship died, ISO 8601 UTC. */
  time: Scalars['String']['output'];
  /** Key of the unit that lost it. */
  unitKey: Scalars['String']['output'];
  /** Value lost, in ISK. */
  value: Scalars['Float']['output'];
};

/** A pilot that took part in a Battle Report. */
export type BattleReportPilot = {
  __typename?: 'BattleReportPilot';
  /** The pilot's alliance at the time of the fight, if any. */
  alliance?: Maybe<Alliance>;
  /** The pilot; null until the character is fetched from ESI. */
  character?: Maybe<Character>;
  /** The pilot's ID; always set, for a fallback when the character is not fetched yet. */
  characterId: Scalars['Int']['output'];
  /** The pilot's corporation at the time of the fight; null until it is fetched from ESI. */
  corporation?: Maybe<Corporation>;
  /** The pilot's corporation ID; always set, for a fallback when the corporation is not fetched yet. */
  corporationId: Scalars['Int']['output'];
  /** The ships the pilot attacked in or lost. */
  ships: Array<BattleReportPilotShip>;
  /** Key of the unit the pilot belongs to. */
  unitKey: Scalars['String']['output'];
};

/** One ship a pilot used in a Battle Report. */
export type BattleReportPilotShip = {
  __typename?: 'BattleReportPilotShip';
  /** Damage dealt in this ship. Float: capital fights exceed the Int range. */
  damageDealt: Scalars['Float']['output'];
  /** Damage this ship took before it was lost, as its killmail records it; null when it survived. */
  damageTaken?: Maybe<Scalars['Float']['output']>;
  /** Distinct kills the pilot was an attacker on in this ship. */
  kills: Scalars['Int']['output'];
  /** Killmail in which the pilot lost this ship. */
  lossKillmailId?: Maybe<Scalars['Int']['output']>;
  /** Value of this ship when the pilot lost it, in ISK. */
  lossValue?: Maybe<Scalars['Float']['output']>;
  /** The hull; null when the killmail does not name the attacker's ship. */
  shipType?: Maybe<Type>;
};

/** The rows of a Battle Report form, counted before saving. */
export type BattleReportPreview = {
  __typename?: 'BattleReportPreview';
  /** Distinct killmails over every row, as a saved report would count them. */
  killCount: Scalars['Int']['output'];
  /** One entry per row, in the order given. */
  ranges: Array<BattleReportPreviewRange>;
  /** True when a report with these rows could be saved: 1 to 5000 killmails. */
  withinLimits: Scalars['Boolean']['output'];
};

/** One row of a Battle Report form and what its range holds. */
export type BattleReportPreviewRange = {
  __typename?: 'BattleReportPreviewRange';
  /** End of the range, ISO 8601 UTC. */
  end: Scalars['String']['output'];
  /** Time of the row's first killmail, ISO 8601 UTC; null without killmails or past the limit. */
  firstKillAt?: Maybe<Scalars['String']['output']>;
  /** Value of everything lost in this row, in ISK; null past the limit. */
  iskLost?: Maybe<Scalars['Float']['output']>;
  /** Distinct killmails in this row's range. */
  killCount: Scalars['Int']['output'];
  /** Time of the row's last killmail, ISO 8601 UTC; null without killmails or past the limit. */
  lastKillAt?: Maybe<Scalars['String']['output']>;
  /** Distinct pilots in this row; null past the 5000-killmail limit. */
  pilotCount?: Maybe<Scalars['Int']['output']>;
  /** The solar system of the row. */
  solarSystem: SolarSystem;
  /** Start of the range, ISO 8601 UTC. */
  start: Scalars['String']['output'];
};

/** A saved time range of a Battle Report. */
export type BattleReportRange = {
  __typename?: 'BattleReportRange';
  /** End of the range, ISO 8601 UTC. */
  end: Scalars['String']['output'];
  /** Time of the range's first killmail, ISO 8601 UTC; null without killmails. */
  firstKillAt?: Maybe<Scalars['String']['output']>;
  /** Value of everything lost in the range, in ISK. */
  iskLost: Scalars['Float']['output'];
  /** Killmails in the range. */
  killCount: Scalars['Int']['output'];
  /** Time of the range's last killmail, ISO 8601 UTC; null without killmails. */
  lastKillAt?: Maybe<Scalars['String']['output']>;
  /** Distinct pilots on the range's killmails, victims and attackers; a pilot in two ranges counts in each. */
  pilotCount: Scalars['Int']['output'];
  /** The solar system of the range. */
  solarSystem: SolarSystem;
  /** Start of the range, ISO 8601 UTC. */
  start: Scalars['String']['output'];
};

/** One time range of a Battle Report, in a single solar system. */
export type BattleReportRangeInput = {
  /**
   * End of the range, ISO 8601 UTC; must end with Z and be after start. The end
   * itself is left out: send HH:mm:59.999Z to include a whole minute.
   */
  end: Scalars['String']['input'];
  /** The solar system the fight took place in. */
  solarSystemId: Scalars['Int']['input'];
  /** Start of the range, ISO 8601 UTC; must end with Z. */
  start: Scalars['String']['input'];
};

/** How many ships of one hull type a unit flew and lost. */
export type BattleReportShip = {
  __typename?: 'BattleReportShip';
  /** Value of the ships lost, in ISK. */
  iskLost: Scalars['Float']['output'];
  /** Ships of this hull lost. */
  lost: Scalars['Int']['output'];
  /** Pilots that flew this hull. */
  pilots: Scalars['Int']['output'];
  /** The hull; null when the killmail does not name the attacker's ship. */
  shipType?: Maybe<Type>;
  /** Key of the unit. */
  unitKey: Scalars['String']['output'];
};

/** Totals over a Battle Report's killmails. */
export type BattleReportSummary = {
  __typename?: 'BattleReportSummary';
  /** Time of the first killmail, ISO 8601 UTC; null without killmails. */
  firstKillAt?: Maybe<Scalars['String']['output']>;
  /** Value of everything lost, in ISK. */
  iskLost: Scalars['Float']['output'];
  /** Distinct killmails in the report. */
  killCount: Scalars['Int']['output'];
  /** Time of the last killmail, ISO 8601 UTC; null without killmails. */
  lastKillAt?: Maybe<Scalars['String']['output']>;
  /** Distinct pilots that took part. */
  pilotCount: Scalars['Int']['output'];
};

/** A unit of a saved team: exactly one of alliance, corporation or character is meant. */
export type BattleReportTeamUnit = {
  __typename?: 'BattleReportTeamUnit';
  /** Set when the unit is an alliance that is fetched. */
  alliance?: Maybe<Alliance>;
  /** Set when the unit is a pilot in an NPC corporation that is fetched. */
  character?: Maybe<Character>;
  /** Set when the unit is a corporation that is fetched. */
  corporation?: Maybe<Corporation>;
  /** alliance:{id}, corporation:{id} or character:{id}. */
  key: Scalars['String']['output'];
  /** Hulls the unit flew, most flown first; empty until the report is read once. */
  ships: Array<BattleReportUnitShip>;
};

/**
 * What gets assigned to a team: an alliance, a corporation without an alliance,
 * or a pilot in an NPC corporation.
 */
export type BattleReportUnit = {
  __typename?: 'BattleReportUnit';
  /** Set when the unit is an alliance. */
  alliance?: Maybe<Alliance>;
  /** Set when the unit is a pilot in an NPC corporation. */
  character?: Maybe<Character>;
  /** Set when the unit is a corporation. */
  corporation?: Maybe<Corporation>;
  /** Damage the unit's attackers dealt. Float: capital fights exceed the Int range. */
  damageDealt: Scalars['Float']['output'];
  /** Value the unit lost, in ISK. */
  iskLost: Scalars['Float']['output'];
  /** alliance:{id}, corporation:{id} or character:{id}. */
  key: Scalars['String']['output'];
  /** Distinct pilots of the unit; structures do not count. */
  pilots: Scalars['Int']['output'];
  /** Ships and structures the unit lost. */
  shipsLost: Scalars['Int']['output'];
};

/** A hull a unit flew in a saved Battle Report. */
export type BattleReportUnitShip = {
  __typename?: 'BattleReportUnitShip';
  /** Pilots of the unit that flew it. */
  count: Scalars['Int']['output'];
  /** The hull; null if the type is not fetched. */
  shipType?: Maybe<Type>;
};

export type Bloodline = {
  __typename?: 'Bloodline';
  description?: Maybe<Scalars['String']['output']>;
  id: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  race: Race;
};

export type CacheOperation = {
  __typename?: 'CacheOperation';
  deletedKeys?: Maybe<Scalars['Int']['output']>;
  message: Scalars['String']['output'];
  success: Scalars['Boolean']['output'];
};

export type CacheStats = {
  __typename?: 'CacheStats';
  allianceDetailKeys: Scalars['Int']['output'];
  characterDetailKeys: Scalars['Int']['output'];
  corporationDetailKeys: Scalars['Int']['output'];
  isHealthy: Scalars['Boolean']['output'];
  killmailDetailKeys: Scalars['Int']['output'];
  memoryUsage: Scalars['String']['output'];
  responseCacheKeys: Scalars['Int']['output'];
  totalKeys: Scalars['Int']['output'];
};

/** An alliance participating in a sovereignty campaign, with its contest score. */
export type CampaignParticipant = {
  __typename?: 'CampaignParticipant';
  allianceId: Scalars['Int']['output'];
  allianceName?: Maybe<Scalars['String']['output']>;
  allianceTicker?: Maybe<Scalars['String']['output']>;
  score: Scalars['Float']['output'];
};

export type CategoriesResponse = {
  __typename?: 'CategoriesResponse';
  items: Array<Category>;
  pageInfo: PageInfo;
};

export type Category = {
  __typename?: 'Category';
  created_at: Scalars['String']['output'];
  groups: Array<ItemGroup>;
  id: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  published: Scalars['Boolean']['output'];
  updated_at: Scalars['String']['output'];
};

export type CategoryFilter = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  published?: InputMaybe<Scalars['Boolean']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
};

export type Character = {
  __typename?: 'Character';
  /** Achievement score from ESI; 0 is a real value, null means not reported */
  achievementScore?: Maybe<Scalars['Int']['output']>;
  alliance?: Maybe<Alliance>;
  birthday: Scalars['String']['output'];
  bloodline?: Maybe<Bloodline>;
  /** Name of the equipped achievement title; null when none or not in the SDE */
  characterTitle?: Maybe<Scalars['String']['output']>;
  corporation?: Maybe<Corporation>;
  description?: Maybe<Scalars['String']['output']>;
  faction_id?: Maybe<Scalars['Int']['output']>;
  gender: Scalars['String']['output'];
  id: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  race?: Maybe<Race>;
  securityStatus?: Maybe<Scalars['Float']['output']>;
  title?: Maybe<Scalars['String']['output']>;
  updatedAt?: Maybe<Scalars['String']['output']>;
};

/**
 * One corporation a character was a member of, from ESI
 * /characters/{id}/corporationhistory/.
 */
export type CharacterCorporationHistory = {
  __typename?: 'CharacterCorporationHistory';
  corporation?: Maybe<Corporation>;
  corporationId: Scalars['Int']['output'];
  /** The next, newer record's start; null for the current corporation */
  endDate?: Maybe<Scalars['String']['output']>;
  isDeleted: Scalars['Boolean']['output'];
  /**
   * The value of the killmails counted in killLossTotals: a kill adds its whole
   * value to iskDestroyed, not a share per attacker. Killmails whose kill-day
   * prices are not loaded yet are valued at interim prices, from the market
   * history that is loaded. Null only when the values could not be loaded.
   */
  iskTotals?: Maybe<IskTotals>;
  /**
   * Distinct killmails in this database that name this corporation for the
   * character and fall between this record's start (inclusive) and end
   * (exclusive). Kills are any involvement as an attacker, losses the character
   * as the victim. Null only when the counts could not be loaded; the record
   * itself is still returned.
   */
  killLossTotals?: Maybe<KillLossTotals>;
  recordId: Scalars['Float']['output'];
  /**
   * Kills in killLossTotals where the character was the only attacker. Null
   * only when the counts could not be loaded.
   */
  soloKills?: Maybe<Scalars['Int']['output']>;
  startDate: Scalars['String']['output'];
};

export type CharacterFilter = {
  allianceId?: InputMaybe<Scalars['Int']['input']>;
  corporationId?: InputMaybe<Scalars['Int']['input']>;
  id?: InputMaybe<Scalars['Int']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  orderBy?: InputMaybe<CharacterOrderBy>;
  page?: InputMaybe<Scalars['Int']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
};

export enum CharacterOrderBy {
  NameAsc = 'nameAsc',
  NameDesc = 'nameDesc',
  SecurityStatusAsc = 'securityStatusAsc',
  SecurityStatusDesc = 'securityStatusDesc'
}

export type CharacterTopTarget = {
  __typename?: 'CharacterTopTarget';
  character: Character;
  killCount: Scalars['Int']['output'];
};

export type CharactersResponse = {
  __typename?: 'CharactersResponse';
  items: Array<Character>;
  pageInfo: PageInfo;
};

/** A region ranked by sovereignty conflict intensity. */
export type ConflictHotspot = {
  __typename?: 'ConflictHotspot';
  activeCampaigns: Scalars['Int']['output'];
  /** Composite conflict-intensity score (heuristic: activeCampaigns*3 + warKills). */
  intensityScore: Scalars['Float']['output'];
  iskDestroyed: Scalars['Float']['output'];
  regionId: Scalars['Int']['output'];
  regionName?: Maybe<Scalars['String']['output']>;
  warKills: Scalars['Int']['output'];
};

export type Constellation = {
  __typename?: 'Constellation';
  id: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  position?: Maybe<Position>;
  region?: Maybe<Region>;
  solarSystemCount: Scalars['Int']['output'];
  solarSystems: Array<SolarSystem>;
  /**
   * Who holds the constellation, or null where nothing in it is held —
   * wormhole space and unclaimed nullsec, 400 of the 1184 constellations.
   */
  sovereignty?: Maybe<SovereigntyHolder>;
};

export type ConstellationFilter = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  orderBy?: InputMaybe<ConstellationOrderBy>;
  page?: InputMaybe<Scalars['Int']['input']>;
  region_id?: InputMaybe<Scalars['Int']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
};

export enum ConstellationOrderBy {
  NameAsc = 'nameAsc',
  NameDesc = 'nameDesc'
}

export type ConstellationsResponse = {
  __typename?: 'ConstellationsResponse';
  items: Array<Constellation>;
  pageInfo: PageInfo;
};

export type Corporation = {
  __typename?: 'Corporation';
  alliance?: Maybe<Alliance>;
  ceo?: Maybe<Character>;
  creator?: Maybe<Character>;
  date_founded?: Maybe<Scalars['String']['output']>;
  faction_id?: Maybe<Scalars['Int']['output']>;
  id: Scalars['Int']['output'];
  member_count: Scalars['Int']['output'];
  metrics?: Maybe<CorporationMetrics>;
  name: Scalars['String']['output'];
  snapshots: Array<CorporationSnapshot>;
  tax_rate: Scalars['Float']['output'];
  ticker: Scalars['String']['output'];
  topAllianceTargets: Array<AllianceTopTarget>;
  topCorporationTargets: Array<CorporationTopTarget>;
  topShipTargets: Array<ShipTopKill>;
  url?: Maybe<Scalars['String']['output']>;
};


export type CorporationSnapshotsArgs = {
  days?: InputMaybe<Scalars['Int']['input']>;
};


export type CorporationTopAllianceTargetsArgs = {
  filter?: InputMaybe<TopTargetFilter>;
};


export type CorporationTopCorporationTargetsArgs = {
  filter?: InputMaybe<TopTargetFilter>;
};


export type CorporationTopShipTargetsArgs = {
  filter?: InputMaybe<TopTargetFilter>;
};

export type CorporationFilter = {
  allianceId?: InputMaybe<Scalars['Int']['input']>;
  dateFoundedFrom?: InputMaybe<Scalars['String']['input']>;
  dateFoundedTo?: InputMaybe<Scalars['String']['input']>;
  factionId?: InputMaybe<Scalars['Int']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  orderBy?: InputMaybe<CorporationOrderBy>;
  page?: InputMaybe<Scalars['Int']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  ticker?: InputMaybe<Scalars['String']['input']>;
};

export type CorporationMetrics = {
  __typename?: 'CorporationMetrics';
  memberCountDelta1d?: Maybe<Scalars['Int']['output']>;
  memberCountDelta7d?: Maybe<Scalars['Int']['output']>;
  memberCountDelta30d?: Maybe<Scalars['Int']['output']>;
  memberCountGrowthRate1d?: Maybe<Scalars['Float']['output']>;
  memberCountGrowthRate7d?: Maybe<Scalars['Float']['output']>;
  memberCountGrowthRate30d?: Maybe<Scalars['Float']['output']>;
};

export enum CorporationOrderBy {
  MemberCountAsc = 'memberCountAsc',
  MemberCountDesc = 'memberCountDesc',
  NameAsc = 'nameAsc',
  NameDesc = 'nameDesc'
}

export type CorporationSnapshot = {
  __typename?: 'CorporationSnapshot';
  date: Scalars['String']['output'];
  memberCount: Scalars['Int']['output'];
};

export type CorporationTopTarget = {
  __typename?: 'CorporationTopTarget';
  corporation: Corporation;
  killCount: Scalars['Int']['output'];
};

export type CorporationsResponse = {
  __typename?: 'CorporationsResponse';
  items: Array<Corporation>;
  pageInfo: PageInfo;
};

export type CreateUserInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  email: Scalars['String']['input'];
  name: Scalars['String']['input'];
};

export type CreateUserPayload = {
  __typename?: 'CreateUserPayload';
  clientMutationId?: Maybe<Scalars['String']['output']>;
  user?: Maybe<User>;
};

export type DiscordWebhook = {
  __typename?: 'DiscordWebhook';
  createdAt: Scalars['String']['output'];
  disabled: Scalars['Boolean']['output'];
  entityId: Scalars['Int']['output'];
  entityType: TrackedEntityType;
  name?: Maybe<Scalars['String']['output']>;
};

export type DogmaAttribute = {
  __typename?: 'DogmaAttribute';
  created_at: Scalars['String']['output'];
  default_value?: Maybe<Scalars['Float']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  display_name?: Maybe<Scalars['String']['output']>;
  high_is_good: Scalars['Boolean']['output'];
  icon_id?: Maybe<Scalars['Int']['output']>;
  id: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  published: Scalars['Boolean']['output'];
  stackable: Scalars['Boolean']['output'];
  unit_id?: Maybe<Scalars['Int']['output']>;
  updated_at: Scalars['String']['output'];
};

export type DogmaAttributeFilter = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  published?: InputMaybe<Scalars['Boolean']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
};

export type DogmaAttributesResponse = {
  __typename?: 'DogmaAttributesResponse';
  items: Array<DogmaAttribute>;
  pageInfo: PageInfo;
};

export type DogmaEffect = {
  __typename?: 'DogmaEffect';
  created_at: Scalars['String']['output'];
  description?: Maybe<Scalars['String']['output']>;
  disallow_auto_repeat: Scalars['Boolean']['output'];
  display_name?: Maybe<Scalars['String']['output']>;
  effect_category?: Maybe<Scalars['Int']['output']>;
  icon_id?: Maybe<Scalars['Int']['output']>;
  id: Scalars['Int']['output'];
  is_assistance: Scalars['Boolean']['output'];
  is_offensive: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  post_expression?: Maybe<Scalars['Int']['output']>;
  pre_expression?: Maybe<Scalars['Int']['output']>;
  published: Scalars['Boolean']['output'];
  updated_at: Scalars['String']['output'];
};

export type DogmaEffectFilter = {
  effect_category?: InputMaybe<Scalars['Int']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  published?: InputMaybe<Scalars['Boolean']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
};

export type DogmaEffectsResponse = {
  __typename?: 'DogmaEffectsResponse';
  items: Array<DogmaEffect>;
  pageInfo: PageInfo;
};

export type Faction = {
  __typename?: 'Faction';
  corporation?: Maybe<Corporation>;
  corporationId?: Maybe<Scalars['Int']['output']>;
  description?: Maybe<Scalars['String']['output']>;
  id: Scalars['Int']['output'];
  memberCharacterCount: Scalars['Int']['output'];
  memberCorporationCount: Scalars['Int']['output'];
  militiaCorporation?: Maybe<Corporation>;
  militiaCorporationId?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  solarSystem?: Maybe<SolarSystem>;
  sovereigntySystemCount: Scalars['Int']['output'];
  stationCount?: Maybe<Scalars['Int']['output']>;
  stationSystemCount?: Maybe<Scalars['Int']['output']>;
};

export type FactionTopTarget = {
  __typename?: 'FactionTopTarget';
  faction: Faction;
  killCount: Scalars['Int']['output'];
};

/**
 * Organized fitting data for a ship
 * Groups modules, rigs, and subsystems by their slot types
 */
export type Fitting = {
  __typename?: 'Fitting';
  cargo: Array<FittingModule>;
  coreRoom: Array<FittingModule>;
  droneBay: Array<FittingModule>;
  fighterBay: Array<FittingModule>;
  fleetHangar: Array<FittingModule>;
  fuelBay: Array<FittingModule>;
  gasHold: Array<FittingModule>;
  highSlots: SlotGroup;
  iceHold: Array<FittingModule>;
  implants: SlotGroup;
  infrastructureHangar: Array<FittingModule>;
  infrastructureHold: Array<FittingModule>;
  lowSlots: SlotGroup;
  midSlots: SlotGroup;
  mineralHold: Array<FittingModule>;
  oreHold: Array<FittingModule>;
  planetaryCommoditiesHold: Array<FittingModule>;
  rigs: SlotGroup;
  salvageHold: Array<FittingModule>;
  serviceSlots: SlotGroup;
  /** Assembled ships in the Ship Hangar (flag 90), each with its fit as contents. */
  shipHangar: Array<FittingModule>;
  structureFuel: Array<FittingModule>;
  subsystems: SlotGroup;
};

/** Represents a fitted module or item */
export type FittingModule = {
  __typename?: 'FittingModule';
  charge?: Maybe<FittingModule>;
  /** What this item holds: a container's contents, a hangar ship's fit. Empty for most items. */
  contents: Array<FittingModule>;
  flag: Scalars['Int']['output'];
  itemType: Type;
  quantityDestroyed?: Maybe<Scalars['Int']['output']>;
  quantityDropped?: Maybe<Scalars['Int']['output']>;
  singleton: Scalars['Int']['output'];
  /**
   * ISK per unit on the killmail's UTC day (kill_date_prices); a blueprint
   * copy is 0.01, a type with no price 0.
   */
  unitPrice: Scalars['Float']['output'];
};

/**
 * Represents a single slot (e.g., High Slot 0)
 * Contains the module fitted in that slot and its charge (if any)
 */
export type FittingSlot = {
  __typename?: 'FittingSlot';
  module?: Maybe<FittingModule>;
  slotIndex: Scalars['Int']['output'];
};

export type IntelDscan = {
  __typename?: 'IntelDscan';
  capitalCount: Scalars['Int']['output'];
  /** Capital ships one by one, nearest first. */
  capitals: Array<IntelShip>;
  offGrid: Scalars['Int']['output'];
  onGrid: Scalars['Int']['output'];
  otherCount: Scalars['Int']['output'];
  shipCount: Scalars['Int']['output'];
  shipGroups: Array<IntelShipGroup>;
  /** Found from the celestials in the scan, when there are any. */
  solarSystem?: Maybe<SolarSystem>;
  structureCount: Scalars['Int']['output'];
  structures: Array<IntelTypeCount>;
  /** On-grid plus off-grid objects; celestials are not counted. */
  total: Scalars['Int']['output'];
  /** Type IDs Killreport does not know. */
  unknownTypeCount: Scalars['Int']['output'];
};

export type IntelFlagCount = {
  __typename?: 'IntelFlagCount';
  /** Ships of the flag's kind seen; for CYNO, losses with a cyno; for AWOX, such kills; for GANKER, such losses. */
  count: Scalars['Int']['output'];
  flag: IntelPilotFlag;
};

export type IntelLocal = {
  __typename?: 'IntelLocal';
  groups: Array<IntelLocalGroup>;
  pilotCount: Scalars['Int']['output'];
  pilots: Array<IntelPilot>;
  /** Pilots Killreport has no record of; they are left out of the groups. */
  unknownCount: Scalars['Int']['output'];
};

export type IntelLocalGroup = {
  __typename?: 'IntelLocalGroup';
  /** Set when the group is an alliance. */
  alliance?: Maybe<Alliance>;
  /** Set when the group is a corporation without an alliance. */
  corporation?: Maybe<Corporation>;
  /** The group's kills in the last 30 days. */
  kills30d: Scalars['Int']['output'];
  /** The group's losses in the last 30 days. null on reports shared before it existed. */
  losses30d?: Maybe<Scalars['Int']['output']>;
  pilotCount: Scalars['Int']['output'];
};

export type IntelPilot = {
  __typename?: 'IntelPilot';
  alliance?: Maybe<Alliance>;
  character?: Maybe<Character>;
  corporation?: Maybe<Corporation>;
  /** D-scan ships whose name holds this pilot's name. */
  dscanShips: Array<Type>;
  /** Each flag with how often it was seen in the last 90 days. */
  flagCounts: Array<IntelFlagCount>;
  flags: Array<IntelPilotFlag>;
  /** ISK destroyed in the window. null on reports shared before it existed. */
  iskDestroyed30d?: Maybe<Scalars['Float']['output']>;
  /** Kill ISK / (kill ISK + loss ISK), 0..1; null without either. */
  iskEfficiency30d?: Maybe<Scalars['Float']['output']>;
  /** ISK lost in the window. null on reports shared before it existed. */
  iskLost30d?: Maybe<Scalars['Float']['output']>;
  kills30d: Scalars['Int']['output'];
  /** The pilot's latest killmail in the last 30 days, ISO 8601, UTC. */
  lastActivity?: Maybe<Scalars['String']['output']>;
  losses30d: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  /** Solo kills / kills, 0..1; null without kills. */
  soloRatio30d?: Maybe<Scalars['Float']['output']>;
  status: IntelPilotStatus;
  /** The three ships flown most. */
  topShips: Array<IntelShipUse>;
};

export enum IntelPilotFlag {
  /** Landed the final blow on a corporation mate's ship in the last 90 days; NPC corporations, capsules, shuttles and corvettes do not count. */
  Awox = 'AWOX',
  /** Flew a Black Ops battleship in the last 90 days. */
  BlackOps = 'BLACK_OPS',
  /** Flew a capital ship other than a supercarrier or titan in the last 90 days. */
  Capital = 'CAPITAL',
  /** Lost a ship fitted with a cyno in the last 90 days. */
  Cyno = 'CYNO',
  /** Flew a flag cruiser (Monitor) in the last 90 days: likely a fleet commander. */
  Fc = 'FC',
  /** Lost a ship to CONCORD in highsec in the last 90 days. */
  Ganker = 'GANKER',
  /** Flew a Command Ship or Command Destroyer in the last 90 days: runs links (command bursts), may command the fleet. */
  Links = 'LINKS',
  /** Flew a logistics ship, T1, T2 or Force Auxiliary, in the last 90 days. */
  Logistics = 'LOGISTICS',
  /** Flew a supercarrier in the last 90 days. */
  Super = 'SUPER',
  /** Flew a titan in the last 90 days. */
  Titan = 'TITAN'
}

export enum IntelPilotStatus {
  /** Killreport has a record of the pilot. */
  Found = 'FOUND',
  /** Killreport has no record of the name. */
  Unknown = 'UNKNOWN'
}

export type IntelReport = {
  __typename?: 'IntelReport';
  /** ISO 8601, UTC. */
  createdAt: Scalars['String']['output'];
  /** ISO 8601, UTC. */
  expiresAt: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  result: IntelResult;
};

export enum IntelReportTtl {
  OneDay = 'ONE_DAY',
  OneHour = 'ONE_HOUR',
  OneWeek = 'ONE_WEEK'
}

export type IntelResult = {
  __typename?: 'IntelResult';
  /** null when the text had no D-scan line. */
  dscan?: Maybe<IntelDscan>;
  /** null when the text had no Local name. */
  local?: Maybe<IntelLocal>;
  /** Lines that were neither a D-scan line nor a pilot name. */
  unrecognizedLines: Scalars['Int']['output'];
};

export type IntelShip = {
  __typename?: 'IntelShip';
  /** null when off grid. */
  distanceMeters?: Maybe<Scalars['Float']['output']>;
  /** A local pilot whose name is in the ship's name: a hint, not a fact. */
  possiblePilot?: Maybe<Scalars['String']['output']>;
  type: Type;
};

export type IntelShipGroup = {
  __typename?: 'IntelShipGroup';
  count: Scalars['Int']['output'];
  groupId: Scalars['Int']['output'];
  groupName: Scalars['String']['output'];
  types: Array<IntelTypeCount>;
};

export type IntelShipUse = {
  __typename?: 'IntelShipUse';
  count: Scalars['Int']['output'];
  type: Type;
};

export type IntelTypeCount = {
  __typename?: 'IntelTypeCount';
  count: Scalars['Int']['output'];
  onGrid: Scalars['Int']['output'];
  possiblePilots: Array<Scalars['String']['output']>;
  type: Type;
};

/** ISK destroyed and lost, each killmail at its full value */
export type IskTotals = {
  __typename?: 'IskTotals';
  iskDestroyed: Scalars['Float']['output'];
  iskLost: Scalars['Float']['output'];
};

export type ItemGroup = {
  __typename?: 'ItemGroup';
  category: Category;
  created_at: Scalars['String']['output'];
  id: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  published: Scalars['Boolean']['output'];
  types: Array<Type>;
  updated_at: Scalars['String']['output'];
};

export type ItemGroupFilter = {
  category_id?: InputMaybe<Scalars['Int']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  published?: InputMaybe<Scalars['Boolean']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
};

export type ItemGroupsResponse = {
  __typename?: 'ItemGroupsResponse';
  items: Array<ItemGroup>;
  pageInfo: PageInfo;
};

export type JitaPrice = {
  __typename?: 'JitaPrice';
  /** Average of buy and sell */
  average: Scalars['Float']['output'];
  /** Highest buy order (instant sell price) */
  buy: Scalars['Float']['output'];
  /** Lowest sell order (instant buy price) */
  sell: Scalars['Float']['output'];
  /** Data source timestamp */
  updatedAt: Scalars['String']['output'];
  /** Total market volume */
  volume?: Maybe<Scalars['Float']['output']>;
};

export type KillLossTotals = {
  __typename?: 'KillLossTotals';
  kills: Scalars['Int']['output'];
  losses: Scalars['Int']['output'];
};

export type Killmail = {
  __typename?: 'Killmail';
  attackerCount: Scalars['Int']['output'];
  attackers: Array<Attacker>;
  createdAt: Scalars['String']['output'];
  destroyedValue?: Maybe<Scalars['Float']['output']>;
  droppedValue?: Maybe<Scalars['Float']['output']>;
  finalBlow?: Maybe<Attacker>;
  fitting?: Maybe<Fitting>;
  id: Scalars['ID']['output'];
  /** Whether this kill was correlated to an active sovereignty war campaign. */
  isWarRelated: Scalars['Boolean']['output'];
  items: Array<KillmailItem>;
  killmailHash: Scalars['String']['output'];
  killmailTime: Scalars['String']['output'];
  /** The celestial the victim died nearest to. Null when ESI gave no position. */
  location?: Maybe<KillmailLocation>;
  npc: Scalars['Boolean']['output'];
  solarSystem: SolarSystem;
  solo: Scalars['Boolean']['output'];
  totalValue?: Maybe<Scalars['Float']['output']>;
  victim?: Maybe<Victim>;
};

/** One UTC day's killmails that match the filter, whichever page they are on. */
export type KillmailDateCount = {
  __typename?: 'KillmailDateCount';
  /** Killmails on the day. */
  count: Scalars['Int']['output'];
  /** The day, YYYY-MM-DD. */
  date: Scalars['String']['output'];
  /**
   * Total value of the day's killmails in ISK, dropped items included. When the
   * filter names a character, corporation, alliance or faction, its own losses
   * are left out and counted in iskLost.
   */
  iskDestroyed: Scalars['Float']['output'];
  /**
   * Value the filter's character, corporation, alliance or faction lost on the
   * day, in ISK; the narrowest one when it names several, 0 when it names none.
   */
  iskLost: Scalars['Float']['output'];
};

export type KillmailFilter = {
  allianceId?: InputMaybe<Scalars['Int']['input']>;
  attacker?: InputMaybe<Scalars['Boolean']['input']>;
  characterAttacker?: InputMaybe<Scalars['Boolean']['input']>;
  characterId?: InputMaybe<Scalars['Int']['input']>;
  characterVictim?: InputMaybe<Scalars['Boolean']['input']>;
  constellationId?: InputMaybe<Scalars['Int']['input']>;
  corporationId?: InputMaybe<Scalars['Int']['input']>;
  endDate?: InputMaybe<Scalars['String']['input']>;
  factionId?: InputMaybe<Scalars['Int']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  maxAttackers?: InputMaybe<Scalars['Int']['input']>;
  maxValue?: InputMaybe<Scalars['Float']['input']>;
  minAttackers?: InputMaybe<Scalars['Int']['input']>;
  minValue?: InputMaybe<Scalars['Float']['input']>;
  orderBy?: InputMaybe<KillmailOrderBy>;
  page?: InputMaybe<Scalars['Int']['input']>;
  regionId?: InputMaybe<Scalars['Int']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  securitySpace?: InputMaybe<Scalars['String']['input']>;
  shipGroupIds?: InputMaybe<Array<Scalars['Int']['input']>>;
  /**
   * Only ships of this tier, from types.meta_group_id. Combined with shipTypeId
   * or shipGroupIds it narrows them, and it follows the same victim / attacker
   * choice.
   */
  shipTier?: InputMaybe<ShipTierFilter>;
  shipTypeId?: InputMaybe<Scalars['Int']['input']>;
  startDate?: InputMaybe<Scalars['String']['input']>;
  systemId?: InputMaybe<Scalars['Int']['input']>;
  victim?: InputMaybe<Scalars['Boolean']['input']>;
  /** Only return killmails correlated to an active sovereignty campaign. */
  warRelated?: InputMaybe<Scalars['Boolean']['input']>;
};

export type KillmailItem = {
  __typename?: 'KillmailItem';
  charge?: Maybe<KillmailItem>;
  /** What this item holds: a container's contents, a hangar ship's fit. Empty for most items. */
  contents: Array<KillmailItem>;
  flag: Scalars['Int']['output'];
  itemType: Type;
  quantityDestroyed?: Maybe<Scalars['Int']['output']>;
  quantityDropped?: Maybe<Scalars['Int']['output']>;
  singleton: Scalars['Int']['output'];
  /**
   * ISK per unit on the killmail's UTC day (kill_date_prices); a blueprint
   * copy is 0.01, a type with no price 0.
   */
  unitPrice: Scalars['Float']['output'];
};

/**
 * The nearest of the system's star, planets, moons, asteroid belts, NPC stations
 * and stargates to where the victim died. Player-owned structures are never
 * among them, so a kill beside a citadel reads as its distance to the nearest
 * of these.
 */
export type KillmailLocation = {
  __typename?: 'KillmailLocation';
  /** Metres from the victim to the celestial. */
  distance: Scalars['Float']['output'];
  id: Scalars['Int']['output'];
  kind: MapCelestialKind;
  name?: Maybe<Scalars['String']['output']>;
};

export enum KillmailOrderBy {
  TimeAsc = 'timeAsc',
  TimeDesc = 'timeDesc',
  ValueAsc = 'valueAsc',
  ValueDesc = 'valueDesc'
}

export type KillmailsResponse = {
  __typename?: 'KillmailsResponse';
  items: Array<Killmail>;
  pageInfo: PageInfo;
};

export enum LeaderboardPeriod {
  Last_7Days = 'LAST_7_DAYS',
  Last_90Days = 'LAST_90_DAYS',
  Month = 'MONTH',
  Today = 'TODAY',
  Week = 'WEEK'
}

/** Bounds of the nodes in the scene, in metres. The camera's autofit comes from here. */
export type MapBounds = {
  __typename?: 'MapBounds';
  maxX: Scalars['Float']['output'];
  maxZ: Scalars['Float']['output'];
  minX: Scalars['Float']['output'];
  minZ: Scalars['Float']['output'];
};

/**
 * A single object inside a system. Coordinates are **relative to the system centre**,
 * in metres, and unlike the nodes **not rounded**: the innermost planet orbits at
 * 2.4145e10 m, and a 1e9 grid would shift it by 4%.
 */
export type MapCelestial = {
  __typename?: 'MapCelestial';
  /** Set only on GATE: the system at the other end of the line. Anchoring the gate end relies on it. */
  destinationSystemId?: Maybe<Scalars['Int']['output']>;
  id: Scalars['Int']['output'];
  kind: MapCelestialKind;
  name?: Maybe<Scalars['String']['output']>;
  /** ESI's 1-based position; set for planets, moons and belts, null for the rest. */
  orbitIndex?: Maybe<Scalars['Int']['output']>;
  /** The planet a moon or belt belongs to; null for the rest. */
  planetId?: Maybe<Scalars['Int']['output']>;
  systemId: Scalars['Int']['output'];
  x: Scalars['Float']['output'];
  z: Scalars['Float']['output'];
};

/** The kind of drawable object inside a system. */
export enum MapCelestialKind {
  Belt = 'BELT',
  Gate = 'GATE',
  Moon = 'MOON',
  Planet = 'PLANET',
  Star = 'STAR',
  Station = 'STATION'
}

/** A gate pair. Each pair appears once, from < to. */
export type MapEdge = {
  __typename?: 'MapEdge';
  from: Scalars['Int']['output'];
  to: Scalars['Int']['output'];
};

export type MapGeometry = {
  __typename?: 'MapGeometry';
  bounds: MapBounds;
  edges: Array<MapEdge>;
  nodes: Array<MapNode>;
  scope: MapScope;
};

/**
 * A name on the map. Coordinates are in the requested projection, the same space as
 * the nodes. A region has no position, so it is computed from the medoid of the
 * systems the scene draws, in either projection. A constellation in SCHEMATIC sits
 * at the mean of its drawn systems, since CCP's 2D map gives constellations no
 * position; in GALACTIC it uses constellations.position_x/z directly.
 */
export type MapLabel = {
  __typename?: 'MapLabel';
  /** REGION only: bounds of the region's drawn systems. The name's visibility threshold comes from here. */
  bounds?: Maybe<MapBounds>;
  /** region_id for a region, constellation_id for a constellation. The ranges do not overlap, but a consumer that wants a single key should key on it together with kind. */
  id: Scalars['Int']['output'];
  kind: MapLabelKind;
  name: Scalars['String']['output'];
  /** REGION only: the medoid system the name is anchored to. The client reads its radius from mapGeometry. */
  systemId?: Maybe<Scalars['Int']['output']>;
  x: Scalars['Float']['output'];
  z: Scalars['Float']['output'];
};

/** A label's tier. System names are not here because they come from mapGeometry. */
export enum MapLabelKind {
  Constellation = 'CONSTELLATION',
  Region = 'REGION'
}

/**
 * A system at its position in the requested projection: CCP's 2D map for
 * SCHEMATIC, the galactic position seen from above for GALACTIC. Coordinates are
 * rounded to 1e9 m and never reach the GPU raw.
 */
export type MapNode = {
  __typename?: 'MapNode';
  constellationId: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  /** Distance to the farthest celestial in the x/z plane, in metres. The dot turns into a disc at this radius. */
  radius: Scalars['Float']['output'];
  regionId: Scalars['Int']['output'];
  /** TRUNCATED to two decimals, not rounded: rounding moves 14 systems into highsec. */
  securityStatus: Scalars['Float']['output'];
  systemId: Scalars['Int']['output'];
  x: Scalars['Float']['output'];
  z: Scalars['Float']['output'];
};

/** The kind of thing that holds a system. If the row has an alliance, that is the owner; a corporation owns only when there is no alliance. */
export enum MapOwnerKind {
  Alliance = 'ALLIANCE',
  Corporation = 'CORPORATION',
  Faction = 'FACTION'
}

/**
 * Which layout a scene is drawn in. Both are flat: SCHEMATIC is CCP's own 2D map
 * from the SDE's position2D, GALACTIC the real position seen from above. WORMHOLE
 * has no schematic layout and is always GALACTIC, whatever is asked.
 */
export enum MapProjection {
  Galactic = 'GALACTIC',
  Schematic = 'SCHEMATIC'
}

/** A drawable scene. Abyssal, Proving and GPMR-01 are not here: they contain zero planets, moons and stations. */
export enum MapScope {
  NewEden = 'NEW_EDEN',
  Pochven = 'POCHVEN',
  Wormhole = 'WORMHOLE'
}

/**
 * A single owner holding territory in the scene. Its name is not repeated in
 * `systems`; the two lists join on `ownerId`.
 */
export type MapSovOwner = {
  __typename?: 'MapSovOwner';
  kind: MapOwnerKind;
  name: Scalars['String']['output'];
  ownerId: Scalars['Int']['output'];
  systemCount: Scalars['Int']['output'];
  /** Null for a faction: the factions table has no ticker column. */
  ticker?: Maybe<Scalars['String']['output']>;
};

/** A single ownership pair. 5,383 rows in NEW_EDEN. */
export type MapSovSystem = {
  __typename?: 'MapSovSystem';
  ownerId: Scalars['Int']['output'];
  systemId: Scalars['Int']['output'];
};

export type MapSovereignty = {
  __typename?: 'MapSovereignty';
  owners: Array<MapSovOwner>;
  scope: MapScope;
  systems: Array<MapSovSystem>;
  /** How fresh the snapshot is, ISO. Null when there are no rows. */
  updatedAt?: Maybe<Scalars['String']['output']>;
};

/**
 * Everything a system's popup shows, in one query.
 *
 * Why not `solarSystem(id)`, when all of it could be read from there: that coordinate
 * stays in the response cache for **365 days** (`config/cache.ts`, `STATIC_GAME_DATA`),
 * so hourly data read through it freezes for a year. The detail page's own "2 hours ago"
 * line freezes today for exactly this reason; that is not carried over here.
 */
export type MapSystemDetails = {
  __typename?: 'MapSystemDetails';
  constellationName: Scalars['String']['output'];
  name: Scalars['String']['output'];
  npcKills?: Maybe<Scalars['Int']['output']>;
  /** Whoever holds the system. Null in unclaimed space, which is most of New Eden. */
  owner?: Maybe<MapSystemOwner>;
  podKills?: Maybe<Scalars['Int']['output']>;
  regionName: Scalars['String']['output'];
  /** TRUNCATED to two decimals, same as MapNode.securityStatus: rounding moves 14 systems into highsec. */
  securityStatus?: Maybe<Scalars['Float']['output']>;
  /** Can be null even when a row exists: if ESI left the system out of the jumps list. 0 means it reported it and there were no jumps. */
  shipJumps?: Maybe<Scalars['Int']['output']>;
  /** The latest snapshot. All four are null if the system has no row at all. */
  shipKills?: Maybe<Scalars['Int']['output']>;
  /** The snapshot time, ISO. Null when all four numbers are null. */
  snapshotAt?: Maybe<Scalars['String']['output']>;
  /**
   * The real list from the `stargates` table. Deriving it from `mapGeometry.edges`
   * comes up SHORT: there both ends of an edge must be inside the scope, so a gate
   * leading out of the scope never shows. The count is not carried separately — the
   * list's length already is that, and two sources for one number drift apart.
   */
  stargates: Array<MapSystemStargate>;
  systemId: Scalars['Int']['output'];
};

/**
 * The owner of a single system. It comes from the SAME COALESCE rule as `mapSovereignty`:
 * the SQL fragments are shared from `map-sovereignty.service`, so the popup cannot
 * contradict the owner the colour beneath it shows.
 */
export type MapSystemOwner = {
  __typename?: 'MapSystemOwner';
  kind: MapOwnerKind;
  name: Scalars['String']['output'];
  ownerId: Scalars['Int']['output'];
  /** Null for a faction: the factions table has no ticker column. */
  ticker?: Maybe<Scalars['String']['output']>;
};

/**
 * A single gate leading out of the system, and where it opens.
 *
 * The name carried is the DESTINATION system's, not the gate's own: the name in the
 * database is already `Stargate (Perimeter)`, and repeating "Stargate" on eight of
 * eight rows in a list headed Stargates tells the reader nothing.
 */
export type MapSystemStargate = {
  __typename?: 'MapSystemStargate';
  destinationName: Scalars['String']['output'];
  /**
   * The destination's security status, TRUNCATED to two decimals by the SAME rule
   * as `MapSystemDetails.securityStatus`. Nullable because the column is — measured
   * 2026-09-20: set on all 13,978 destinations, so it never returns null today.
   */
  destinationSecurityStatus?: Maybe<Scalars['Float']['output']>;
  destinationSystemId: Scalars['Int']['output'];
  stargateId: Scalars['Int']['output'];
};

export type Moon = {
  __typename?: 'Moon';
  id: Scalars['Int']['output'];
  name?: Maybe<Scalars['String']['output']>;
  /** 1-based position in ESI's planets[].moons array. */
  orbitIndex?: Maybe<Scalars['Int']['output']>;
  planet?: Maybe<Planet>;
  position?: Maybe<Position>;
  solarSystem?: Maybe<SolarSystem>;
};

/** Which losses a Most Valuable shelf ranks. Always the victim's hull. */
export enum MostValuableScope {
  /** Carriers, dreadnoughts, supercarriers, titans, FAXes, capital industrials. */
  Capitals = 'CAPITALS',
  /** Everything except structures and pods. Capitals are included. */
  Ships = 'SHIPS',
  /** Kills with a single attacker, excluding structures and pods. */
  Solo = 'SOLO',
  /** Citadels, engineering complexes, refineries and starbases. */
  Structures = 'STRUCTURES'
}

export type Mutation = {
  __typename?: 'Mutation';
  _empty?: Maybe<Scalars['String']['output']>;
  /** Clear all killmail caches (use after large data updates) */
  clearAllKillmailCaches: CacheOperation;
  /** Clear cache for a specific alliance */
  clearAllianceCache: CacheOperation;
  /** Clear cache for a specific character */
  clearCharacterCache: CacheOperation;
  /** Clear cache for a specific corporation */
  clearCorporationCache: CacheOperation;
  /** Clear cache for a specific killmail */
  clearKillmailCache: CacheOperation;
  /**
   * Saves a Battle Report for one to ten time ranges (UTC, all within one
   * 24-hour window from the earliest start to the latest end, 1 to 5000
   * killmails). Ranges that overlap in the same system are merged. Every call
   * saves a new report, even for ranges another report already has.
   * Requires login: a new report belongs to the character who created it.
   * Fails with UNAUTHENTICATED without login, and with BAD_USER_INPUT on invalid
   * ranges, an unknown solar system or a kill count outside the limits.
   */
  createBattleReport: BattleReport;
  createUser: CreateUserPayload;
  /**
   * Deletes a report for good; the killmails it was computed from stay. Only the
   * report's creator may: fails with UNAUTHENTICATED without login, FORBIDDEN
   * for anyone else and on reports saved before reports had a creator, and
   * NOT_FOUND for an unknown report. True once deleted.
   */
  deleteBattleReport: Scalars['Boolean']['output'];
  /**
   * Builds the authorization URL for Eve Online SSO login.
   *
   * `returnTo` is the relative path of the page where login was clicked; the user
   * lands there after SSO. Any value pointing off-site is treated as `/`.
   */
  login: AuthUrl;
  /** Ends this session and clears the cookie */
  logout: Scalars['Boolean']['output'];
  /**
   * Counts one view of a report. The report page calls it once per browser
   * session; nothing about the visitor is stored. False when no report has
   * the ID.
   */
  recordBattleReportView: Scalars['Boolean']['output'];
  refreshCharacter: RefreshCharacterResult;
  /** Gets a fresh EVE access token using the session cookie */
  refreshSession: AuthPayload;
  removeDiscordWebhook: Scalars['Boolean']['output'];
  /** Ends another of the user's sessions */
  revokeSession: Scalars['Boolean']['output'];
  setDiscordWebhook: DiscordWebhook;
  /**
   * Analyses the text again on the server and stores the result, frozen, for
   * the chosen time.
   */
  shareIntelReport: IntelReport;
  startAllianceSync: StartAllianceSyncPayload;
  startCategorySync: StartCategorySyncPayload;
  startConstellationSync: StartConstellationSyncPayload;
  startDogmaAttributeSync: StartDogmaAttributeSyncPayload;
  startDogmaEffectSync: StartDogmaEffectSyncPayload;
  startItemGroupSync: StartItemGroupSyncPayload;
  startRegionSync: StartRegionSyncPayload;
  startTypeDogmaSync: StartTypeDogmaSyncPayload;
  startTypeSync: StartTypeSyncPayload;
  /**
   * Fetches user's killmails from ESI and saves to database
   * Requires: Authentication
   */
  syncMyKillmails: SyncMyKillmailsPayload;
  track: Scalars['Boolean']['output'];
  untrack: Scalars['Boolean']['output'];
  /**
   * Saves a report's ranges and, when given, its teams, in one call. The
   * ranges are checked as createBattleReport checks them. Teams given must be
   * two to four, none empty, each unit on one team only, in team order (A
   * first); they are then carried over to the new ranges: units the ranges
   * bring are placed, units no longer in the fight drop out, and a team left
   * empty goes. Without teams the saved placement is carried over the same way.
   * Fewer than two teams left means the teams are split anew. Only the report's creator
   * may: fails with UNAUTHENTICATED without login, FORBIDDEN for anyone else and
   * on reports saved before reports had a creator, NOT_FOUND for an unknown
   * report and BAD_USER_INPUT for invalid ranges or teams.
   */
  updateBattleReport: BattleReport;
  updateUser: UpdateUserPayload;
};


export type MutationClearAllianceCacheArgs = {
  allianceId: Scalars['Int']['input'];
};


export type MutationClearCharacterCacheArgs = {
  characterId: Scalars['Int']['input'];
};


export type MutationClearCorporationCacheArgs = {
  corporationId: Scalars['Int']['input'];
};


export type MutationClearKillmailCacheArgs = {
  killmailId: Scalars['Int']['input'];
};


export type MutationCreateBattleReportArgs = {
  ranges: Array<BattleReportRangeInput>;
};


export type MutationCreateUserArgs = {
  input: CreateUserInput;
};


export type MutationDeleteBattleReportArgs = {
  id: Scalars['ID']['input'];
};


export type MutationLoginArgs = {
  returnTo?: InputMaybe<Scalars['String']['input']>;
};


export type MutationRecordBattleReportViewArgs = {
  id: Scalars['ID']['input'];
};


export type MutationRefreshCharacterArgs = {
  characterId: Scalars['Int']['input'];
};


export type MutationRemoveDiscordWebhookArgs = {
  id: Scalars['Int']['input'];
  type: TrackedEntityType;
};


export type MutationRevokeSessionArgs = {
  id: Scalars['ID']['input'];
};


export type MutationSetDiscordWebhookArgs = {
  id: Scalars['Int']['input'];
  type: TrackedEntityType;
  url: Scalars['String']['input'];
};


export type MutationShareIntelReportArgs = {
  text: Scalars['String']['input'];
  ttl?: InputMaybe<IntelReportTtl>;
};


export type MutationStartAllianceSyncArgs = {
  input: StartAllianceSyncInput;
};


export type MutationStartCategorySyncArgs = {
  input: StartCategorySyncInput;
};


export type MutationStartConstellationSyncArgs = {
  input: StartConstellationSyncInput;
};


export type MutationStartDogmaAttributeSyncArgs = {
  input: StartDogmaAttributeSyncInput;
};


export type MutationStartDogmaEffectSyncArgs = {
  input: StartDogmaEffectSyncInput;
};


export type MutationStartItemGroupSyncArgs = {
  input: StartItemGroupSyncInput;
};


export type MutationStartRegionSyncArgs = {
  input: StartRegionSyncInput;
};


export type MutationStartTypeDogmaSyncArgs = {
  input: StartTypeDogmaSyncInput;
};


export type MutationStartTypeSyncArgs = {
  input: StartTypeSyncInput;
};


export type MutationSyncMyKillmailsArgs = {
  input: SyncMyKillmailsInput;
};


export type MutationTrackArgs = {
  id: Scalars['Int']['input'];
  type: TrackedEntityType;
};


export type MutationUntrackArgs = {
  id: Scalars['Int']['input'];
  type: TrackedEntityType;
};


export type MutationUpdateBattleReportArgs = {
  id: Scalars['ID']['input'];
  ranges: Array<BattleReportRangeInput>;
  teams?: InputMaybe<Array<Array<Scalars['String']['input']>>>;
};


export type MutationUpdateUserArgs = {
  input: UpdateUserInput;
};

/** Offset-based pagination info (page number + limit) */
export type PageInfo = {
  __typename?: 'PageInfo';
  currentPage: Scalars['Int']['output'];
  hasNextPage: Scalars['Boolean']['output'];
  hasPreviousPage: Scalars['Boolean']['output'];
  totalCount: Scalars['Int']['output'];
  totalPages: Scalars['Int']['output'];
};

export type Planet = {
  __typename?: 'Planet';
  asteroidBelts: Array<AsteroidBelt>;
  id: Scalars['Int']['output'];
  moons: Array<Moon>;
  name?: Maybe<Scalars['String']['output']>;
  /** 1-based position in ESI's planets[] array. */
  orbitIndex?: Maybe<Scalars['Int']['output']>;
  position?: Maybe<Position>;
  solarSystem?: Maybe<SolarSystem>;
  /** Barren, Gas, Temperate, Storm… */
  type?: Maybe<Type>;
  typeId?: Maybe<Scalars['Int']['output']>;
};

export type Position = {
  __typename?: 'Position';
  x: Scalars['Float']['output'];
  y: Scalars['Float']['output'];
  z: Scalars['Float']['output'];
};

export type Query = {
  __typename?: 'Query';
  _empty?: Maybe<Scalars['String']['output']>;
  /** Active sovereignty campaigns grouped by region, hottest first. */
  activeCampaignsByRegion: Array<RegionCampaignCount>;
  activeUsersCount: Scalars['Int']['output'];
  alliance?: Maybe<Alliance>;
  allianceKillLossTotals: KillLossTotals;
  /** Top alliances ranked by number of systems currently controlled. */
  allianceTerritoryRankings: Array<AllianceTerritoryRank>;
  allianceTopAllianceTargets: Array<AllianceTopTarget>;
  allianceTopCharacters: Array<CharacterTopTarget>;
  allianceTopCorporationTargets: Array<CorporationTopTarget>;
  allianceTopShipTargets: Array<ShipTopKill>;
  allianceTopShips: Array<ShipTopKill>;
  alliances: AlliancesResponse;
  /**
   * A saved Battle Report, or null when no report has that ID. The saved part
   * is the time ranges and the team split; everything else is computed from the
   * killmails each time it is asked for.
   */
  battleReport?: Maybe<BattleReport>;
  /**
   * What each row of a Battle Report form would bring in, before anything is
   * saved. The rows are checked as createBattleReport checks ranges, and a
   * malformed one fails the whole request with BAD_USER_INPUT; the rows are then
   * counted one by one, in the order given and without merging. Past 5000
   * killmails only the counts are returned. Requires login: fails with
   * UNAUTHENTICATED without it.
   */
  battleReportPreview: BattleReportPreview;
  /**
   * Saved Battle Reports, newest first, 25 to a page. The totals are the ones
   * stored with each report and refreshed whenever the report is read.
   */
  battleReports: BattleReportList;
  bloodline?: Maybe<Bloodline>;
  bloodlines: Array<Bloodline>;
  /** Cache statistics and memory usage */
  cacheStats: CacheStats;
  categories: CategoriesResponse;
  category?: Maybe<Category>;
  character?: Maybe<Character>;
  /** Newest first; empty until the worker has fetched the character */
  characterCorporationHistory: Array<CharacterCorporationHistory>;
  /**
   * A character's Intel flags over the last 90 days, the rules the Intel
   * Report's Local applies. Empty for a character Killreport has no record of.
   */
  characterFlags: Array<IntelFlagCount>;
  characterKillLossTotals: KillLossTotals;
  characterTopAllianceTargets: Array<AllianceTopTarget>;
  characterTopCorporationTargets: Array<CorporationTopTarget>;
  characterTopShipTargets: Array<ShipTopKill>;
  characterTopShips: Array<ShipTopKill>;
  characters: CharactersResponse;
  /** Regions ranked by sovereignty conflict intensity, hottest first. */
  conflictHotspots: Array<ConflictHotspot>;
  constellation?: Maybe<Constellation>;
  constellations: ConstellationsResponse;
  corporation?: Maybe<Corporation>;
  corporationKillLossTotals: KillLossTotals;
  corporationTopAllianceTargets: Array<AllianceTopTarget>;
  corporationTopCharacters: Array<CharacterTopTarget>;
  corporationTopCorporationTargets: Array<CorporationTopTarget>;
  corporationTopShipTargets: Array<ShipTopKill>;
  corporationTopShips: Array<ShipTopKill>;
  corporations: CorporationsResponse;
  dogmaAttribute?: Maybe<DogmaAttribute>;
  dogmaAttributes: DogmaAttributesResponse;
  dogmaEffect?: Maybe<DogmaEffect>;
  dogmaEffects: DogmaEffectsResponse;
  faction?: Maybe<Faction>;
  factionTopCharacters: Array<CharacterTopTarget>;
  factionTopCorporations: Array<CorporationTopTarget>;
  factionTopFactionTargets: Array<FactionTopTarget>;
  factionTopShipTargets: Array<ShipTopKill>;
  factionTopShips: Array<ShipTopKill>;
  factions: Array<Faction>;
  /**
   * Reads a pasted D-scan, Local list or both and returns the intel report.
   * Stateless: nothing is stored. Fails with BAD_USER_INPUT past the size
   * limits (200 KB, 2000 D-scan lines, 1500 names).
   */
  intelAnalysis: IntelResult;
  /** A shared report, or null when it expired or never existed. */
  intelReport?: Maybe<IntelReport>;
  itemGroup?: Maybe<ItemGroup>;
  itemGroups: ItemGroupsResponse;
  /** Fetches a single killmail */
  killmail?: Maybe<Killmail>;
  /** Lists all killmails with pagination */
  killmails: KillmailsResponse;
  /** Returns count, ISK destroyed and ISK lost of killmails grouped by date (for the current filter) */
  killmailsDateCounts: Array<KillmailDateCount>;
  /**
   * The insides of the given systems. At most **16 systems**; more are rejected,
   * not silently truncated — a shortened list draws a scene with holes.
   * Cached per system, 86400 s.
   */
  mapCelestials: Array<MapCelestial>;
  /**
   * Static universe data. The service keeps it in Redis for 86400 s, but the
   * freshness seen through the API is the response cache's STATIC_GAME_DATA: 365
   * days. A universe backfill does not reach the map until the cache is cleared.
   */
  mapGeometry: MapGeometry;
  /**
   * The names of one tier of the given scene. Static universe data; the service keeps
   * it in Redis for 86400 s, and the freshness seen through the API is the response
   * cache's STATIC_GAME_DATA.
   */
  mapLabels: Array<MapLabel>;
  /**
   * The scene's sovereignty layer. The service keeps it in Redis for 900 s.
   *
   * Left out of the response cache **on purpose**: added to `PUBLIC_CACHE_QUERIES`,
   * its TTL would also have to go into `TTL_PER_SCHEMA_COORDINATE`, and with the
   * service's own Redis key already doing the job a second layer would only double
   * the staleness.
   */
  mapSovereignty: MapSovereignty;
  /**
   * The single query the popup reads. Cached per system for 300 s — the shortest-lived
   * part of it is the activity, which changes every hour.
   */
  mapSystemDetails?: Maybe<MapSystemDetails>;
  /** Returns the currently authenticated user */
  me?: Maybe<User>;
  /** Alliances ranked by campaigns currently attacking (most aggressive first). */
  mostAggressiveAlliances: Array<AllianceActivityRank>;
  /** Alliances ranked by campaigns currently defending (most defensive first). */
  mostDefensiveAlliances: Array<AllianceActivityRank>;
  /**
   * Top killmails by ISK value in a trailing window, most valuable first.
   * Scope is matched against the victim's hull, never an attacker's.
   */
  mostValuableKillmails: Array<Killmail>;
  myDiscordWebhooks: Array<DiscordWebhook>;
  /** The user's open sessions */
  mySessions: Array<Session>;
  myTracker: Tracker;
  race?: Maybe<Race>;
  races: Array<Race>;
  /** Most recently detected territory ownership changes. */
  recentTerritoryChanges: Array<TerritoryChange>;
  region?: Maybe<Region>;
  regions: RegionsResponse;
  solarSystem?: Maybe<SolarSystem>;
  solarSystemStats: SolarSystemStats;
  solarSystems: SolarSystemsResponse;
  /** Currently active sovereignty campaigns, newest first. */
  sovereigntyActiveCampaigns: Array<SovereigntyCampaign>;
  /** Resolved (ended) campaigns, newest-ended first, paginated. */
  sovereigntyCampaignHistory: SovereigntyCampaignHistoryPage;
  /** Distribution of resolved campaign outcomes. */
  sovereigntyOutcomeStats: SovereigntyOutcomeStats;
  /** Summary counts for the current sovereignty state. */
  sovereigntyOverview: SovereigntyOverview;
  /** All currently tracked (non-destroyed) sovereignty structures, optionally filtered. */
  sovereigntyStructures: Array<SovereigntyStructureInfo>;
  /** Structures whose vulnerability window opens within the next N hours (default 24), soonest first. */
  sovereigntyUpcomingTimers: Array<SovereigntyStructureInfo>;
  systemActivityHistory: Array<SystemActivity>;
  systemLatestActivity?: Maybe<SystemActivity>;
  topActiveSystems: Array<SystemActivityStats>;
  /** Top alliances by kill count over the window named by filter.period. */
  topAlliances: Array<TopAlliance>;
  /**
   * Ships attackers flew most often over the window named by filter.period.
   * Counts attacker rows, so a five-ship fleet counts five.
   */
  topAttackerShips: Array<TopShip>;
  /** Top corporations by kill count over the window named by filter.period. */
  topCorporations: Array<TopCorporation>;
  /** Alliances ranked by successful defenses of ended campaigns. */
  topDefenders: Array<AllianceDefenseRecord>;
  /** Ships destroyed most often over the window named by filter.period. */
  topDestroyedShips: Array<TopShip>;
  /**
   * Factions whose members scored the most kills over the window named by
   * filter.period. Counts distinct killmails, so a twenty-strong militia fleet
   * counts once for that kill.
   */
  topFactions: Array<TopFaction>;
  /** Top pilots by kill count over the window named by filter.period. */
  topPilots: Array<TopPilot>;
  /** Regions with the most kills over the window named by filter.period. */
  topRegions: Array<TopRegion>;
  /** Systems with the most kills over the window named by filter.period. */
  topSystems: Array<TopSystem>;
  type?: Maybe<Type>;
  types: TypesResponse;
  user?: Maybe<User>;
  users: Array<User>;
  /** Get current status of all workers and queues */
  workerStatus: WorkerStatus;
};


export type QueryActiveCampaignsByRegionArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryAllianceArgs = {
  id: Scalars['Int']['input'];
};


export type QueryAllianceKillLossTotalsArgs = {
  allianceId: Scalars['Int']['input'];
};


export type QueryAllianceTerritoryRankingsArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryAllianceTopAllianceTargetsArgs = {
  allianceId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryAllianceTopCharactersArgs = {
  allianceId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryAllianceTopCorporationTargetsArgs = {
  allianceId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryAllianceTopShipTargetsArgs = {
  allianceId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryAllianceTopShipsArgs = {
  allianceId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryAlliancesArgs = {
  filter?: InputMaybe<AllianceFilter>;
};


export type QueryBattleReportArgs = {
  id: Scalars['ID']['input'];
};


export type QueryBattleReportPreviewArgs = {
  ranges: Array<BattleReportRangeInput>;
};


export type QueryBattleReportsArgs = {
  page?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryBloodlineArgs = {
  id: Scalars['Int']['input'];
};


export type QueryCategoriesArgs = {
  filter?: InputMaybe<CategoryFilter>;
};


export type QueryCategoryArgs = {
  id: Scalars['Int']['input'];
};


export type QueryCharacterArgs = {
  id: Scalars['Int']['input'];
};


export type QueryCharacterCorporationHistoryArgs = {
  characterId: Scalars['Int']['input'];
};


export type QueryCharacterFlagsArgs = {
  characterId: Scalars['Int']['input'];
};


export type QueryCharacterKillLossTotalsArgs = {
  characterId: Scalars['Int']['input'];
};


export type QueryCharacterTopAllianceTargetsArgs = {
  characterId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryCharacterTopCorporationTargetsArgs = {
  characterId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryCharacterTopShipTargetsArgs = {
  characterId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryCharacterTopShipsArgs = {
  characterId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryCharactersArgs = {
  filter?: InputMaybe<CharacterFilter>;
};


export type QueryConflictHotspotsArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryConstellationArgs = {
  id: Scalars['Int']['input'];
};


export type QueryConstellationsArgs = {
  filter?: InputMaybe<ConstellationFilter>;
};


export type QueryCorporationArgs = {
  id: Scalars['Int']['input'];
};


export type QueryCorporationKillLossTotalsArgs = {
  corporationId: Scalars['Int']['input'];
};


export type QueryCorporationTopAllianceTargetsArgs = {
  corporationId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryCorporationTopCharactersArgs = {
  corporationId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryCorporationTopCorporationTargetsArgs = {
  corporationId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryCorporationTopShipTargetsArgs = {
  corporationId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryCorporationTopShipsArgs = {
  corporationId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryCorporationsArgs = {
  filter?: InputMaybe<CorporationFilter>;
};


export type QueryDogmaAttributeArgs = {
  id: Scalars['Int']['input'];
};


export type QueryDogmaAttributesArgs = {
  filter?: InputMaybe<DogmaAttributeFilter>;
};


export type QueryDogmaEffectArgs = {
  id: Scalars['Int']['input'];
};


export type QueryDogmaEffectsArgs = {
  filter?: InputMaybe<DogmaEffectFilter>;
};


export type QueryFactionArgs = {
  id: Scalars['Int']['input'];
};


export type QueryFactionTopCharactersArgs = {
  factionId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryFactionTopCorporationsArgs = {
  factionId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryFactionTopFactionTargetsArgs = {
  factionId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryFactionTopShipTargetsArgs = {
  factionId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryFactionTopShipsArgs = {
  factionId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
};


export type QueryIntelAnalysisArgs = {
  text: Scalars['String']['input'];
};


export type QueryIntelReportArgs = {
  id: Scalars['ID']['input'];
};


export type QueryItemGroupArgs = {
  id: Scalars['Int']['input'];
};


export type QueryItemGroupsArgs = {
  filter?: InputMaybe<ItemGroupFilter>;
};


export type QueryKillmailArgs = {
  id: Scalars['ID']['input'];
};


export type QueryKillmailsArgs = {
  filter?: InputMaybe<KillmailFilter>;
};


export type QueryKillmailsDateCountsArgs = {
  filter?: InputMaybe<KillmailFilter>;
};


export type QueryMapCelestialsArgs = {
  systemIds: Array<Scalars['Int']['input']>;
};


export type QueryMapGeometryArgs = {
  projection?: MapProjection;
  scope?: MapScope;
};


export type QueryMapLabelsArgs = {
  kind: MapLabelKind;
  projection?: MapProjection;
  scope?: MapScope;
};


export type QueryMapSovereigntyArgs = {
  scope?: MapScope;
};


export type QueryMapSystemDetailsArgs = {
  systemId: Scalars['Int']['input'];
};


export type QueryMostAggressiveAlliancesArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryMostDefensiveAlliancesArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryMostValuableKillmailsArgs = {
  days?: InputMaybe<Scalars['Int']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  regionId?: InputMaybe<Scalars['Int']['input']>;
  scope: MostValuableScope;
};


export type QueryRaceArgs = {
  id: Scalars['Int']['input'];
};


export type QueryRecentTerritoryChangesArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryRegionArgs = {
  id: Scalars['Int']['input'];
};


export type QueryRegionsArgs = {
  filter?: InputMaybe<RegionFilter>;
};


export type QuerySolarSystemArgs = {
  id: Scalars['Int']['input'];
};


export type QuerySolarSystemStatsArgs = {
  systemId: Scalars['Int']['input'];
};


export type QuerySolarSystemsArgs = {
  filter?: InputMaybe<SolarSystemFilter>;
};


export type QuerySovereigntyActiveCampaignsArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  systemId?: InputMaybe<Scalars['Int']['input']>;
};


export type QuerySovereigntyCampaignHistoryArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
};


export type QuerySovereigntyStructuresArgs = {
  allianceId?: InputMaybe<Scalars['Int']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  systemId?: InputMaybe<Scalars['Int']['input']>;
};


export type QuerySovereigntyUpcomingTimersArgs = {
  hoursAhead?: InputMaybe<Scalars['Int']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
};


export type QuerySystemActivityHistoryArgs = {
  filter: SystemActivityFilter;
};


export type QuerySystemLatestActivityArgs = {
  system_id: Scalars['Int']['input'];
};


export type QueryTopActiveSystemsArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryTopAlliancesArgs = {
  filter?: InputMaybe<TopFilter>;
};


export type QueryTopAttackerShipsArgs = {
  filter?: InputMaybe<TopFilter>;
};


export type QueryTopCorporationsArgs = {
  filter?: InputMaybe<TopFilter>;
};


export type QueryTopDefendersArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryTopDestroyedShipsArgs = {
  filter?: InputMaybe<TopFilter>;
};


export type QueryTopFactionsArgs = {
  filter?: InputMaybe<TopFilter>;
};


export type QueryTopPilotsArgs = {
  filter?: InputMaybe<TopFilter>;
};


export type QueryTopRegionsArgs = {
  filter?: InputMaybe<TopFilter>;
};


export type QueryTopSystemsArgs = {
  filter?: InputMaybe<TopFilter>;
};


export type QueryTypeArgs = {
  id: Scalars['Int']['input'];
};


export type QueryTypesArgs = {
  filter?: InputMaybe<TypeFilter>;
};


export type QueryUserArgs = {
  id: Scalars['ID']['input'];
};

/** A queue's health as read from its counts. */
export enum QueueHealth {
  Ok = 'OK',
  Stalled = 'STALLED'
}

export type QueueStatus = {
  __typename?: 'QueueStatus';
  /** Is there at least one active consumer */
  active: Scalars['Boolean']['output'];
  /** Number of active consumers processing from this queue */
  consumerCount: Scalars['Int']['output'];
  /**
   * The queue's health, derived from its own counts. STALLED = messages, no consumer.
   * `killreport.wait` and `killreport.parking` are exempt: holding messages is their job.
   */
  health: QueueHealth;
  /** Number of messages waiting to be processed */
  messageCount: Scalars['Int']['output'];
  /** Name of the queue */
  name: Scalars['String']['output'];
  /** Worker script name (e.g., worker:info:corporations) */
  workerName?: Maybe<Scalars['String']['output']>;
  /** Process ID of the running worker */
  workerPid?: Maybe<Scalars['Int']['output']>;
  /** Is the worker process running (detected via ps aux) */
  workerRunning: Scalars['Boolean']['output'];
};

export type Race = {
  __typename?: 'Race';
  description?: Maybe<Scalars['String']['output']>;
  id: Scalars['Int']['output'];
  name: Scalars['String']['output'];
};

export type RedisMetrics = {
  __typename?: 'RedisMetrics';
  /** Commands processed per second (instantaneous) */
  commandsPerSecond: Scalars['Int']['output'];
  /** Redis connection status */
  connected: Scalars['Boolean']['output'];
  /** Connected clients count */
  connectedClients: Scalars['Int']['output'];
  /** Redis memory usage (human readable) */
  memoryUsage: Scalars['String']['output'];
  /** Total commands processed */
  totalCommandsProcessed: Scalars['Int']['output'];
  /** Number of keys in Redis */
  totalKeys: Scalars['Int']['output'];
  /** Redis uptime in seconds */
  uptimeInSeconds: Scalars['Int']['output'];
};

export type RefreshCharacterResult = {
  __typename?: 'RefreshCharacterResult';
  characterId: Scalars['Int']['output'];
  message: Scalars['String']['output'];
  queued: Scalars['Boolean']['output'];
  success: Scalars['Boolean']['output'];
};

export type Region = {
  __typename?: 'Region';
  constellationCount: Scalars['Int']['output'];
  constellations: Array<Constellation>;
  description?: Maybe<Scalars['String']['output']>;
  id: Scalars['Int']['output'];
  name: Scalars['String']['output'];
  solarSystemCount: Scalars['Int']['output'];
  /**
   * Who holds the region, or null where nothing in it is held — 44 of the 114
   * regions, wormhole space among them.
   */
  sovereignty?: Maybe<SovereigntyHolder>;
};

/** Count of active sovereignty campaigns in a region. */
export type RegionCampaignCount = {
  __typename?: 'RegionCampaignCount';
  campaignCount: Scalars['Int']['output'];
  regionId: Scalars['Int']['output'];
  regionName?: Maybe<Scalars['String']['output']>;
};

export type RegionFilter = {
  limit?: InputMaybe<Scalars['Int']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  orderBy?: InputMaybe<RegionOrderBy>;
  page?: InputMaybe<Scalars['Int']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
};

export enum RegionOrderBy {
  NameAsc = 'nameAsc',
  NameDesc = 'nameDesc'
}

export type RegionsResponse = {
  __typename?: 'RegionsResponse';
  items: Array<Region>;
  pageInfo: PageInfo;
};

export type Session = {
  __typename?: 'Session';
  createdAt: Scalars['String']['output'];
  /** Whether this is the session of the cookie carrying this request */
  current: Scalars['Boolean']['output'];
  expiresAt: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  ip?: Maybe<Scalars['String']['output']>;
  lastSeenAt: Scalars['String']['output'];
  userAgent?: Maybe<Scalars['String']['output']>;
};

/**
 * A ship tier for the killmail filter, by the type's meta group: TECH2 is 2,
 * TECH3 is 14, FACTION is 3 and 4 (Storyline and Faction/Navy/Fleet), the
 * groups the ship tier badge draws.
 */
export enum ShipTierFilter {
  Faction = 'FACTION',
  Tech2 = 'TECH2',
  Tech3 = 'TECH3'
}

export type ShipTopKill = {
  __typename?: 'ShipTopKill';
  killCount: Scalars['Int']['output'];
  shipType: Type;
};

/** A group of slots with total slot count from dogma attributes */
export type SlotGroup = {
  __typename?: 'SlotGroup';
  slots: Array<FittingSlot>;
  totalSlots: Scalars['Int']['output'];
};

export type SolarSystem = {
  __typename?: 'SolarSystem';
  constellation?: Maybe<Constellation>;
  counts: SolarSystemCounts;
  id: Scalars['Int']['output'];
  latestActivity?: Maybe<SystemActivity>;
  name: Scalars['String']['output'];
  planets: Array<Planet>;
  position?: Maybe<Position>;
  securityStatus?: Maybe<Scalars['Float']['output']>;
  security_class?: Maybe<Scalars['String']['output']>;
  /** Unnamed until step 3 runs; null when star_id is empty. */
  star?: Maybe<Star>;
  star_id?: Maybe<Scalars['Int']['output']>;
  stargates: Array<Stargate>;
  stations: Array<Station>;
};

export type SolarSystemCounts = {
  __typename?: 'SolarSystemCounts';
  asteroidBelts: Scalars['Int']['output'];
  moons: Scalars['Int']['output'];
  planets: Scalars['Int']['output'];
  sovereigntyStructures: Scalars['Int']['output'];
  stargates: Scalars['Int']['output'];
  stations: Scalars['Int']['output'];
};

export type SolarSystemFilter = {
  constellation_id?: InputMaybe<Scalars['Int']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  orderBy?: InputMaybe<SolarSystemOrderBy>;
  page?: InputMaybe<Scalars['Int']['input']>;
  region_id?: InputMaybe<Scalars['Int']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  securityStatusMax?: InputMaybe<Scalars['Float']['input']>;
  securityStatusMin?: InputMaybe<Scalars['Float']['input']>;
};

export enum SolarSystemOrderBy {
  NameAsc = 'nameAsc',
  NameDesc = 'nameDesc',
  NpcKillsAsc = 'npcKillsAsc',
  NpcKillsDesc = 'npcKillsDesc',
  PodKillsAsc = 'podKillsAsc',
  PodKillsDesc = 'podKillsDesc',
  SecurityStatusAsc = 'securityStatusAsc',
  SecurityStatusDesc = 'securityStatusDesc',
  ShipKillsAsc = 'shipKillsAsc',
  ShipKillsDesc = 'shipKillsDesc'
}

export type SolarSystemStats = {
  __typename?: 'SolarSystemStats';
  /** The UTC hour with the most kills over the last 7 days (0-23). */
  busiestHourUtc?: Maybe<Scalars['Int']['output']>;
  iskDestroyed7d: Scalars['Float']['output'];
  kills7d: Scalars['Int']['output'];
  kills24h: Scalars['Int']['output'];
  lastKillTime?: Maybe<Scalars['String']['output']>;
  systemId: Scalars['Int']['output'];
  totalIskDestroyed: Scalars['Float']['output'];
  totalKills: Scalars['Int']['output'];
};

export type SolarSystemsResponse = {
  __typename?: 'SolarSystemsResponse';
  items: Array<SolarSystem>;
  pageInfo: PageInfo;
};

/** A real-time sovereignty alert pushed over SSE when a worker detects an event. */
export type SovereigntyAlert = {
  __typename?: 'SovereigntyAlert';
  /** The salient alliance for the event (defender, or new owner). */
  allianceId?: Maybe<Scalars['Int']['output']>;
  allianceName?: Maybe<Scalars['String']['output']>;
  allianceTicker?: Maybe<Scalars['String']['output']>;
  /** Set for territory_change: captured / lost / transferred / faction_change. */
  changeType?: Maybe<Scalars['String']['output']>;
  /** Human-readable summary, e.g. 'New IHub campaign in EH2I-P (Perrigen Falls)'. */
  message: Scalars['String']['output'];
  /** Set for campaign_ended: defender_won / attacker_won / abandoned. */
  outcome?: Maybe<Scalars['String']['output']>;
  regionName?: Maybe<Scalars['String']['output']>;
  solarSystemId: Scalars['Int']['output'];
  solarSystemName?: Maybe<Scalars['String']['output']>;
  timestamp: Scalars['String']['output'];
  /** campaign_started | campaign_ended | territory_change */
  type: Scalars['String']['output'];
};

/** An active sovereignty campaign (contested TCU / IHub / station). */
export type SovereigntyCampaign = {
  __typename?: 'SovereigntyCampaign';
  /** ISK lost by the attacker/third-party side. */
  attackerIskLost: Scalars['Float']['output'];
  attackerShipsLost: Scalars['Int']['output'];
  attackersScore?: Maybe<Scalars['Float']['output']>;
  campaignId: Scalars['Int']['output'];
  constellationId: Scalars['Int']['output'];
  defenderId?: Maybe<Scalars['Int']['output']>;
  /** ISK lost by the defender side (victim alliance == defender). */
  defenderIskLost: Scalars['Float']['output'];
  defenderName?: Maybe<Scalars['String']['output']>;
  defenderScore?: Maybe<Scalars['Float']['output']>;
  defenderShipsLost: Scalars['Int']['output'];
  defenderTicker?: Maybe<Scalars['String']['output']>;
  /** Hours from start to end; null while active. */
  durationHours?: Maybe<Scalars['Float']['output']>;
  /** Set once the campaign resolves and leaves ESI; null while active. */
  endTime?: Maybe<Scalars['String']['output']>;
  eventType: Scalars['String']['output'];
  /** ISK destroyed in this campaign's war zone. */
  iskDestroyed: Scalars['Float']['output'];
  /** defender_won / attacker_won / abandoned; null while active or unresolved. */
  outcome?: Maybe<Scalars['String']['output']>;
  /** Alliances contesting this campaign (attackers and/or defender) with their score. */
  participants: Array<CampaignParticipant>;
  regionId?: Maybe<Scalars['Int']['output']>;
  regionName?: Maybe<Scalars['String']['output']>;
  solarSystemId: Scalars['Int']['output'];
  solarSystemName?: Maybe<Scalars['String']['output']>;
  startTime: Scalars['String']['output'];
  structureId: Scalars['String']['output'];
  /** When the campaign worker last wrote this row. The map reads the newest one to say how fresh its timers are. */
  updatedAt: Scalars['String']['output'];
  /** Killmails correlated to this campaign (0 until fighting happens in its window). */
  warKills: Scalars['Int']['output'];
};

/** A page of resolved (ended) sovereignty campaigns. */
export type SovereigntyCampaignHistoryPage = {
  __typename?: 'SovereigntyCampaignHistoryPage';
  items: Array<SovereigntyCampaign>;
  totalCount: Scalars['Int']['output'];
};

/**
 * Who holds a region or a constellation. EVE tracks sovereignty per solar
 * system, so this is the owner of the most of its systems, and `systemCount`
 * says how thin or wide that majority is — read the two together, never the
 * name alone.
 *
 * A constellation is usually undivided: 739 of the 784 held ones have a single
 * owner throughout, and none mixes a faction with an alliance. A region is not.
 * 31 of the 70 held regions have more than one owner, 4 of them across both
 * kinds, and the leader averages 82% of the region's held systems but drops to
 * 20% at the thinnest. Providence, for one, is reported to its largest holder
 * on 24 of its 84 systems.
 */
export type SovereigntyHolder = {
  __typename?: 'SovereigntyHolder';
  /** The alliance's ticker; null for a faction. */
  allianceTicker?: Maybe<Scalars['String']['output']>;
  ownerId: Scalars['Int']['output'];
  ownerName?: Maybe<Scalars['String']['output']>;
  ownerType: SovereigntyOwnerType;
  /** How many of the systems below it this owner holds. */
  systemCount: Scalars['Int']['output'];
};

/** Distribution of resolved campaign outcomes. */
export type SovereigntyOutcomeStats = {
  __typename?: 'SovereigntyOutcomeStats';
  abandoned: Scalars['Int']['output'];
  attackerWon: Scalars['Int']['output'];
  defenderWon: Scalars['Int']['output'];
  totalResolved: Scalars['Int']['output'];
};

/** High-level summary of the current sovereignty state. */
export type SovereigntyOverview = {
  __typename?: 'SovereigntyOverview';
  activeCampaigns: Scalars['Int']['output'];
  /** Total ISK destroyed across all active sovereignty campaigns. */
  iskDestroyed: Scalars['Float']['output'];
  ownedSystems: Scalars['Int']['output'];
  trackedAlliances: Scalars['Int']['output'];
  trackedStructures: Scalars['Int']['output'];
  /** Total killmails correlated to active sovereignty campaigns. */
  warKills: Scalars['Int']['output'];
};

/** FACTION in NPC space, ALLIANCE in sovereign space. */
export enum SovereigntyOwnerType {
  Alliance = 'ALLIANCE',
  Faction = 'FACTION'
}

/** A tracked sovereignty structure (IHub or TCU) with ownership and timer info. */
export type SovereigntyStructureInfo = {
  __typename?: 'SovereigntyStructureInfo';
  allianceId: Scalars['Int']['output'];
  allianceName?: Maybe<Scalars['String']['output']>;
  allianceTicker?: Maybe<Scalars['String']['output']>;
  firstSeen: Scalars['String']['output'];
  lastSeen: Scalars['String']['output'];
  /** Vulnerability occupancy level (ADM proxy), 1.0..6.0, if reported by ESI. */
  occupancyLevel?: Maybe<Scalars['Float']['output']>;
  regionId?: Maybe<Scalars['Int']['output']>;
  regionName?: Maybe<Scalars['String']['output']>;
  solarSystemId: Scalars['Int']['output'];
  solarSystemName?: Maybe<Scalars['String']['output']>;
  structureId: Scalars['String']['output'];
  structureTypeId: Scalars['Int']['output'];
  structureTypeName: Scalars['String']['output'];
  vulnerableEndTime?: Maybe<Scalars['String']['output']>;
  vulnerableStartTime?: Maybe<Scalars['String']['output']>;
};

export type StandaloneWorkerStatus = {
  __typename?: 'StandaloneWorkerStatus';
  /** Description of what this worker does */
  description: Scalars['String']['output'];
  /** Name of the worker */
  name: Scalars['String']['output'];
  /** Process ID if running */
  pid?: Maybe<Scalars['Int']['output']>;
  /** Is the worker currently running */
  running: Scalars['Boolean']['output'];
};

export type Star = {
  __typename?: 'Star';
  /** Years. */
  age?: Maybe<Scalars['Float']['output']>;
  id: Scalars['Int']['output'];
  luminosity?: Maybe<Scalars['Float']['output']>;
  name?: Maybe<Scalars['String']['output']>;
  /** Metres. */
  radius?: Maybe<Scalars['Float']['output']>;
  solarSystem?: Maybe<SolarSystem>;
  /** E.g. "M2 V". */
  spectralClass?: Maybe<Scalars['String']['output']>;
  /** Kelvin. */
  temperature?: Maybe<Scalars['Int']['output']>;
  type?: Maybe<Type>;
  typeId?: Maybe<Scalars['Int']['output']>;
};

/** A stargate in the system. Mirrors ESI's stargates[] array, with its ends resolved. */
export type Stargate = {
  __typename?: 'Stargate';
  destination?: Maybe<StargateDestination>;
  id: Scalars['Int']['output'];
  name?: Maybe<Scalars['String']['output']>;
  position?: Maybe<Position>;
  solarSystem?: Maybe<SolarSystem>;
  type?: Maybe<Type>;
  typeId?: Maybe<Scalars['Int']['output']>;
};

/**
 * The destination object from ESI's stargate response.
 * The raw IDs are null until step 3 runs; the objects are also null when the
 * matching row is not in the database.
 */
export type StargateDestination = {
  __typename?: 'StargateDestination';
  destinationStargateId?: Maybe<Scalars['Int']['output']>;
  destinationSystemId?: Maybe<Scalars['Int']['output']>;
  /** The stargate at the far end; its own destination points back to this system. */
  stargate?: Maybe<Stargate>;
  /** The system at the far end. */
  system?: Maybe<SolarSystem>;
};

export type StartAllianceSyncInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type StartAllianceSyncPayload = {
  __typename?: 'StartAllianceSyncPayload';
  clientMutationId?: Maybe<Scalars['String']['output']>;
  message?: Maybe<Scalars['String']['output']>;
  success: Scalars['Boolean']['output'];
};

export type StartCategorySyncInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type StartCategorySyncPayload = {
  __typename?: 'StartCategorySyncPayload';
  clientMutationId?: Maybe<Scalars['String']['output']>;
  message?: Maybe<Scalars['String']['output']>;
  success: Scalars['Boolean']['output'];
};

export type StartConstellationSyncInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type StartConstellationSyncPayload = {
  __typename?: 'StartConstellationSyncPayload';
  clientMutationId?: Maybe<Scalars['String']['output']>;
  message?: Maybe<Scalars['String']['output']>;
  success: Scalars['Boolean']['output'];
};

export type StartDogmaAttributeSyncInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type StartDogmaAttributeSyncPayload = {
  __typename?: 'StartDogmaAttributeSyncPayload';
  clientMutationId?: Maybe<Scalars['String']['output']>;
  message?: Maybe<Scalars['String']['output']>;
  success: Scalars['Boolean']['output'];
};

export type StartDogmaEffectSyncInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type StartDogmaEffectSyncPayload = {
  __typename?: 'StartDogmaEffectSyncPayload';
  clientMutationId?: Maybe<Scalars['String']['output']>;
  message?: Maybe<Scalars['String']['output']>;
  success: Scalars['Boolean']['output'];
};

export type StartItemGroupSyncInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type StartItemGroupSyncPayload = {
  __typename?: 'StartItemGroupSyncPayload';
  clientMutationId?: Maybe<Scalars['String']['output']>;
  message?: Maybe<Scalars['String']['output']>;
  success: Scalars['Boolean']['output'];
};

export type StartRegionSyncInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type StartRegionSyncPayload = {
  __typename?: 'StartRegionSyncPayload';
  clientMutationId?: Maybe<Scalars['String']['output']>;
  message?: Maybe<Scalars['String']['output']>;
  success: Scalars['Boolean']['output'];
};

export type StartTypeDogmaSyncInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  typeIds?: InputMaybe<Array<Scalars['Int']['input']>>;
};

export type StartTypeDogmaSyncPayload = {
  __typename?: 'StartTypeDogmaSyncPayload';
  clientMutationId?: Maybe<Scalars['String']['output']>;
  message?: Maybe<Scalars['String']['output']>;
  queuedCount?: Maybe<Scalars['Int']['output']>;
  success: Scalars['Boolean']['output'];
};

export type StartTypeSyncInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type StartTypeSyncPayload = {
  __typename?: 'StartTypeSyncPayload';
  clientMutationId?: Maybe<Scalars['String']['output']>;
  message?: Maybe<Scalars['String']['output']>;
  success: Scalars['Boolean']['output'];
};

export type Station = {
  __typename?: 'Station';
  id: Scalars['Int']['output'];
  maxDockableShipVolume?: Maybe<Scalars['Float']['output']>;
  name?: Maybe<Scalars['String']['output']>;
  /** Office rental cost in ISK. */
  officeRentalCost?: Maybe<Scalars['Float']['output']>;
  ownerCorporation?: Maybe<Corporation>;
  ownerCorporationId?: Maybe<Scalars['Int']['output']>;
  position?: Maybe<Position>;
  raceId?: Maybe<Scalars['Int']['output']>;
  reprocessingEfficiency?: Maybe<Scalars['Float']['output']>;
  /** The station's cut of reprocessing; 0.05 = 5%. */
  reprocessingStationsTake?: Maybe<Scalars['Float']['output']>;
  services: Array<Scalars['String']['output']>;
  solarSystem?: Maybe<SolarSystem>;
  type?: Maybe<Type>;
  typeId?: Maybe<Scalars['Int']['output']>;
};

export type Subscription = {
  __typename?: 'Subscription';
  _empty?: Maybe<Scalars['String']['output']>;
  activeUsersUpdates: ActiveUsersPayload;
  /**
   * Subscribe to new killmails as they are added to the database
   * Emits a new event whenever a killmail is saved
   */
  newKillmail: Killmail;
  /** Live sovereignty alerts (new/ended campaigns, territory changes). */
  sovereigntyAlert: SovereigntyAlert;
  /**
   * Subscribe to real-time worker status updates
   * Emits updates every 5 seconds
   */
  workerStatusUpdates: WorkerStatus;
};

export type SyncMyKillmailsInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
};

export type SyncMyKillmailsPayload = {
  __typename?: 'SyncMyKillmailsPayload';
  clientMutationId?: Maybe<Scalars['String']['output']>;
  message: Scalars['String']['output'];
  success: Scalars['Boolean']['output'];
  syncedCount: Scalars['Int']['output'];
};

export type SystemActivity = {
  __typename?: 'SystemActivity';
  id: Scalars['Int']['output'];
  npc_kills: Scalars['Int']['output'];
  pod_kills: Scalars['Int']['output'];
  ship_jumps?: Maybe<Scalars['Int']['output']>;
  ship_kills: Scalars['Int']['output'];
  solar_system?: Maybe<SolarSystem>;
  system_id: Scalars['Int']['output'];
  timestamp: Scalars['String']['output'];
};

export type SystemActivityFilter = {
  hours?: InputMaybe<Scalars['Int']['input']>;
  system_id: Scalars['Int']['input'];
};

export type SystemActivityStats = {
  __typename?: 'SystemActivityStats';
  latest_npc_kills?: Maybe<Scalars['Int']['output']>;
  latest_pod_kills?: Maybe<Scalars['Int']['output']>;
  latest_ship_kills?: Maybe<Scalars['Int']['output']>;
  latest_timestamp?: Maybe<Scalars['String']['output']>;
  system_id: Scalars['Int']['output'];
  system_name: Scalars['String']['output'];
  total_kills: Scalars['Int']['output'];
};

/** A logged change of sovereignty ownership for a system. */
export type TerritoryChange = {
  __typename?: 'TerritoryChange';
  changeType: Scalars['String']['output'];
  detectedAt: Scalars['String']['output'];
  id: Scalars['String']['output'];
  newOwnerId?: Maybe<Scalars['Int']['output']>;
  newOwnerName?: Maybe<Scalars['String']['output']>;
  previousOwnerId?: Maybe<Scalars['Int']['output']>;
  previousOwnerName?: Maybe<Scalars['String']['output']>;
  solarSystemId: Scalars['Int']['output'];
  solarSystemName?: Maybe<Scalars['String']['output']>;
};

export type TopAlliance = {
  __typename?: 'TopAlliance';
  alliance?: Maybe<Alliance>;
  killCount: Scalars['Int']['output'];
  rank: Scalars['Int']['output'];
};

export type TopCorporation = {
  __typename?: 'TopCorporation';
  corporation?: Maybe<Corporation>;
  killCount: Scalars['Int']['output'];
  rank: Scalars['Int']['output'];
};

export type TopFaction = {
  __typename?: 'TopFaction';
  faction?: Maybe<Faction>;
  killCount: Scalars['Int']['output'];
  rank: Scalars['Int']['output'];
};

export type TopFilter = {
  /**
   * Anchors the period. YYYY-MM-DD for TODAY, any day of the target week for
   * WEEK (rounded back to its Monday), YYYY-MM for MONTH. Ignored by the rolling
   * windows LAST_7_DAYS and LAST_90_DAYS. Empty means today / this week / this month.
   */
  anchor?: InputMaybe<Scalars['String']['input']>;
  constellationId?: InputMaybe<Scalars['Int']['input']>;
  /** Max 100; default 100 */
  limit?: InputMaybe<Scalars['Int']['input']>;
  /** Defaults to LAST_7_DAYS. */
  period?: InputMaybe<LeaderboardPeriod>;
  regionId?: InputMaybe<Scalars['Int']['input']>;
  systemId?: InputMaybe<Scalars['Int']['input']>;
};

export type TopPilot = {
  __typename?: 'TopPilot';
  character?: Maybe<Character>;
  killCount: Scalars['Int']['output'];
  rank: Scalars['Int']['output'];
};

export type TopRegion = {
  __typename?: 'TopRegion';
  killCount: Scalars['Int']['output'];
  rank: Scalars['Int']['output'];
  region?: Maybe<Region>;
};

export type TopShip = {
  __typename?: 'TopShip';
  killCount: Scalars['Int']['output'];
  rank: Scalars['Int']['output'];
  shipType?: Maybe<Type>;
};

export type TopSystem = {
  __typename?: 'TopSystem';
  killCount: Scalars['Int']['output'];
  rank: Scalars['Int']['output'];
  solarSystem?: Maybe<SolarSystem>;
};

export enum TopTargetFilter {
  AllTime = 'ALL_TIME',
  Last_7Days = 'LAST_7_DAYS',
  Last_90Days = 'LAST_90_DAYS',
  Today = 'TODAY'
}

export type TrackedAlliance = {
  __typename?: 'TrackedAlliance';
  alliance: Alliance;
  automatic: Scalars['Boolean']['output'];
};

export type TrackedCharacter = {
  __typename?: 'TrackedCharacter';
  automatic: Scalars['Boolean']['output'];
  character: Character;
};

export type TrackedCorporation = {
  __typename?: 'TrackedCorporation';
  automatic: Scalars['Boolean']['output'];
  corporation: Corporation;
};

export enum TrackedEntityType {
  Alliance = 'ALLIANCE',
  Character = 'CHARACTER',
  Corporation = 'CORPORATION'
}

export type Tracker = {
  __typename?: 'Tracker';
  alliances: Array<TrackedAlliance>;
  characters: Array<TrackedCharacter>;
  corporations: Array<TrackedCorporation>;
};

export type Type = {
  __typename?: 'Type';
  capacity?: Maybe<Scalars['Float']['output']>;
  created_at: Scalars['String']['output'];
  description?: Maybe<Scalars['String']['output']>;
  dogmaAttributes: Array<TypeDogmaAttribute>;
  dogmaEffects: Array<TypeDogmaEffect>;
  group?: Maybe<ItemGroup>;
  icon_id?: Maybe<Scalars['Int']['output']>;
  id: Scalars['Int']['output'];
  /** Jita market price (cached, updates every 4 hours) */
  jitaPrice?: Maybe<JitaPrice>;
  mass?: Maybe<Scalars['Float']['output']>;
  /**
   * The type's meta group: 1 Tech I, 2 Tech II, 3 Storyline, 4 Faction,
   * 5 Officer, 6 Deadspace, 14 Tech III, and so on. From CCP's Static Data
   * Export rather than ESI, which does not carry it; null for a type with none,
   * or one added since `yarn sde:meta-groups` last ran.
   */
  metaGroupId?: Maybe<Scalars['Int']['output']>;
  name: Scalars['String']['output'];
  published: Scalars['Boolean']['output'];
  updated_at: Scalars['String']['output'];
  volume?: Maybe<Scalars['Float']['output']>;
};


export type TypeDogmaAttributesArgs = {
  ids?: InputMaybe<Array<Scalars['Int']['input']>>;
};


export type TypeDogmaEffectsArgs = {
  ids?: InputMaybe<Array<Scalars['Int']['input']>>;
};

export type TypeDogmaAttribute = {
  __typename?: 'TypeDogmaAttribute';
  attribute: DogmaAttribute;
  attribute_id: Scalars['Int']['output'];
  type_id: Scalars['Int']['output'];
  value: Scalars['Float']['output'];
};

export type TypeDogmaEffect = {
  __typename?: 'TypeDogmaEffect';
  effect: DogmaEffect;
  effect_id: Scalars['Int']['output'];
  is_default: Scalars['Boolean']['output'];
  type_id: Scalars['Int']['output'];
};

export type TypeFilter = {
  categoryList?: InputMaybe<Array<Scalars['Int']['input']>>;
  groupList?: InputMaybe<Array<Scalars['Int']['input']>>;
  group_id?: InputMaybe<Scalars['Int']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  name?: InputMaybe<Scalars['String']['input']>;
  page?: InputMaybe<Scalars['Int']['input']>;
  published?: InputMaybe<Scalars['Boolean']['input']>;
};

export type TypesResponse = {
  __typename?: 'TypesResponse';
  items: Array<Type>;
  pageInfo: PageInfo;
};

export type UpdateUserInput = {
  clientMutationId?: InputMaybe<Scalars['String']['input']>;
  email?: InputMaybe<Scalars['String']['input']>;
  id: Scalars['ID']['input'];
  name?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateUserPayload = {
  __typename?: 'UpdateUserPayload';
  clientMutationId?: Maybe<Scalars['String']['output']>;
  user?: Maybe<User>;
};

export type User = {
  __typename?: 'User';
  createdAt: Scalars['String']['output'];
  email: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  name: Scalars['String']['output'];
};

export type Victim = {
  __typename?: 'Victim';
  alliance?: Maybe<Alliance>;
  character?: Maybe<Character>;
  corporation?: Maybe<Corporation>;
  damageTaken: Scalars['Int']['output'];
  factionId?: Maybe<Scalars['Int']['output']>;
  position?: Maybe<Position>;
  shipType: Type;
  /**
   * The hull's ISK value on the killmail's UTC day (kill_date_prices); a
   * capsule is a flat 10000.
   */
  shipUnitPrice: Scalars['Float']['output'];
};

export type WorkerStatus = {
  __typename?: 'WorkerStatus';
  /** Database size in megabytes (MB) */
  databaseSizeMB: Scalars['Float']['output'];
  /** Overall system health */
  healthy: Scalars['Boolean']['output'];
  /** Status of individual queues (RabbitMQ-based workers) */
  queues: Array<QueueStatus>;
  /** Redis server metrics */
  redis?: Maybe<RedisMetrics>;
  /** Status of standalone workers (non-RabbitMQ) */
  standaloneWorkers: Array<StandaloneWorkerStatus>;
  /** Timestamp of the status check */
  timestamp: Scalars['String']['output'];
};

export type AllianceQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type AllianceQuery = { __typename?: 'Query', alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string, date_founded: string, memberCount: number, corporationCount: number, sovereigntySystemCount: number, metrics?: { __typename?: 'AllianceMetrics', memberCountDelta7d?: number | null, corporationCountDelta7d?: number | null, memberCountGrowthRate7d?: number | null, corporationCountGrowthRate7d?: number | null } | null, executor?: { __typename?: 'Corporation', id: number, name: string } | null, createdByCorporation?: { __typename?: 'Corporation', id: number, name: string } | null, createdBy?: { __typename?: 'Character', id: number, name: string } | null } | null };

export type AllianceGrowthQueryVariables = Exact<{
  id: Scalars['Int']['input'];
  days?: InputMaybe<Scalars['Int']['input']>;
}>;


export type AllianceGrowthQuery = { __typename?: 'Query', alliance?: { __typename?: 'Alliance', id: number, snapshots: Array<{ __typename?: 'AllianceSnapshot', date: string, memberCount: number, corporationCount: number }> } | null };

export type AllianceCorporationsQueryVariables = Exact<{
  filter?: InputMaybe<CorporationFilter>;
}>;


export type AllianceCorporationsQuery = { __typename?: 'Query', corporations: { __typename?: 'CorporationsResponse', items: Array<{ __typename?: 'Corporation', id: number, name: string, ticker: string, member_count: number, ceo?: { __typename?: 'Character', id: number, name: string } | null }>, pageInfo: { __typename?: 'PageInfo', currentPage: number, totalPages: number, totalCount: number, hasNextPage: boolean, hasPreviousPage: boolean } } };

export type AllianceKillmailsQueryVariables = Exact<{
  filter?: InputMaybe<KillmailFilter>;
}>;


export type AllianceKillmailsQuery = { __typename?: 'Query', killmails: { __typename?: 'KillmailsResponse', items: Array<{ __typename?: 'Killmail', id: string, killmailTime: string, totalValue?: number | null, attackerCount: number, solo: boolean, npc: boolean, isWarRelated: boolean, victim?: { __typename?: 'Victim', damageTaken: number, character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null, shipType: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, group?: { __typename?: 'ItemGroup', name: string } | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } } | null, finalBlow?: { __typename?: 'Attacker', character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null } | null, attackers: Array<{ __typename?: 'Attacker', character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null }>, solarSystem: { __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null, constellation?: { __typename?: 'Constellation', id: number, name: string, region?: { __typename?: 'Region', id: number, name: string } | null } | null } }>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, hasPreviousPage: boolean, currentPage: number, totalPages: number, totalCount: number } } };

export type AllianceTopAllianceTargetsQueryVariables = Exact<{
  allianceId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type AllianceTopAllianceTargetsQuery = { __typename?: 'Query', allianceTopAllianceTargets: Array<{ __typename?: 'AllianceTopTarget', killCount: number, alliance: { __typename?: 'Alliance', id: number, name: string, ticker: string } }> };

export type AllianceTopCorporationTargetsQueryVariables = Exact<{
  allianceId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type AllianceTopCorporationTargetsQuery = { __typename?: 'Query', allianceTopCorporationTargets: Array<{ __typename?: 'CorporationTopTarget', killCount: number, corporation: { __typename?: 'Corporation', id: number, name: string, ticker: string } }> };

export type AllianceTopShipTargetsQueryVariables = Exact<{
  allianceId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type AllianceTopShipTargetsQuery = { __typename?: 'Query', allianceTopShipTargets: Array<{ __typename?: 'ShipTopKill', killCount: number, shipType: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } }> };

export type AllianceTopShipsQueryVariables = Exact<{
  allianceId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type AllianceTopShipsQuery = { __typename?: 'Query', allianceTopShips: Array<{ __typename?: 'ShipTopKill', killCount: number, shipType: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } }> };

export type AllianceTopCharactersQueryVariables = Exact<{
  allianceId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type AllianceTopCharactersQuery = { __typename?: 'Query', allianceTopCharacters: Array<{ __typename?: 'CharacterTopTarget', killCount: number, character: { __typename?: 'Character', id: number, name: string, securityStatus?: number | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null } }> };

export type AlliancesQueryVariables = Exact<{
  filter?: InputMaybe<AllianceFilter>;
}>;


export type AlliancesQuery = { __typename?: 'Query', alliances: { __typename?: 'AlliancesResponse', items: Array<{ __typename?: 'Alliance', id: number, name: string, ticker: string, date_founded: string, memberCount: number, corporationCount: number, sovereigntySystemCount: number, metrics?: { __typename?: 'AllianceMetrics', memberCountDelta7d?: number | null, corporationCountDelta7d?: number | null, memberCountGrowthRate7d?: number | null } | null }>, pageInfo: { __typename?: 'PageInfo', currentPage: number, totalPages: number, totalCount: number, hasNextPage: boolean, hasPreviousPage: boolean } } };

export type ActiveUsersUpdatesSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type ActiveUsersUpdatesSubscription = { __typename?: 'Subscription', activeUsersUpdates: { __typename?: 'ActiveUsersPayload', count: number, timestamp: string } };

export type ActiveUsersCountQueryVariables = Exact<{ [key: string]: never; }>;


export type ActiveUsersCountQuery = { __typename?: 'Query', activeUsersCount: number };

export type LoginMutationVariables = Exact<{
  returnTo?: InputMaybe<Scalars['String']['input']>;
}>;


export type LoginMutation = { __typename?: 'Mutation', login: { __typename?: 'AuthUrl', url: string, state: string } };

export type RefreshSessionMutationVariables = Exact<{ [key: string]: never; }>;


export type RefreshSessionMutation = { __typename?: 'Mutation', refreshSession: { __typename?: 'AuthPayload', accessToken: string, expiresIn: number, user: { __typename?: 'User', id: string, name: string, email: string, createdAt: string } } };

export type LogoutMutationVariables = Exact<{ [key: string]: never; }>;


export type LogoutMutation = { __typename?: 'Mutation', logout: boolean };

export type MySessionsQueryVariables = Exact<{ [key: string]: never; }>;


export type MySessionsQuery = { __typename?: 'Query', mySessions: Array<{ __typename?: 'Session', id: string, createdAt: string, lastSeenAt: string, expiresAt: string, userAgent?: string | null, ip?: string | null, current: boolean }> };

export type RevokeSessionMutationVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type RevokeSessionMutation = { __typename?: 'Mutation', revokeSession: boolean };

export type BattleReportQueryVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type BattleReportQuery = { __typename?: 'Query', battleReport?: { __typename?: 'BattleReport', id: string, createdAt: string, teams: Array<Array<string>>, canEdit: boolean, views: number, ranges: Array<{ __typename?: 'BattleReportRange', start: string, end: string, killCount: number, pilotCount: number, iskLost: number, firstKillAt?: string | null, lastKillAt?: string | null, solarSystem: { __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null, constellation?: { __typename?: 'Constellation', region?: { __typename?: 'Region', id: number, name: string } | null } | null } }>, summary: { __typename?: 'BattleReportSummary', killCount: number, pilotCount: number, iskLost: number, firstKillAt?: string | null, lastKillAt?: string | null }, creator?: { __typename?: 'BattleReportCreator', characterId: number, name: string } | null, units: Array<{ __typename?: 'BattleReportUnit', key: string, pilots: number, iskLost: number, shipsLost: number, damageDealt: number, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string } | null, character?: { __typename?: 'Character', id: number, name: string } | null }>, pilots: Array<{ __typename?: 'BattleReportPilot', characterId: number, unitKey: string, corporationId: number, character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null, ships: Array<{ __typename?: 'BattleReportPilotShip', damageDealt: number, kills: number, lossValue?: number | null, lossKillmailId?: number | null, damageTaken?: number | null, shipType?: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } | null }> }>, ships: Array<{ __typename?: 'BattleReportShip', unitKey: string, pilots: number, lost: number, iskLost: number, shipType?: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, group?: { __typename?: 'ItemGroup', id: number, name: string } | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } | null }>, losses: Array<{ __typename?: 'BattleReportLoss', killmailId: number, time: string, unitKey: string, attackerUnitKeys: Array<string>, corporationId: number, value: number, damageTaken: number, character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null, shipType?: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, group?: { __typename?: 'ItemGroup', id: number, name: string } | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } | null, solarSystem: { __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null } }> } | null };

export type CreateBattleReportMutationVariables = Exact<{
  ranges: Array<BattleReportRangeInput> | BattleReportRangeInput;
}>;


export type CreateBattleReportMutation = { __typename?: 'Mutation', createBattleReport: { __typename?: 'BattleReport', id: string } };

export type BattleReportsQueryVariables = Exact<{
  page?: InputMaybe<Scalars['Int']['input']>;
}>;


export type BattleReportsQuery = { __typename?: 'Query', battleReports: { __typename?: 'BattleReportList', items: Array<{ __typename?: 'BattleReportListItem', id: string, createdAt: string, start: string, end: string, kills?: number | null, pilots?: number | null, iskDestroyed?: number | null, views: number, solarSystems: Array<{ __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null, constellation?: { __typename?: 'Constellation', region?: { __typename?: 'Region', id: number, name: string } | null } | null }>, teams: Array<Array<{ __typename?: 'BattleReportTeamUnit', key: string, ships: Array<{ __typename?: 'BattleReportUnitShip', count: number, shipType?: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } | null }>, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string } | null, character?: { __typename?: 'Character', id: number, name: string } | null }>> }>, pageInfo: { __typename?: 'PageInfo', currentPage: number, totalPages: number, totalCount: number, hasNextPage: boolean, hasPreviousPage: boolean } } };

export type BattleReportTeamUnitFieldsFragment = { __typename?: 'BattleReportTeamUnit', key: string, ships: Array<{ __typename?: 'BattleReportUnitShip', count: number, shipType?: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } | null }>, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string } | null, character?: { __typename?: 'Character', id: number, name: string } | null };

export type RecordBattleReportViewMutationVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type RecordBattleReportViewMutation = { __typename?: 'Mutation', recordBattleReportView: boolean };

export type UpdateBattleReportMutationVariables = Exact<{
  id: Scalars['ID']['input'];
  ranges: Array<BattleReportRangeInput> | BattleReportRangeInput;
  teams?: InputMaybe<Array<Array<Scalars['String']['input']> | Scalars['String']['input']> | Array<Scalars['String']['input']> | Scalars['String']['input']>;
}>;


export type UpdateBattleReportMutation = { __typename?: 'Mutation', updateBattleReport: { __typename?: 'BattleReport', id: string, teams: Array<Array<string>> } };

export type DeleteBattleReportMutationVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type DeleteBattleReportMutation = { __typename?: 'Mutation', deleteBattleReport: boolean };

export type BattleReportPreviewQueryVariables = Exact<{
  ranges: Array<BattleReportRangeInput> | BattleReportRangeInput;
}>;


export type BattleReportPreviewQuery = { __typename?: 'Query', battleReportPreview: { __typename?: 'BattleReportPreview', killCount: number, withinLimits: boolean, ranges: Array<{ __typename?: 'BattleReportPreviewRange', killCount: number, pilotCount?: number | null, iskLost?: number | null, firstKillAt?: string | null, lastKillAt?: string | null }> } };

export type CharacterQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type CharacterQuery = { __typename?: 'Query', character?: { __typename?: 'Character', id: number, name: string, birthday: string, securityStatus?: number | null, description?: string | null, title?: string | null, characterTitle?: string | null, achievementScore?: number | null, updatedAt?: string | null, corporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null } | null };

export type CharacterCorporationHistoryQueryVariables = Exact<{
  characterId: Scalars['Int']['input'];
}>;


export type CharacterCorporationHistoryQuery = { __typename?: 'Query', characterCorporationHistory: Array<{ __typename?: 'CharacterCorporationHistory', recordId: number, corporationId: number, startDate: string, endDate?: string | null, isDeleted: boolean, soloKills?: number | null, killLossTotals?: { __typename?: 'KillLossTotals', kills: number, losses: number } | null, iskTotals?: { __typename?: 'IskTotals', iskDestroyed: number, iskLost: number } | null, corporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string } | null }> };

export type CharacterFlagsQueryVariables = Exact<{
  characterId: Scalars['Int']['input'];
}>;


export type CharacterFlagsQuery = { __typename?: 'Query', characterFlags: Array<{ __typename?: 'IntelFlagCount', flag: IntelPilotFlag, count: number }> };

export type CharacterKillmailsQueryVariables = Exact<{
  filter?: InputMaybe<KillmailFilter>;
}>;


export type CharacterKillmailsQuery = { __typename?: 'Query', killmails: { __typename?: 'KillmailsResponse', items: Array<{ __typename?: 'Killmail', id: string, killmailTime: string, totalValue?: number | null, attackerCount: number, solo: boolean, npc: boolean, isWarRelated: boolean, victim?: { __typename?: 'Victim', damageTaken: number, character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null, shipType: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, group?: { __typename?: 'ItemGroup', name: string } | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } } | null, finalBlow?: { __typename?: 'Attacker', character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null } | null, attackers: Array<{ __typename?: 'Attacker', character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null }>, solarSystem: { __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null, constellation?: { __typename?: 'Constellation', id: number, name: string, region?: { __typename?: 'Region', id: number, name: string } | null } | null } }>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, hasPreviousPage: boolean, currentPage: number, totalPages: number, totalCount: number } } };

export type CharacterTopAllianceTargetsQueryVariables = Exact<{
  characterId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type CharacterTopAllianceTargetsQuery = { __typename?: 'Query', characterTopAllianceTargets: Array<{ __typename?: 'AllianceTopTarget', killCount: number, alliance: { __typename?: 'Alliance', id: number, name: string, ticker: string } }> };

export type CharacterTopCorporationTargetsQueryVariables = Exact<{
  characterId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type CharacterTopCorporationTargetsQuery = { __typename?: 'Query', characterTopCorporationTargets: Array<{ __typename?: 'CorporationTopTarget', killCount: number, corporation: { __typename?: 'Corporation', id: number, name: string, ticker: string } }> };

export type CharacterTopShipTargetsQueryVariables = Exact<{
  characterId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type CharacterTopShipTargetsQuery = { __typename?: 'Query', characterTopShipTargets: Array<{ __typename?: 'ShipTopKill', killCount: number, shipType: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } }> };

export type CharacterTopShipsQueryVariables = Exact<{
  characterId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type CharacterTopShipsQuery = { __typename?: 'Query', characterTopShips: Array<{ __typename?: 'ShipTopKill', killCount: number, shipType: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } }> };

export type CharactersQueryVariables = Exact<{
  filter?: InputMaybe<CharacterFilter>;
}>;


export type CharactersQuery = { __typename?: 'Query', characters: { __typename?: 'CharactersResponse', items: Array<{ __typename?: 'Character', id: number, name: string, securityStatus?: number | null, corporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null }>, pageInfo: { __typename?: 'PageInfo', currentPage: number, totalPages: number, totalCount: number, hasNextPage: boolean, hasPreviousPage: boolean } } };

export type ConflictHotspotsQueryVariables = Exact<{ [key: string]: never; }>;


export type ConflictHotspotsQuery = { __typename?: 'Query', conflictHotspots: Array<{ __typename?: 'ConflictHotspot', regionId: number, regionName?: string | null, activeCampaigns: number, warKills: number, iskDestroyed: number, intensityScore: number }> };

export type ConstellationsQueryVariables = Exact<{
  filter?: InputMaybe<ConstellationFilter>;
}>;


export type ConstellationsQuery = { __typename?: 'Query', constellations: { __typename?: 'ConstellationsResponse', items: Array<{ __typename?: 'Constellation', id: number, name: string, solarSystemCount: number }>, pageInfo: { __typename?: 'PageInfo', currentPage: number, totalPages: number, totalCount: number, hasNextPage: boolean, hasPreviousPage: boolean } } };

export type ConstellationQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type ConstellationQuery = { __typename?: 'Query', constellation?: { __typename?: 'Constellation', id: number, name: string, solarSystemCount: number, sovereignty?: { __typename?: 'SovereigntyHolder', ownerType: SovereigntyOwnerType, ownerId: number, ownerName?: string | null, allianceTicker?: string | null, systemCount: number } | null, region?: { __typename?: 'Region', id: number, name: string } | null, solarSystems: Array<{ __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null, security_class?: string | null, latestActivity?: { __typename?: 'SystemActivity', ship_kills: number, pod_kills: number, npc_kills: number, timestamp: string } | null }> } | null };

export type CorporationQueryVariables = Exact<{
  id: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type CorporationQuery = { __typename?: 'Query', corporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string, date_founded?: string | null, member_count: number, tax_rate: number, url?: string | null, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null, ceo?: { __typename?: 'Character', id: number, name: string } | null, creator?: { __typename?: 'Character', id: number, name: string } | null, metrics?: { __typename?: 'CorporationMetrics', memberCountDelta7d?: number | null, memberCountGrowthRate7d?: number | null } | null, topShipTargets: Array<{ __typename?: 'ShipTopKill', killCount: number, shipType: { __typename?: 'Type', id: number, name: string } }>, topAllianceTargets: Array<{ __typename?: 'AllianceTopTarget', killCount: number, alliance: { __typename?: 'Alliance', id: number, name: string, ticker: string } }>, topCorporationTargets: Array<{ __typename?: 'CorporationTopTarget', killCount: number, corporation: { __typename?: 'Corporation', id: number, name: string, ticker: string } }> } | null };

export type CorporationGrowthQueryVariables = Exact<{
  id: Scalars['Int']['input'];
  days?: InputMaybe<Scalars['Int']['input']>;
}>;


export type CorporationGrowthQuery = { __typename?: 'Query', corporation?: { __typename?: 'Corporation', id: number, snapshots: Array<{ __typename?: 'CorporationSnapshot', date: string, memberCount: number }> } | null };

export type CorporationCharactersQueryVariables = Exact<{
  filter?: InputMaybe<CharacterFilter>;
}>;


export type CorporationCharactersQuery = { __typename?: 'Query', characters: { __typename?: 'CharactersResponse', items: Array<{ __typename?: 'Character', id: number, name: string, securityStatus?: number | null }>, pageInfo: { __typename?: 'PageInfo', currentPage: number, totalPages: number, totalCount: number, hasNextPage: boolean, hasPreviousPage: boolean } } };

export type CorporationKillmailsQueryVariables = Exact<{
  filter?: InputMaybe<KillmailFilter>;
}>;


export type CorporationKillmailsQuery = { __typename?: 'Query', killmails: { __typename?: 'KillmailsResponse', items: Array<{ __typename?: 'Killmail', id: string, killmailTime: string, totalValue?: number | null, attackerCount: number, solo: boolean, npc: boolean, isWarRelated: boolean, victim?: { __typename?: 'Victim', damageTaken: number, character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null, shipType: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, group?: { __typename?: 'ItemGroup', name: string } | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } } | null, finalBlow?: { __typename?: 'Attacker', character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null } | null, attackers: Array<{ __typename?: 'Attacker', character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null }>, solarSystem: { __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null, constellation?: { __typename?: 'Constellation', id: number, name: string, region?: { __typename?: 'Region', id: number, name: string } | null } | null } }>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, hasPreviousPage: boolean, currentPage: number, totalPages: number, totalCount: number } } };

export type CorporationTopAllianceTargetsQueryVariables = Exact<{
  corporationId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type CorporationTopAllianceTargetsQuery = { __typename?: 'Query', corporationTopAllianceTargets: Array<{ __typename?: 'AllianceTopTarget', killCount: number, alliance: { __typename?: 'Alliance', id: number, name: string, ticker: string } }> };

export type CorporationTopCorporationTargetsQueryVariables = Exact<{
  corporationId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type CorporationTopCorporationTargetsQuery = { __typename?: 'Query', corporationTopCorporationTargets: Array<{ __typename?: 'CorporationTopTarget', killCount: number, corporation: { __typename?: 'Corporation', id: number, name: string, ticker: string } }> };

export type CorporationTopShipTargetsQueryVariables = Exact<{
  corporationId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type CorporationTopShipTargetsQuery = { __typename?: 'Query', corporationTopShipTargets: Array<{ __typename?: 'ShipTopKill', killCount: number, shipType: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } }> };

export type CorporationTopShipsQueryVariables = Exact<{
  corporationId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type CorporationTopShipsQuery = { __typename?: 'Query', corporationTopShips: Array<{ __typename?: 'ShipTopKill', killCount: number, shipType: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } }> };

export type CorporationTopCharactersQueryVariables = Exact<{
  corporationId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type CorporationTopCharactersQuery = { __typename?: 'Query', corporationTopCharacters: Array<{ __typename?: 'CharacterTopTarget', killCount: number, character: { __typename?: 'Character', id: number, name: string, securityStatus?: number | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null } }> };

export type CorporationsQueryVariables = Exact<{
  filter?: InputMaybe<CorporationFilter>;
}>;


export type CorporationsQuery = { __typename?: 'Query', corporations: { __typename?: 'CorporationsResponse', items: Array<{ __typename?: 'Corporation', id: number, name: string, ticker: string, member_count: number, date_founded?: string | null, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null, metrics?: { __typename?: 'CorporationMetrics', memberCountDelta1d?: number | null, memberCountDelta7d?: number | null, memberCountDelta30d?: number | null, memberCountGrowthRate1d?: number | null, memberCountGrowthRate7d?: number | null, memberCountGrowthRate30d?: number | null } | null }>, pageInfo: { __typename?: 'PageInfo', currentPage: number, totalPages: number, totalCount: number, hasNextPage: boolean, hasPreviousPage: boolean } } };

export type MyDiscordWebhooksQueryVariables = Exact<{ [key: string]: never; }>;


export type MyDiscordWebhooksQuery = { __typename?: 'Query', myDiscordWebhooks: Array<{ __typename?: 'DiscordWebhook', entityType: TrackedEntityType, entityId: number, name?: string | null, disabled: boolean }> };

export type SetDiscordWebhookMutationVariables = Exact<{
  type: TrackedEntityType;
  id: Scalars['Int']['input'];
  url: Scalars['String']['input'];
}>;


export type SetDiscordWebhookMutation = { __typename?: 'Mutation', setDiscordWebhook: { __typename?: 'DiscordWebhook', entityType: TrackedEntityType, entityId: number, name?: string | null, disabled: boolean } };

export type RemoveDiscordWebhookMutationVariables = Exact<{
  type: TrackedEntityType;
  id: Scalars['Int']['input'];
}>;


export type RemoveDiscordWebhookMutation = { __typename?: 'Mutation', removeDiscordWebhook: boolean };

export type FactionQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type FactionQuery = { __typename?: 'Query', faction?: { __typename?: 'Faction', id: number, name: string, description?: string | null, stationCount?: number | null, stationSystemCount?: number | null, memberCorporationCount: number, memberCharacterCount: number, sovereigntySystemCount: number, solarSystem?: { __typename?: 'SolarSystem', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, militiaCorporation?: { __typename?: 'Corporation', id: number, name: string } | null } | null };

export type FactionsQueryVariables = Exact<{ [key: string]: never; }>;


export type FactionsQuery = { __typename?: 'Query', factions: Array<{ __typename?: 'Faction', id: number, name: string, memberCorporationCount: number, memberCharacterCount: number, sovereigntySystemCount: number }> };

export type FactionKillmailsQueryVariables = Exact<{
  filter?: InputMaybe<KillmailFilter>;
}>;


export type FactionKillmailsQuery = { __typename?: 'Query', killmails: { __typename?: 'KillmailsResponse', items: Array<{ __typename?: 'Killmail', id: string, killmailTime: string, totalValue?: number | null, attackerCount: number, solo: boolean, npc: boolean, isWarRelated: boolean, victim?: { __typename?: 'Victim', damageTaken: number, character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null, shipType: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, group?: { __typename?: 'ItemGroup', name: string } | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } } | null, finalBlow?: { __typename?: 'Attacker', character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null } | null, attackers: Array<{ __typename?: 'Attacker', character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null }>, solarSystem: { __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null, constellation?: { __typename?: 'Constellation', id: number, name: string, region?: { __typename?: 'Region', id: number, name: string } | null } | null } }>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, hasPreviousPage: boolean, currentPage: number, totalPages: number, totalCount: number } } };

export type FactionCorporationsQueryVariables = Exact<{
  filter?: InputMaybe<CorporationFilter>;
}>;


export type FactionCorporationsQuery = { __typename?: 'Query', corporations: { __typename?: 'CorporationsResponse', items: Array<{ __typename?: 'Corporation', id: number, name: string, ticker: string, member_count: number, ceo?: { __typename?: 'Character', id: number, name: string } | null }>, pageInfo: { __typename?: 'PageInfo', currentPage: number, totalPages: number, totalCount: number, hasNextPage: boolean, hasPreviousPage: boolean } } };

export type FactionTopCharactersQueryVariables = Exact<{
  factionId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type FactionTopCharactersQuery = { __typename?: 'Query', factionTopCharacters: Array<{ __typename?: 'CharacterTopTarget', killCount: number, character: { __typename?: 'Character', id: number, name: string, securityStatus?: number | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null } }> };

export type FactionTopCorporationsQueryVariables = Exact<{
  factionId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type FactionTopCorporationsQuery = { __typename?: 'Query', factionTopCorporations: Array<{ __typename?: 'CorporationTopTarget', killCount: number, corporation: { __typename?: 'Corporation', id: number, name: string, ticker: string } }> };

export type FactionTopShipsQueryVariables = Exact<{
  factionId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type FactionTopShipsQuery = { __typename?: 'Query', factionTopShips: Array<{ __typename?: 'ShipTopKill', killCount: number, shipType: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } }> };

export type FactionTopFactionTargetsQueryVariables = Exact<{
  factionId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type FactionTopFactionTargetsQuery = { __typename?: 'Query', factionTopFactionTargets: Array<{ __typename?: 'FactionTopTarget', killCount: number, faction: { __typename?: 'Faction', id: number, name: string } }> };

export type FactionTopShipTargetsQueryVariables = Exact<{
  factionId: Scalars['Int']['input'];
  filter?: InputMaybe<TopTargetFilter>;
}>;


export type FactionTopShipTargetsQuery = { __typename?: 'Query', factionTopShipTargets: Array<{ __typename?: 'ShipTopKill', killCount: number, shipType: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } }> };

export type IntelTypeCountFieldsFragment = { __typename?: 'IntelTypeCount', count: number, onGrid: number, possiblePilots: Array<string>, type: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null } };

export type IntelResultFieldsFragment = { __typename?: 'IntelResult', unrecognizedLines: number, dscan?: { __typename?: 'IntelDscan', total: number, onGrid: number, offGrid: number, shipCount: number, capitalCount: number, structureCount: number, otherCount: number, unknownTypeCount: number, solarSystem?: { __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null } | null, capitals: Array<{ __typename?: 'IntelShip', distanceMeters?: number | null, possiblePilot?: string | null, type: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, group?: { __typename?: 'ItemGroup', name: string } | null } }>, shipGroups: Array<{ __typename?: 'IntelShipGroup', groupId: number, groupName: string, count: number, types: Array<{ __typename?: 'IntelTypeCount', count: number, onGrid: number, possiblePilots: Array<string>, type: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null } }> }>, structures: Array<{ __typename?: 'IntelTypeCount', count: number, onGrid: number, possiblePilots: Array<string>, type: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null } }> } | null, local?: { __typename?: 'IntelLocal', pilotCount: number, unknownCount: number, groups: Array<{ __typename?: 'IntelLocalGroup', pilotCount: number, kills30d: number, losses30d?: number | null, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string } | null }>, pilots: Array<{ __typename?: 'IntelPilot', name: string, status: IntelPilotStatus, lastActivity?: string | null, kills30d: number, losses30d: number, iskEfficiency30d?: number | null, iskDestroyed30d?: number | null, iskLost30d?: number | null, soloRatio30d?: number | null, flags: Array<IntelPilotFlag>, character?: { __typename?: 'Character', id: number } | null, corporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null, topShips: Array<{ __typename?: 'IntelShipUse', count: number, type: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null } }>, flagCounts: Array<{ __typename?: 'IntelFlagCount', flag: IntelPilotFlag, count: number }>, dscanShips: Array<{ __typename?: 'Type', id: number, name: string, metaGroupId?: number | null }> }> } | null };

export type IntelReportQueryVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type IntelReportQuery = { __typename?: 'Query', intelReport?: { __typename?: 'IntelReport', id: string, createdAt: string, expiresAt: string, result: { __typename?: 'IntelResult', unrecognizedLines: number, dscan?: { __typename?: 'IntelDscan', total: number, onGrid: number, offGrid: number, shipCount: number, capitalCount: number, structureCount: number, otherCount: number, unknownTypeCount: number, solarSystem?: { __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null } | null, capitals: Array<{ __typename?: 'IntelShip', distanceMeters?: number | null, possiblePilot?: string | null, type: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, group?: { __typename?: 'ItemGroup', name: string } | null } }>, shipGroups: Array<{ __typename?: 'IntelShipGroup', groupId: number, groupName: string, count: number, types: Array<{ __typename?: 'IntelTypeCount', count: number, onGrid: number, possiblePilots: Array<string>, type: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null } }> }>, structures: Array<{ __typename?: 'IntelTypeCount', count: number, onGrid: number, possiblePilots: Array<string>, type: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null } }> } | null, local?: { __typename?: 'IntelLocal', pilotCount: number, unknownCount: number, groups: Array<{ __typename?: 'IntelLocalGroup', pilotCount: number, kills30d: number, losses30d?: number | null, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string } | null }>, pilots: Array<{ __typename?: 'IntelPilot', name: string, status: IntelPilotStatus, lastActivity?: string | null, kills30d: number, losses30d: number, iskEfficiency30d?: number | null, iskDestroyed30d?: number | null, iskLost30d?: number | null, soloRatio30d?: number | null, flags: Array<IntelPilotFlag>, character?: { __typename?: 'Character', id: number } | null, corporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null, topShips: Array<{ __typename?: 'IntelShipUse', count: number, type: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null } }>, flagCounts: Array<{ __typename?: 'IntelFlagCount', flag: IntelPilotFlag, count: number }>, dscanShips: Array<{ __typename?: 'Type', id: number, name: string, metaGroupId?: number | null }> }> } | null } } | null };

export type ShareIntelReportMutationVariables = Exact<{
  text: Scalars['String']['input'];
  ttl?: InputMaybe<IntelReportTtl>;
}>;


export type ShareIntelReportMutation = { __typename?: 'Mutation', shareIntelReport: { __typename?: 'IntelReport', id: string, createdAt: string, expiresAt: string } };

export type KillmailQueryVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type KillmailQuery = { __typename?: 'Query', killmail?: { __typename?: 'Killmail', id: string, killmailHash: string, killmailTime: string, destroyedValue?: number | null, droppedValue?: number | null, totalValue?: number | null, attackerCount: number, solo: boolean, npc: boolean, isWarRelated: boolean, solarSystem: { __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null, constellation?: { __typename?: 'Constellation', id: number, name: string, region?: { __typename?: 'Region', id: number, name: string } | null } | null }, location?: { __typename?: 'KillmailLocation', kind: MapCelestialKind, id: number, name?: string | null, distance: number } | null, victim?: { __typename?: 'Victim', damageTaken: number, shipUnitPrice: number, character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null, shipType: { __typename?: 'Type', id: number, name: string, description?: string | null, metaGroupId?: number | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }>, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } } | null, attackers: Array<{ __typename?: 'Attacker', damageDone: number, finalBlow: boolean, securityStatus?: number | null, character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null, shipType?: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }>, group?: { __typename?: 'ItemGroup', name: string } | null } | null, weaponType?: { __typename?: 'Type', id: number, name: string } | null }>, fitting?: { __typename?: 'Fitting', highSlots: { __typename?: 'SlotGroup', totalSlots: number, slots: Array<{ __typename?: 'FittingSlot', slotIndex: number, module?: { __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string } | null }, charge?: { __typename?: 'FittingModule', singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } } | null } | null }> }, midSlots: { __typename?: 'SlotGroup', totalSlots: number, slots: Array<{ __typename?: 'FittingSlot', slotIndex: number, module?: { __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string } | null }, charge?: { __typename?: 'FittingModule', singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string } | null } } | null } | null }> }, lowSlots: { __typename?: 'SlotGroup', totalSlots: number, slots: Array<{ __typename?: 'FittingSlot', slotIndex: number, module?: { __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string } | null }, charge?: { __typename?: 'FittingModule', singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string } | null } } | null } | null }> }, rigs: { __typename?: 'SlotGroup', totalSlots: number, slots: Array<{ __typename?: 'FittingSlot', slotIndex: number, module?: { __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } } | null }> }, subsystems: { __typename?: 'SlotGroup', totalSlots: number, slots: Array<{ __typename?: 'FittingSlot', slotIndex: number, module?: { __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } } | null }> }, serviceSlots: { __typename?: 'SlotGroup', totalSlots: number, slots: Array<{ __typename?: 'FittingSlot', slotIndex: number, module?: { __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } } | null }> }, implants: { __typename?: 'SlotGroup', totalSlots: number, slots: Array<{ __typename?: 'FittingSlot', slotIndex: number, module?: { __typename?: 'FittingModule', singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } } | null }> }, cargo: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null }, contents: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } }> }>, droneBay: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } }>, fleetHangar: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null }, contents: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } }> }>, shipHangar: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null }, contents: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } }> }>, infrastructureHangar: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null }, contents: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } }> }>, fuelBay: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } }>, oreHold: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } }>, gasHold: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } }>, mineralHold: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } }>, salvageHold: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } }>, planetaryCommoditiesHold: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } }>, iceHold: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } }>, infrastructureHold: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } }>, fighterBay: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } }>, structureFuel: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } }>, coreRoom: Array<{ __typename?: 'FittingModule', flag: number, singleton: number, unitPrice: number, quantityDropped?: number | null, quantityDestroyed?: number | null, itemType: { __typename?: 'Type', id: number, name: string, volume?: number | null, group?: { __typename?: 'ItemGroup', name: string, category: { __typename?: 'Category', name: string } } | null } }> } | null } | null };

export type KillmailsQueryVariables = Exact<{
  filter?: InputMaybe<KillmailFilter>;
}>;


export type KillmailsQuery = { __typename?: 'Query', killmails: { __typename?: 'KillmailsResponse', items: Array<{ __typename?: 'Killmail', id: string, killmailTime: string, totalValue?: number | null, attackerCount: number, solo: boolean, npc: boolean, isWarRelated: boolean, solarSystem: { __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null, constellation?: { __typename?: 'Constellation', id: number, name: string, region?: { __typename?: 'Region', id: number, name: string } | null } | null }, victim?: { __typename?: 'Victim', damageTaken: number, character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null, shipType: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, group?: { __typename?: 'ItemGroup', id: number, name: string } | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } } | null, finalBlow?: { __typename?: 'Attacker', character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null } | null, attackers: Array<{ __typename?: 'Attacker', character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null }> }>, pageInfo: { __typename?: 'PageInfo', hasNextPage: boolean, hasPreviousPage: boolean, currentPage: number, totalPages: number, totalCount: number } } };

export type KillmailsDateCountsQueryVariables = Exact<{
  filter?: InputMaybe<KillmailFilter>;
}>;


export type KillmailsDateCountsQuery = { __typename?: 'Query', killmailsDateCounts: Array<{ __typename?: 'KillmailDateCount', date: string, count: number, iskDestroyed: number, iskLost: number }> };

export type MapCelestialsQueryVariables = Exact<{
  systemIds: Array<Scalars['Int']['input']> | Scalars['Int']['input'];
}>;


export type MapCelestialsQuery = { __typename?: 'Query', mapCelestials: Array<{ __typename?: 'MapCelestial', id: number, systemId: number, name?: string | null, kind: MapCelestialKind, x: number, z: number, orbitIndex?: number | null, planetId?: number | null, destinationSystemId?: number | null }> };

export type MapGeometryQueryVariables = Exact<{
  scope: MapScope;
  projection: MapProjection;
}>;


export type MapGeometryQuery = { __typename?: 'Query', mapGeometry: { __typename?: 'MapGeometry', scope: MapScope, bounds: { __typename?: 'MapBounds', minX: number, maxX: number, minZ: number, maxZ: number }, nodes: Array<{ __typename?: 'MapNode', systemId: number, name: string, x: number, z: number, radius: number, securityStatus: number, constellationId: number, regionId: number }>, edges: Array<{ __typename?: 'MapEdge', from: number, to: number }> } };

export type MapLabelsQueryVariables = Exact<{
  scope: MapScope;
  kind: MapLabelKind;
  projection: MapProjection;
}>;


export type MapLabelsQuery = { __typename?: 'Query', mapLabels: Array<{ __typename?: 'MapLabel', id: number, name: string, kind: MapLabelKind, x: number, z: number, systemId?: number | null, bounds?: { __typename?: 'MapBounds', minX: number, maxX: number, minZ: number, maxZ: number } | null }> };

export type MapSovCampaignsQueryVariables = Exact<{ [key: string]: never; }>;


export type MapSovCampaignsQuery = { __typename?: 'Query', sovereigntyActiveCampaigns: Array<{ __typename?: 'SovereigntyCampaign', campaignId: number, eventType: string, solarSystemId: number, solarSystemName?: string | null, regionName?: string | null, defenderId?: number | null, defenderName?: string | null, defenderTicker?: string | null, defenderScore?: number | null, attackersScore?: number | null, startTime: string, updatedAt: string }> };

export type MapSovChangesQueryVariables = Exact<{ [key: string]: never; }>;


export type MapSovChangesQuery = { __typename?: 'Query', recentTerritoryChanges: Array<{ __typename?: 'TerritoryChange', id: string, solarSystemId: number, solarSystemName?: string | null, previousOwnerId?: number | null, previousOwnerName?: string | null, newOwnerId?: number | null, newOwnerName?: string | null, changeType: string, detectedAt: string }> };

export type MapSovereigntyQueryVariables = Exact<{
  scope: MapScope;
}>;


export type MapSovereigntyQuery = { __typename?: 'Query', mapSovereignty: { __typename?: 'MapSovereignty', scope: MapScope, updatedAt?: string | null, owners: Array<{ __typename?: 'MapSovOwner', ownerId: number, kind: MapOwnerKind, name: string, ticker?: string | null, systemCount: number }>, systems: Array<{ __typename?: 'MapSovSystem', systemId: number, ownerId: number }> } };

export type MapSystemDetailsQueryVariables = Exact<{
  systemId: Scalars['Int']['input'];
}>;


export type MapSystemDetailsQuery = { __typename?: 'Query', mapSystemDetails?: { __typename?: 'MapSystemDetails', systemId: number, name: string, securityStatus?: number | null, constellationName: string, regionName: string, shipKills?: number | null, podKills?: number | null, npcKills?: number | null, shipJumps?: number | null, snapshotAt?: string | null, owner?: { __typename?: 'MapSystemOwner', ownerId: number, kind: MapOwnerKind, name: string, ticker?: string | null } | null, stargates: Array<{ __typename?: 'MapSystemStargate', stargateId: number, destinationSystemId: number, destinationName: string, destinationSecurityStatus?: number | null }> } | null };

export type MostValuableKillmailsQueryVariables = Exact<{
  scope: MostValuableScope;
  days?: InputMaybe<Scalars['Int']['input']>;
  limit?: InputMaybe<Scalars['Int']['input']>;
  regionId?: InputMaybe<Scalars['Int']['input']>;
}>;


export type MostValuableKillmailsQuery = { __typename?: 'Query', mostValuableKillmails: Array<{ __typename?: 'Killmail', id: string, killmailTime: string, totalValue?: number | null, victim?: { __typename?: 'Victim', character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null, shipType: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } } | null, solarSystem: { __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null, constellation?: { __typename?: 'Constellation', id: number, region?: { __typename?: 'Region', id: number, name: string } | null } | null }, finalBlow?: { __typename?: 'Attacker', character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null } | null }> };

export type NewKillmailSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type NewKillmailSubscription = { __typename?: 'Subscription', newKillmail: { __typename?: 'Killmail', id: string, killmailTime: string, totalValue?: number | null, attackerCount: number, solo: boolean, npc: boolean, isWarRelated: boolean, solarSystem: { __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null, constellation?: { __typename?: 'Constellation', id: number, name: string, region?: { __typename?: 'Region', id: number, name: string } | null } | null }, victim?: { __typename?: 'Victim', damageTaken: number, character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null, shipType: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, group?: { __typename?: 'ItemGroup', name: string } | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } } | null, finalBlow?: { __typename?: 'Attacker', character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null } | null } };

export type RegionsQueryVariables = Exact<{
  filter?: InputMaybe<RegionFilter>;
}>;


export type RegionsQuery = { __typename?: 'Query', regions: { __typename?: 'RegionsResponse', items: Array<{ __typename?: 'Region', id: number, name: string, description?: string | null, constellationCount: number, solarSystemCount: number }>, pageInfo: { __typename?: 'PageInfo', currentPage: number, totalPages: number, totalCount: number, hasNextPage: boolean, hasPreviousPage: boolean } } };

export type RegionQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type RegionQuery = { __typename?: 'Query', region?: { __typename?: 'Region', id: number, name: string, description?: string | null, constellationCount: number, sovereignty?: { __typename?: 'SovereigntyHolder', ownerType: SovereigntyOwnerType, ownerId: number, ownerName?: string | null, allianceTicker?: string | null, systemCount: number } | null, constellations: Array<{ __typename?: 'Constellation', id: number, name: string, solarSystemCount: number, sovereignty?: { __typename?: 'SovereigntyHolder', ownerType: SovereigntyOwnerType, ownerId: number, ownerName?: string | null, allianceTicker?: string | null, systemCount: number } | null }> } | null };

export type SearchAlliancesQueryVariables = Exact<{
  search: Scalars['String']['input'];
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type SearchAlliancesQuery = { __typename?: 'Query', alliances: { __typename?: 'AlliancesResponse', items: Array<{ __typename?: 'Alliance', id: number, name: string, ticker: string, memberCount: number, corporationCount: number }> } };

export type SearchCharacterQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type SearchCharacterQuery = { __typename?: 'Query', character?: { __typename?: 'Character', id: number, name: string, corporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null } | null };

export type SearchCharactersQueryVariables = Exact<{
  search: Scalars['String']['input'];
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type SearchCharactersQuery = { __typename?: 'Query', characters: { __typename?: 'CharactersResponse', items: Array<{ __typename?: 'Character', id: number, name: string, corporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null }> } };

export type SearchConstellationQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type SearchConstellationQuery = { __typename?: 'Query', constellation?: { __typename?: 'Constellation', id: number, name: string, region?: { __typename?: 'Region', id: number, name: string } | null } | null };

export type SearchConstellationsQueryVariables = Exact<{
  search: Scalars['String']['input'];
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type SearchConstellationsQuery = { __typename?: 'Query', constellations: { __typename?: 'ConstellationsResponse', items: Array<{ __typename?: 'Constellation', id: number, name: string, solarSystemCount: number, region?: { __typename?: 'Region', id: number, name: string } | null }> } };

export type SearchCorporationsQueryVariables = Exact<{
  search: Scalars['String']['input'];
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type SearchCorporationsQuery = { __typename?: 'Query', corporations: { __typename?: 'CorporationsResponse', items: Array<{ __typename?: 'Corporation', id: number, name: string, ticker: string, member_count: number, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null }> } };

export type SearchItemGroupsQueryVariables = Exact<{
  search: Scalars['String']['input'];
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type SearchItemGroupsQuery = { __typename?: 'Query', itemGroups: { __typename?: 'ItemGroupsResponse', items: Array<{ __typename?: 'ItemGroup', id: number, name: string, category: { __typename?: 'Category', id: number, name: string } }> } };

export type SearchItemGroupQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type SearchItemGroupQuery = { __typename?: 'Query', itemGroup?: { __typename?: 'ItemGroup', id: number, name: string, category: { __typename?: 'Category', id: number, name: string } } | null };

export type SearchRegionQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type SearchRegionQuery = { __typename?: 'Query', region?: { __typename?: 'Region', id: number, name: string } | null };

export type SearchRegionsQueryVariables = Exact<{
  search: Scalars['String']['input'];
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type SearchRegionsQuery = { __typename?: 'Query', regions: { __typename?: 'RegionsResponse', items: Array<{ __typename?: 'Region', id: number, name: string, solarSystemCount: number, constellationCount: number }> } };

export type SearchSolarSystemQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type SearchSolarSystemQuery = { __typename?: 'Query', solarSystem?: { __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null, constellation?: { __typename?: 'Constellation', id: number, name: string, region?: { __typename?: 'Region', id: number, name: string } | null } | null } | null };

export type SearchSolarSystemsQueryVariables = Exact<{
  search: Scalars['String']['input'];
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type SearchSolarSystemsQuery = { __typename?: 'Query', solarSystems: { __typename?: 'SolarSystemsResponse', items: Array<{ __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null, security_class?: string | null, constellation?: { __typename?: 'Constellation', id: number, name: string, region?: { __typename?: 'Region', id: number, name: string } | null } | null }> } };

export type SearchTypeQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type SearchTypeQuery = { __typename?: 'Query', type?: { __typename?: 'Type', id: number, name: string, group?: { __typename?: 'ItemGroup', id: number, name: string } | null } | null };

export type SearchTypesQueryVariables = Exact<{
  name: Scalars['String']['input'];
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type SearchTypesQuery = { __typename?: 'Query', types: { __typename?: 'TypesResponse', items: Array<{ __typename?: 'Type', id: number, name: string, group?: { __typename?: 'ItemGroup', id: number, name: string } | null }> } };

export type ShareAllianceQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type ShareAllianceQuery = { __typename?: 'Query', alliance?: { __typename?: 'Alliance', name: string, memberCount: number, corporationCount: number, sovereigntySystemCount: number } | null, allianceKillLossTotals: { __typename?: 'KillLossTotals', kills: number, losses: number } };

export type ShareBattleReportQueryVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type ShareBattleReportQuery = { __typename?: 'Query', battleReport?: { __typename?: 'BattleReport', id: string, teams: Array<Array<string>>, ranges: Array<{ __typename?: 'BattleReportRange', start: string, end: string, solarSystem: { __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null, constellation?: { __typename?: 'Constellation', region?: { __typename?: 'Region', name: string } | null } | null } }>, summary: { __typename?: 'BattleReportSummary', killCount: number, pilotCount: number, iskLost: number, firstKillAt?: string | null, lastKillAt?: string | null }, units: Array<{ __typename?: 'BattleReportUnit', key: string, pilots: number, iskLost: number, shipsLost: number, damageDealt: number, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string } | null, character?: { __typename?: 'Character', id: number, name: string } | null }>, losses: Array<{ __typename?: 'BattleReportLoss', unitKey: string, value: number, attackerUnitKeys: Array<string> }> } | null };

export type ShareCharacterQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type ShareCharacterQuery = { __typename?: 'Query', character?: { __typename?: 'Character', name: string, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null } | null, characterKillLossTotals: { __typename?: 'KillLossTotals', kills: number, losses: number } };

export type ShareCorporationQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type ShareCorporationQuery = { __typename?: 'Query', corporation?: { __typename?: 'Corporation', name: string, member_count: number, alliance?: { __typename?: 'Alliance', id: number, name: string } | null } | null, corporationKillLossTotals: { __typename?: 'KillLossTotals', kills: number, losses: number } };

export type ShareKillmailQueryVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type ShareKillmailQuery = { __typename?: 'Query', killmail?: { __typename?: 'Killmail', killmailTime: string, totalValue?: number | null, destroyedValue?: number | null, droppedValue?: number | null, attackerCount: number, solo: boolean, npc: boolean, victim?: { __typename?: 'Victim', character?: { __typename?: 'Character', id: number, name: string } | null, corporation?: { __typename?: 'Corporation', id: number, name: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string } | null, shipType: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } } | null, solarSystem: { __typename?: 'SolarSystem', name: string, securityStatus?: number | null, constellation?: { __typename?: 'Constellation', region?: { __typename?: 'Region', name: string } | null } | null } } | null };

export type ShareSolarSystemQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type ShareSolarSystemQuery = { __typename?: 'Query', solarSystem?: { __typename?: 'SolarSystem', name: string, securityStatus?: number | null, star?: { __typename?: 'Star', typeId?: number | null } | null, constellation?: { __typename?: 'Constellation', name: string, region?: { __typename?: 'Region', id: number, name: string } | null } | null } | null, solarSystemStats: { __typename?: 'SolarSystemStats', kills24h: number }, systemActivityHistory: Array<{ __typename?: 'SystemActivity', npc_kills: number }> };

export type SolarSystemQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type SolarSystemQuery = { __typename?: 'Query', solarSystem?: { __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null, security_class?: string | null, star_id?: number | null, position?: { __typename?: 'Position', x: number, y: number, z: number } | null, constellation?: { __typename?: 'Constellation', id: number, name: string, region?: { __typename?: 'Region', id: number, name: string } | null } | null, latestActivity?: { __typename?: 'SystemActivity', ship_kills: number, pod_kills: number, npc_kills: number, timestamp: string } | null, star?: { __typename?: 'Star', id: number, name?: string | null, spectralClass?: string | null, temperature?: number | null, radius?: number | null, type?: { __typename?: 'Type', id: number, name: string } | null } | null, counts: { __typename?: 'SolarSystemCounts', stargates: number, planets: number, moons: number, asteroidBelts: number, stations: number, sovereigntyStructures: number } } | null };

export type SolarSystemAdjacentQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type SolarSystemAdjacentQuery = { __typename?: 'Query', solarSystem?: { __typename?: 'SolarSystem', id: number, stargates: Array<{ __typename?: 'Stargate', id: number, name?: string | null, destination?: { __typename?: 'StargateDestination', destinationSystemId?: number | null, system?: { __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null, constellation?: { __typename?: 'Constellation', id: number, name: string, region?: { __typename?: 'Region', id: number, name: string } | null } | null, latestActivity?: { __typename?: 'SystemActivity', ship_kills: number, pod_kills: number, npc_kills: number } | null } | null } | null }> } | null };

export type SolarSystemOrbitalBodiesQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type SolarSystemOrbitalBodiesQuery = { __typename?: 'Query', solarSystem?: { __typename?: 'SolarSystem', id: number, planets: Array<{ __typename?: 'Planet', id: number, name?: string | null, orbitIndex?: number | null, typeId?: number | null, type?: { __typename?: 'Type', id: number, name: string } | null, moons: Array<{ __typename?: 'Moon', id: number, name?: string | null, orbitIndex?: number | null }>, asteroidBelts: Array<{ __typename?: 'AsteroidBelt', id: number, name?: string | null, orbitIndex?: number | null }> }> } | null };

export type SolarSystemSovereigntyQueryVariables = Exact<{
  systemId: Scalars['Int']['input'];
}>;


export type SolarSystemSovereigntyQuery = { __typename?: 'Query', sovereigntyStructures: Array<{ __typename?: 'SovereigntyStructureInfo', structureId: string, solarSystemId: number, allianceId: number, allianceName?: string | null, allianceTicker?: string | null, structureTypeId: number, structureTypeName: string, occupancyLevel?: number | null, vulnerableStartTime?: string | null, vulnerableEndTime?: string | null, lastSeen: string }>, sovereigntyActiveCampaigns: Array<{ __typename?: 'SovereigntyCampaign', campaignId: number, eventType: string, solarSystemId: number, solarSystemName?: string | null, defenderId?: number | null, defenderName?: string | null, defenderTicker?: string | null, defenderScore?: number | null, attackersScore?: number | null, startTime: string }> };

export type SolarSystemStationsQueryVariables = Exact<{
  id: Scalars['Int']['input'];
}>;


export type SolarSystemStationsQuery = { __typename?: 'Query', solarSystem?: { __typename?: 'SolarSystem', id: number, stations: Array<{ __typename?: 'Station', id: number, name?: string | null, typeId?: number | null, ownerCorporationId?: number | null, services: Array<string>, reprocessingEfficiency?: number | null, reprocessingStationsTake?: number | null, officeRentalCost?: number | null, maxDockableShipVolume?: number | null, type?: { __typename?: 'Type', id: number, name: string } | null, ownerCorporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string } | null }> } | null };

export type SolarSystemStatsQueryVariables = Exact<{
  systemId: Scalars['Int']['input'];
}>;


export type SolarSystemStatsQuery = { __typename?: 'Query', solarSystemStats: { __typename?: 'SolarSystemStats', systemId: number, totalKills: number, totalIskDestroyed: number, kills24h: number, kills7d: number, iskDestroyed7d: number, lastKillTime?: string | null, busiestHourUtc?: number | null } };

export type SolarSystemsQueryVariables = Exact<{
  filter?: InputMaybe<SolarSystemFilter>;
}>;


export type SolarSystemsQuery = { __typename?: 'Query', solarSystems: { __typename?: 'SolarSystemsResponse', items: Array<{ __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null, constellation?: { __typename?: 'Constellation', id: number, name: string, region?: { __typename?: 'Region', id: number, name: string } | null } | null, latestActivity?: { __typename?: 'SystemActivity', ship_kills: number, pod_kills: number, npc_kills: number, timestamp: string } | null }>, pageInfo: { __typename?: 'PageInfo', currentPage: number, totalPages: number, totalCount: number, hasNextPage: boolean, hasPreviousPage: boolean } } };

export type SovereigntyDashboardQueryVariables = Exact<{ [key: string]: never; }>;


export type SovereigntyDashboardQuery = { __typename?: 'Query', sovereigntyOverview: { __typename?: 'SovereigntyOverview', ownedSystems: number, activeCampaigns: number, trackedStructures: number, trackedAlliances: number, warKills: number, iskDestroyed: number }, allianceTerritoryRankings: Array<{ __typename?: 'AllianceTerritoryRank', rank: number, allianceId: number, allianceName?: string | null, allianceTicker?: string | null, systemsControlled: number, ihubCount: number, campaignsAttacking: number, campaignsDefending: number }>, mostAggressiveAlliances: Array<{ __typename?: 'AllianceActivityRank', rank: number, allianceId: number, allianceName?: string | null, allianceTicker?: string | null, campaignsAttacking: number }>, mostDefensiveAlliances: Array<{ __typename?: 'AllianceActivityRank', rank: number, allianceId: number, allianceName?: string | null, allianceTicker?: string | null, campaignsDefending: number }>, activeCampaignsByRegion: Array<{ __typename?: 'RegionCampaignCount', regionId: number, regionName?: string | null, campaignCount: number }>, sovereigntyActiveCampaigns: Array<{ __typename?: 'SovereigntyCampaign', campaignId: number, eventType: string, solarSystemId: number, solarSystemName?: string | null, regionName?: string | null, defenderId?: number | null, defenderName?: string | null, defenderTicker?: string | null, defenderScore?: number | null, attackersScore?: number | null, startTime: string, warKills: number, iskDestroyed: number, defenderIskLost: number, attackerIskLost: number, participants: Array<{ __typename?: 'CampaignParticipant', allianceId: number, allianceName?: string | null, allianceTicker?: string | null, score: number }> }>, recentTerritoryChanges: Array<{ __typename?: 'TerritoryChange', id: string, solarSystemId: number, solarSystemName?: string | null, previousOwnerId?: number | null, previousOwnerName?: string | null, newOwnerId?: number | null, newOwnerName?: string | null, changeType: string, detectedAt: string }> };

export type SovereigntyAlertSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type SovereigntyAlertSubscription = { __typename?: 'Subscription', sovereigntyAlert: { __typename?: 'SovereigntyAlert', type: string, message: string, solarSystemId: number, solarSystemName?: string | null, regionName?: string | null, allianceId?: number | null, allianceName?: string | null, allianceTicker?: string | null, outcome?: string | null, changeType?: string | null, timestamp: string } };

export type SovereigntyHistoryPageQueryVariables = Exact<{
  limit?: InputMaybe<Scalars['Int']['input']>;
  offset?: InputMaybe<Scalars['Int']['input']>;
}>;


export type SovereigntyHistoryPageQuery = { __typename?: 'Query', sovereigntyOutcomeStats: { __typename?: 'SovereigntyOutcomeStats', defenderWon: number, attackerWon: number, abandoned: number, totalResolved: number }, topDefenders: Array<{ __typename?: 'AllianceDefenseRecord', rank: number, allianceId: number, allianceName?: string | null, allianceTicker?: string | null, defensesWon: number, defensesTotal: number, defenseSuccessRate: number }>, sovereigntyCampaignHistory: { __typename?: 'SovereigntyCampaignHistoryPage', totalCount: number, items: Array<{ __typename?: 'SovereigntyCampaign', campaignId: number, eventType: string, solarSystemId: number, solarSystemName?: string | null, regionName?: string | null, defenderId?: number | null, defenderName?: string | null, defenderTicker?: string | null, defenderScore?: number | null, attackersScore?: number | null, outcome?: string | null, durationHours?: number | null, endTime?: string | null, warKills: number, iskDestroyed: number, defenderIskLost: number, attackerIskLost: number }> } };

export type SovereigntyStructuresPageQueryVariables = Exact<{ [key: string]: never; }>;


export type SovereigntyStructuresPageQuery = { __typename?: 'Query', sovereigntyUpcomingTimers: Array<{ __typename?: 'SovereigntyStructureInfo', structureId: string, solarSystemId: number, solarSystemName?: string | null, regionId?: number | null, regionName?: string | null, allianceId: number, allianceName?: string | null, allianceTicker?: string | null, structureTypeId: number, structureTypeName: string, occupancyLevel?: number | null, vulnerableStartTime?: string | null, vulnerableEndTime?: string | null }>, sovereigntyStructures: Array<{ __typename?: 'SovereigntyStructureInfo', structureId: string, solarSystemId: number, solarSystemName?: string | null, regionId?: number | null, regionName?: string | null, allianceId: number, allianceName?: string | null, allianceTicker?: string | null, structureTypeId: number, structureTypeName: string, occupancyLevel?: number | null, vulnerableStartTime?: string | null, vulnerableEndTime?: string | null, lastSeen: string }> };

export type SystemActivityHistoryQueryVariables = Exact<{
  filter: SystemActivityFilter;
}>;


export type SystemActivityHistoryQuery = { __typename?: 'Query', systemActivityHistory: Array<{ __typename?: 'SystemActivity', id: number, ship_kills: number, pod_kills: number, npc_kills: number, timestamp: string }> };

export type TopAlliancesQueryVariables = Exact<{
  filter?: InputMaybe<TopFilter>;
}>;


export type TopAlliancesQuery = { __typename?: 'Query', topAlliances: Array<{ __typename?: 'TopAlliance', rank: number, killCount: number, alliance?: { __typename?: 'Alliance', id: number, name: string } | null }> };

export type TopAttackerShipsQueryVariables = Exact<{
  filter?: InputMaybe<TopFilter>;
}>;


export type TopAttackerShipsQuery = { __typename?: 'Query', topAttackerShips: Array<{ __typename?: 'TopShip', rank: number, killCount: number, shipType?: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } | null }> };

export type TopCorporationsQueryVariables = Exact<{
  filter?: InputMaybe<TopFilter>;
}>;


export type TopCorporationsQuery = { __typename?: 'Query', topCorporations: Array<{ __typename?: 'TopCorporation', rank: number, killCount: number, corporation?: { __typename?: 'Corporation', id: number, name: string } | null }> };

export type TopDestroyedShipsQueryVariables = Exact<{
  filter?: InputMaybe<TopFilter>;
}>;


export type TopDestroyedShipsQuery = { __typename?: 'Query', topDestroyedShips: Array<{ __typename?: 'TopShip', rank: number, killCount: number, shipType?: { __typename?: 'Type', id: number, name: string, metaGroupId?: number | null, dogmaAttributes: Array<{ __typename?: 'TypeDogmaAttribute', attribute_id: number, value: number }> } | null }> };

export type TopFactionsQueryVariables = Exact<{
  filter?: InputMaybe<TopFilter>;
}>;


export type TopFactionsQuery = { __typename?: 'Query', topFactions: Array<{ __typename?: 'TopFaction', rank: number, killCount: number, faction?: { __typename?: 'Faction', id: number, name: string } | null }> };

export type TopPilotsQueryVariables = Exact<{
  filter?: InputMaybe<TopFilter>;
}>;


export type TopPilotsQuery = { __typename?: 'Query', topPilots: Array<{ __typename?: 'TopPilot', rank: number, killCount: number, character?: { __typename?: 'Character', id: number, name: string, securityStatus?: number | null, corporation?: { __typename?: 'Corporation', id: number, name: string, ticker: string } | null, alliance?: { __typename?: 'Alliance', id: number, name: string, ticker: string } | null } | null }> };

export type TopRegionsQueryVariables = Exact<{
  filter?: InputMaybe<TopFilter>;
}>;


export type TopRegionsQuery = { __typename?: 'Query', topRegions: Array<{ __typename?: 'TopRegion', rank: number, killCount: number, region?: { __typename?: 'Region', id: number, name: string } | null }> };

export type TopSystemsQueryVariables = Exact<{
  filter?: InputMaybe<TopFilter>;
}>;


export type TopSystemsQuery = { __typename?: 'Query', topSystems: Array<{ __typename?: 'TopSystem', rank: number, killCount: number, solarSystem?: { __typename?: 'SolarSystem', id: number, name: string, securityStatus?: number | null, constellation?: { __typename?: 'Constellation', region?: { __typename?: 'Region', name: string } | null } | null } | null }> };

export type MyTrackerQueryVariables = Exact<{ [key: string]: never; }>;


export type MyTrackerQuery = { __typename?: 'Query', myTracker: { __typename?: 'Tracker', characters: Array<{ __typename?: 'TrackedCharacter', automatic: boolean, character: { __typename?: 'Character', id: number, name: string } }>, corporations: Array<{ __typename?: 'TrackedCorporation', automatic: boolean, corporation: { __typename?: 'Corporation', id: number, name: string } }>, alliances: Array<{ __typename?: 'TrackedAlliance', automatic: boolean, alliance: { __typename?: 'Alliance', id: number, name: string } }> } };

export type TrackMutationVariables = Exact<{
  type: TrackedEntityType;
  id: Scalars['Int']['input'];
}>;


export type TrackMutation = { __typename?: 'Mutation', track: boolean };

export type UntrackMutationVariables = Exact<{
  type: TrackedEntityType;
  id: Scalars['Int']['input'];
}>;


export type UntrackMutation = { __typename?: 'Mutation', untrack: boolean };

export type WorkerStatusSubscriptionSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type WorkerStatusSubscriptionSubscription = { __typename?: 'Subscription', workerStatusUpdates: { __typename?: 'WorkerStatus', timestamp: string, healthy: boolean, databaseSizeMB: number, redis?: { __typename?: 'RedisMetrics', connected: boolean, memoryUsage: string, totalKeys: number, connectedClients: number, totalCommandsProcessed: number, commandsPerSecond: number, uptimeInSeconds: number } | null, queues: Array<{ __typename?: 'QueueStatus', name: string, messageCount: number, consumerCount: number, active: boolean, health: QueueHealth, workerRunning: boolean, workerPid?: number | null, workerName?: string | null }>, standaloneWorkers: Array<{ __typename?: 'StandaloneWorkerStatus', name: string, running: boolean, pid?: number | null, description: string }> } };

export type WorkerStatusUpdatesSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type WorkerStatusUpdatesSubscription = { __typename?: 'Subscription', workerStatusUpdates: { __typename?: 'WorkerStatus', timestamp: string, healthy: boolean, databaseSizeMB: number, redis?: { __typename?: 'RedisMetrics', memoryUsage: string, totalKeys: number, connectedClients: number, uptimeInSeconds: number } | null, queues: Array<{ __typename?: 'QueueStatus', name: string, messageCount: number, consumerCount: number, active: boolean, health: QueueHealth }> } };

export type WorkerStatusQueryVariables = Exact<{ [key: string]: never; }>;


export type WorkerStatusQuery = { __typename?: 'Query', workerStatus: { __typename?: 'WorkerStatus', timestamp: string, healthy: boolean, queues: Array<{ __typename?: 'QueueStatus', name: string, messageCount: number, consumerCount: number, active: boolean, health: QueueHealth }> } };

export const BattleReportTeamUnitFieldsFragmentDoc = gql`
    fragment BattleReportTeamUnitFields on BattleReportTeamUnit {
  key
  ships {
    count
    shipType {
      id
      name
      metaGroupId
      dogmaAttributes(ids: [422, 1692]) {
        attribute_id
        value
      }
    }
  }
  alliance {
    id
    name
    ticker
  }
  corporation {
    id
    name
    ticker
  }
  character {
    id
    name
  }
}
    `;
export const IntelTypeCountFieldsFragmentDoc = gql`
    fragment IntelTypeCountFields on IntelTypeCount {
  type {
    id
    name
    metaGroupId
  }
  count
  onGrid
  possiblePilots
}
    `;
export const IntelResultFieldsFragmentDoc = gql`
    fragment IntelResultFields on IntelResult {
  unrecognizedLines
  dscan {
    total
    onGrid
    offGrid
    shipCount
    capitalCount
    structureCount
    otherCount
    unknownTypeCount
    solarSystem {
      id
      name
      securityStatus
    }
    capitals {
      type {
        id
        name
        metaGroupId
        group {
          name
        }
      }
      distanceMeters
      possiblePilot
    }
    shipGroups {
      groupId
      groupName
      count
      types {
        ...IntelTypeCountFields
      }
    }
    structures {
      ...IntelTypeCountFields
    }
  }
  local {
    pilotCount
    unknownCount
    groups {
      alliance {
        id
        name
        ticker
      }
      corporation {
        id
        name
        ticker
      }
      pilotCount
      kills30d
      losses30d
    }
    pilots {
      name
      status
      character {
        id
      }
      corporation {
        id
        name
        ticker
      }
      alliance {
        id
        name
        ticker
      }
      lastActivity
      kills30d
      losses30d
      iskEfficiency30d
      iskDestroyed30d
      iskLost30d
      soloRatio30d
      topShips {
        type {
          id
          name
          metaGroupId
        }
        count
      }
      flags
      flagCounts {
        flag
        count
      }
      dscanShips {
        id
        name
        metaGroupId
      }
    }
  }
}
    ${IntelTypeCountFieldsFragmentDoc}`;
export const AllianceDocument = gql`
    query Alliance($id: Int!) {
  alliance(id: $id) {
    id
    name
    ticker
    date_founded
    memberCount
    corporationCount
    sovereigntySystemCount
    metrics {
      memberCountDelta7d
      corporationCountDelta7d
      memberCountGrowthRate7d
      corporationCountGrowthRate7d
    }
    executor {
      id
      name
    }
    createdByCorporation {
      id
      name
    }
    createdBy {
      id
      name
    }
  }
}
    `;

/**
 * __useAllianceQuery__
 *
 * To run a query within a React component, call `useAllianceQuery` and pass it any options that fit your needs.
 * When your component renders, `useAllianceQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useAllianceQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useAllianceQuery(baseOptions: Apollo.QueryHookOptions<AllianceQuery, AllianceQueryVariables> & ({ variables: AllianceQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<AllianceQuery, AllianceQueryVariables>(AllianceDocument, options);
      }
export function useAllianceLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<AllianceQuery, AllianceQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<AllianceQuery, AllianceQueryVariables>(AllianceDocument, options);
        }
// @ts-ignore
export function useAllianceSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<AllianceQuery, AllianceQueryVariables>): Apollo.UseSuspenseQueryResult<AllianceQuery, AllianceQueryVariables>;
export function useAllianceSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AllianceQuery, AllianceQueryVariables>): Apollo.UseSuspenseQueryResult<AllianceQuery | undefined, AllianceQueryVariables>;
export function useAllianceSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AllianceQuery, AllianceQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<AllianceQuery, AllianceQueryVariables>(AllianceDocument, options);
        }
export type AllianceQueryHookResult = ReturnType<typeof useAllianceQuery>;
export type AllianceLazyQueryHookResult = ReturnType<typeof useAllianceLazyQuery>;
export type AllianceSuspenseQueryHookResult = ReturnType<typeof useAllianceSuspenseQuery>;
export type AllianceQueryResult = Apollo.QueryResult<AllianceQuery, AllianceQueryVariables>;
export const AllianceGrowthDocument = gql`
    query AllianceGrowth($id: Int!, $days: Int) {
  alliance(id: $id) {
    id
    snapshots(days: $days) {
      date
      memberCount
      corporationCount
    }
  }
}
    `;

/**
 * __useAllianceGrowthQuery__
 *
 * To run a query within a React component, call `useAllianceGrowthQuery` and pass it any options that fit your needs.
 * When your component renders, `useAllianceGrowthQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useAllianceGrowthQuery({
 *   variables: {
 *      id: // value for 'id'
 *      days: // value for 'days'
 *   },
 * });
 */
export function useAllianceGrowthQuery(baseOptions: Apollo.QueryHookOptions<AllianceGrowthQuery, AllianceGrowthQueryVariables> & ({ variables: AllianceGrowthQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<AllianceGrowthQuery, AllianceGrowthQueryVariables>(AllianceGrowthDocument, options);
      }
export function useAllianceGrowthLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<AllianceGrowthQuery, AllianceGrowthQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<AllianceGrowthQuery, AllianceGrowthQueryVariables>(AllianceGrowthDocument, options);
        }
// @ts-ignore
export function useAllianceGrowthSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<AllianceGrowthQuery, AllianceGrowthQueryVariables>): Apollo.UseSuspenseQueryResult<AllianceGrowthQuery, AllianceGrowthQueryVariables>;
export function useAllianceGrowthSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AllianceGrowthQuery, AllianceGrowthQueryVariables>): Apollo.UseSuspenseQueryResult<AllianceGrowthQuery | undefined, AllianceGrowthQueryVariables>;
export function useAllianceGrowthSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AllianceGrowthQuery, AllianceGrowthQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<AllianceGrowthQuery, AllianceGrowthQueryVariables>(AllianceGrowthDocument, options);
        }
export type AllianceGrowthQueryHookResult = ReturnType<typeof useAllianceGrowthQuery>;
export type AllianceGrowthLazyQueryHookResult = ReturnType<typeof useAllianceGrowthLazyQuery>;
export type AllianceGrowthSuspenseQueryHookResult = ReturnType<typeof useAllianceGrowthSuspenseQuery>;
export type AllianceGrowthQueryResult = Apollo.QueryResult<AllianceGrowthQuery, AllianceGrowthQueryVariables>;
export const AllianceCorporationsDocument = gql`
    query AllianceCorporations($filter: CorporationFilter) {
  corporations(filter: $filter) {
    items {
      id
      name
      ticker
      member_count
      ceo {
        id
        name
      }
    }
    pageInfo {
      currentPage
      totalPages
      totalCount
      hasNextPage
      hasPreviousPage
    }
  }
}
    `;

/**
 * __useAllianceCorporationsQuery__
 *
 * To run a query within a React component, call `useAllianceCorporationsQuery` and pass it any options that fit your needs.
 * When your component renders, `useAllianceCorporationsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useAllianceCorporationsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useAllianceCorporationsQuery(baseOptions?: Apollo.QueryHookOptions<AllianceCorporationsQuery, AllianceCorporationsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<AllianceCorporationsQuery, AllianceCorporationsQueryVariables>(AllianceCorporationsDocument, options);
      }
export function useAllianceCorporationsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<AllianceCorporationsQuery, AllianceCorporationsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<AllianceCorporationsQuery, AllianceCorporationsQueryVariables>(AllianceCorporationsDocument, options);
        }
// @ts-ignore
export function useAllianceCorporationsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<AllianceCorporationsQuery, AllianceCorporationsQueryVariables>): Apollo.UseSuspenseQueryResult<AllianceCorporationsQuery, AllianceCorporationsQueryVariables>;
export function useAllianceCorporationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AllianceCorporationsQuery, AllianceCorporationsQueryVariables>): Apollo.UseSuspenseQueryResult<AllianceCorporationsQuery | undefined, AllianceCorporationsQueryVariables>;
export function useAllianceCorporationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AllianceCorporationsQuery, AllianceCorporationsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<AllianceCorporationsQuery, AllianceCorporationsQueryVariables>(AllianceCorporationsDocument, options);
        }
export type AllianceCorporationsQueryHookResult = ReturnType<typeof useAllianceCorporationsQuery>;
export type AllianceCorporationsLazyQueryHookResult = ReturnType<typeof useAllianceCorporationsLazyQuery>;
export type AllianceCorporationsSuspenseQueryHookResult = ReturnType<typeof useAllianceCorporationsSuspenseQuery>;
export type AllianceCorporationsQueryResult = Apollo.QueryResult<AllianceCorporationsQuery, AllianceCorporationsQueryVariables>;
export const AllianceKillmailsDocument = gql`
    query AllianceKillmails($filter: KillmailFilter) {
  killmails(filter: $filter) {
    items {
      id
      killmailTime
      totalValue
      attackerCount
      solo
      npc
      isWarRelated
      victim {
        character {
          id
          name
        }
        corporation {
          id
          name
        }
        alliance {
          id
          name
        }
        shipType {
          id
          name
          group {
            name
          }
          metaGroupId
          dogmaAttributes(ids: [422, 1692]) {
            attribute_id
            value
          }
        }
        damageTaken
      }
      finalBlow {
        character {
          id
          name
        }
        corporation {
          id
          name
        }
        alliance {
          id
          name
        }
      }
      attackers {
        character {
          id
          name
        }
        corporation {
          id
          name
        }
        alliance {
          id
          name
        }
      }
      solarSystem {
        id
        name
        securityStatus
        constellation {
          id
          name
          region {
            id
            name
          }
        }
      }
    }
    pageInfo {
      hasNextPage
      hasPreviousPage
      currentPage
      totalPages
      totalCount
    }
  }
}
    `;

/**
 * __useAllianceKillmailsQuery__
 *
 * To run a query within a React component, call `useAllianceKillmailsQuery` and pass it any options that fit your needs.
 * When your component renders, `useAllianceKillmailsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useAllianceKillmailsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useAllianceKillmailsQuery(baseOptions?: Apollo.QueryHookOptions<AllianceKillmailsQuery, AllianceKillmailsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<AllianceKillmailsQuery, AllianceKillmailsQueryVariables>(AllianceKillmailsDocument, options);
      }
export function useAllianceKillmailsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<AllianceKillmailsQuery, AllianceKillmailsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<AllianceKillmailsQuery, AllianceKillmailsQueryVariables>(AllianceKillmailsDocument, options);
        }
// @ts-ignore
export function useAllianceKillmailsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<AllianceKillmailsQuery, AllianceKillmailsQueryVariables>): Apollo.UseSuspenseQueryResult<AllianceKillmailsQuery, AllianceKillmailsQueryVariables>;
export function useAllianceKillmailsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AllianceKillmailsQuery, AllianceKillmailsQueryVariables>): Apollo.UseSuspenseQueryResult<AllianceKillmailsQuery | undefined, AllianceKillmailsQueryVariables>;
export function useAllianceKillmailsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AllianceKillmailsQuery, AllianceKillmailsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<AllianceKillmailsQuery, AllianceKillmailsQueryVariables>(AllianceKillmailsDocument, options);
        }
export type AllianceKillmailsQueryHookResult = ReturnType<typeof useAllianceKillmailsQuery>;
export type AllianceKillmailsLazyQueryHookResult = ReturnType<typeof useAllianceKillmailsLazyQuery>;
export type AllianceKillmailsSuspenseQueryHookResult = ReturnType<typeof useAllianceKillmailsSuspenseQuery>;
export type AllianceKillmailsQueryResult = Apollo.QueryResult<AllianceKillmailsQuery, AllianceKillmailsQueryVariables>;
export const AllianceTopAllianceTargetsDocument = gql`
    query AllianceTopAllianceTargets($allianceId: Int!, $filter: TopTargetFilter) {
  allianceTopAllianceTargets(allianceId: $allianceId, filter: $filter) {
    killCount
    alliance {
      id
      name
      ticker
    }
  }
}
    `;

/**
 * __useAllianceTopAllianceTargetsQuery__
 *
 * To run a query within a React component, call `useAllianceTopAllianceTargetsQuery` and pass it any options that fit your needs.
 * When your component renders, `useAllianceTopAllianceTargetsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useAllianceTopAllianceTargetsQuery({
 *   variables: {
 *      allianceId: // value for 'allianceId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useAllianceTopAllianceTargetsQuery(baseOptions: Apollo.QueryHookOptions<AllianceTopAllianceTargetsQuery, AllianceTopAllianceTargetsQueryVariables> & ({ variables: AllianceTopAllianceTargetsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<AllianceTopAllianceTargetsQuery, AllianceTopAllianceTargetsQueryVariables>(AllianceTopAllianceTargetsDocument, options);
      }
export function useAllianceTopAllianceTargetsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<AllianceTopAllianceTargetsQuery, AllianceTopAllianceTargetsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<AllianceTopAllianceTargetsQuery, AllianceTopAllianceTargetsQueryVariables>(AllianceTopAllianceTargetsDocument, options);
        }
// @ts-ignore
export function useAllianceTopAllianceTargetsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<AllianceTopAllianceTargetsQuery, AllianceTopAllianceTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<AllianceTopAllianceTargetsQuery, AllianceTopAllianceTargetsQueryVariables>;
export function useAllianceTopAllianceTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AllianceTopAllianceTargetsQuery, AllianceTopAllianceTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<AllianceTopAllianceTargetsQuery | undefined, AllianceTopAllianceTargetsQueryVariables>;
export function useAllianceTopAllianceTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AllianceTopAllianceTargetsQuery, AllianceTopAllianceTargetsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<AllianceTopAllianceTargetsQuery, AllianceTopAllianceTargetsQueryVariables>(AllianceTopAllianceTargetsDocument, options);
        }
export type AllianceTopAllianceTargetsQueryHookResult = ReturnType<typeof useAllianceTopAllianceTargetsQuery>;
export type AllianceTopAllianceTargetsLazyQueryHookResult = ReturnType<typeof useAllianceTopAllianceTargetsLazyQuery>;
export type AllianceTopAllianceTargetsSuspenseQueryHookResult = ReturnType<typeof useAllianceTopAllianceTargetsSuspenseQuery>;
export type AllianceTopAllianceTargetsQueryResult = Apollo.QueryResult<AllianceTopAllianceTargetsQuery, AllianceTopAllianceTargetsQueryVariables>;
export const AllianceTopCorporationTargetsDocument = gql`
    query AllianceTopCorporationTargets($allianceId: Int!, $filter: TopTargetFilter) {
  allianceTopCorporationTargets(allianceId: $allianceId, filter: $filter) {
    killCount
    corporation {
      id
      name
      ticker
    }
  }
}
    `;

/**
 * __useAllianceTopCorporationTargetsQuery__
 *
 * To run a query within a React component, call `useAllianceTopCorporationTargetsQuery` and pass it any options that fit your needs.
 * When your component renders, `useAllianceTopCorporationTargetsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useAllianceTopCorporationTargetsQuery({
 *   variables: {
 *      allianceId: // value for 'allianceId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useAllianceTopCorporationTargetsQuery(baseOptions: Apollo.QueryHookOptions<AllianceTopCorporationTargetsQuery, AllianceTopCorporationTargetsQueryVariables> & ({ variables: AllianceTopCorporationTargetsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<AllianceTopCorporationTargetsQuery, AllianceTopCorporationTargetsQueryVariables>(AllianceTopCorporationTargetsDocument, options);
      }
export function useAllianceTopCorporationTargetsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<AllianceTopCorporationTargetsQuery, AllianceTopCorporationTargetsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<AllianceTopCorporationTargetsQuery, AllianceTopCorporationTargetsQueryVariables>(AllianceTopCorporationTargetsDocument, options);
        }
// @ts-ignore
export function useAllianceTopCorporationTargetsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<AllianceTopCorporationTargetsQuery, AllianceTopCorporationTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<AllianceTopCorporationTargetsQuery, AllianceTopCorporationTargetsQueryVariables>;
export function useAllianceTopCorporationTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AllianceTopCorporationTargetsQuery, AllianceTopCorporationTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<AllianceTopCorporationTargetsQuery | undefined, AllianceTopCorporationTargetsQueryVariables>;
export function useAllianceTopCorporationTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AllianceTopCorporationTargetsQuery, AllianceTopCorporationTargetsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<AllianceTopCorporationTargetsQuery, AllianceTopCorporationTargetsQueryVariables>(AllianceTopCorporationTargetsDocument, options);
        }
export type AllianceTopCorporationTargetsQueryHookResult = ReturnType<typeof useAllianceTopCorporationTargetsQuery>;
export type AllianceTopCorporationTargetsLazyQueryHookResult = ReturnType<typeof useAllianceTopCorporationTargetsLazyQuery>;
export type AllianceTopCorporationTargetsSuspenseQueryHookResult = ReturnType<typeof useAllianceTopCorporationTargetsSuspenseQuery>;
export type AllianceTopCorporationTargetsQueryResult = Apollo.QueryResult<AllianceTopCorporationTargetsQuery, AllianceTopCorporationTargetsQueryVariables>;
export const AllianceTopShipTargetsDocument = gql`
    query AllianceTopShipTargets($allianceId: Int!, $filter: TopTargetFilter) {
  allianceTopShipTargets(allianceId: $allianceId, filter: $filter) {
    killCount
    shipType {
      id
      name
      metaGroupId
      dogmaAttributes(ids: [422, 1692]) {
        attribute_id
        value
      }
    }
  }
}
    `;

/**
 * __useAllianceTopShipTargetsQuery__
 *
 * To run a query within a React component, call `useAllianceTopShipTargetsQuery` and pass it any options that fit your needs.
 * When your component renders, `useAllianceTopShipTargetsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useAllianceTopShipTargetsQuery({
 *   variables: {
 *      allianceId: // value for 'allianceId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useAllianceTopShipTargetsQuery(baseOptions: Apollo.QueryHookOptions<AllianceTopShipTargetsQuery, AllianceTopShipTargetsQueryVariables> & ({ variables: AllianceTopShipTargetsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<AllianceTopShipTargetsQuery, AllianceTopShipTargetsQueryVariables>(AllianceTopShipTargetsDocument, options);
      }
export function useAllianceTopShipTargetsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<AllianceTopShipTargetsQuery, AllianceTopShipTargetsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<AllianceTopShipTargetsQuery, AllianceTopShipTargetsQueryVariables>(AllianceTopShipTargetsDocument, options);
        }
// @ts-ignore
export function useAllianceTopShipTargetsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<AllianceTopShipTargetsQuery, AllianceTopShipTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<AllianceTopShipTargetsQuery, AllianceTopShipTargetsQueryVariables>;
export function useAllianceTopShipTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AllianceTopShipTargetsQuery, AllianceTopShipTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<AllianceTopShipTargetsQuery | undefined, AllianceTopShipTargetsQueryVariables>;
export function useAllianceTopShipTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AllianceTopShipTargetsQuery, AllianceTopShipTargetsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<AllianceTopShipTargetsQuery, AllianceTopShipTargetsQueryVariables>(AllianceTopShipTargetsDocument, options);
        }
export type AllianceTopShipTargetsQueryHookResult = ReturnType<typeof useAllianceTopShipTargetsQuery>;
export type AllianceTopShipTargetsLazyQueryHookResult = ReturnType<typeof useAllianceTopShipTargetsLazyQuery>;
export type AllianceTopShipTargetsSuspenseQueryHookResult = ReturnType<typeof useAllianceTopShipTargetsSuspenseQuery>;
export type AllianceTopShipTargetsQueryResult = Apollo.QueryResult<AllianceTopShipTargetsQuery, AllianceTopShipTargetsQueryVariables>;
export const AllianceTopShipsDocument = gql`
    query AllianceTopShips($allianceId: Int!, $filter: TopTargetFilter) {
  allianceTopShips(allianceId: $allianceId, filter: $filter) {
    killCount
    shipType {
      id
      name
      metaGroupId
      dogmaAttributes(ids: [422, 1692]) {
        attribute_id
        value
      }
    }
  }
}
    `;

/**
 * __useAllianceTopShipsQuery__
 *
 * To run a query within a React component, call `useAllianceTopShipsQuery` and pass it any options that fit your needs.
 * When your component renders, `useAllianceTopShipsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useAllianceTopShipsQuery({
 *   variables: {
 *      allianceId: // value for 'allianceId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useAllianceTopShipsQuery(baseOptions: Apollo.QueryHookOptions<AllianceTopShipsQuery, AllianceTopShipsQueryVariables> & ({ variables: AllianceTopShipsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<AllianceTopShipsQuery, AllianceTopShipsQueryVariables>(AllianceTopShipsDocument, options);
      }
export function useAllianceTopShipsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<AllianceTopShipsQuery, AllianceTopShipsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<AllianceTopShipsQuery, AllianceTopShipsQueryVariables>(AllianceTopShipsDocument, options);
        }
// @ts-ignore
export function useAllianceTopShipsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<AllianceTopShipsQuery, AllianceTopShipsQueryVariables>): Apollo.UseSuspenseQueryResult<AllianceTopShipsQuery, AllianceTopShipsQueryVariables>;
export function useAllianceTopShipsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AllianceTopShipsQuery, AllianceTopShipsQueryVariables>): Apollo.UseSuspenseQueryResult<AllianceTopShipsQuery | undefined, AllianceTopShipsQueryVariables>;
export function useAllianceTopShipsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AllianceTopShipsQuery, AllianceTopShipsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<AllianceTopShipsQuery, AllianceTopShipsQueryVariables>(AllianceTopShipsDocument, options);
        }
export type AllianceTopShipsQueryHookResult = ReturnType<typeof useAllianceTopShipsQuery>;
export type AllianceTopShipsLazyQueryHookResult = ReturnType<typeof useAllianceTopShipsLazyQuery>;
export type AllianceTopShipsSuspenseQueryHookResult = ReturnType<typeof useAllianceTopShipsSuspenseQuery>;
export type AllianceTopShipsQueryResult = Apollo.QueryResult<AllianceTopShipsQuery, AllianceTopShipsQueryVariables>;
export const AllianceTopCharactersDocument = gql`
    query AllianceTopCharacters($allianceId: Int!, $filter: TopTargetFilter) {
  allianceTopCharacters(allianceId: $allianceId, filter: $filter) {
    killCount
    character {
      id
      name
      securityStatus
      corporation {
        id
        name
      }
      alliance {
        id
        name
      }
    }
  }
}
    `;

/**
 * __useAllianceTopCharactersQuery__
 *
 * To run a query within a React component, call `useAllianceTopCharactersQuery` and pass it any options that fit your needs.
 * When your component renders, `useAllianceTopCharactersQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useAllianceTopCharactersQuery({
 *   variables: {
 *      allianceId: // value for 'allianceId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useAllianceTopCharactersQuery(baseOptions: Apollo.QueryHookOptions<AllianceTopCharactersQuery, AllianceTopCharactersQueryVariables> & ({ variables: AllianceTopCharactersQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<AllianceTopCharactersQuery, AllianceTopCharactersQueryVariables>(AllianceTopCharactersDocument, options);
      }
export function useAllianceTopCharactersLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<AllianceTopCharactersQuery, AllianceTopCharactersQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<AllianceTopCharactersQuery, AllianceTopCharactersQueryVariables>(AllianceTopCharactersDocument, options);
        }
// @ts-ignore
export function useAllianceTopCharactersSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<AllianceTopCharactersQuery, AllianceTopCharactersQueryVariables>): Apollo.UseSuspenseQueryResult<AllianceTopCharactersQuery, AllianceTopCharactersQueryVariables>;
export function useAllianceTopCharactersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AllianceTopCharactersQuery, AllianceTopCharactersQueryVariables>): Apollo.UseSuspenseQueryResult<AllianceTopCharactersQuery | undefined, AllianceTopCharactersQueryVariables>;
export function useAllianceTopCharactersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AllianceTopCharactersQuery, AllianceTopCharactersQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<AllianceTopCharactersQuery, AllianceTopCharactersQueryVariables>(AllianceTopCharactersDocument, options);
        }
export type AllianceTopCharactersQueryHookResult = ReturnType<typeof useAllianceTopCharactersQuery>;
export type AllianceTopCharactersLazyQueryHookResult = ReturnType<typeof useAllianceTopCharactersLazyQuery>;
export type AllianceTopCharactersSuspenseQueryHookResult = ReturnType<typeof useAllianceTopCharactersSuspenseQuery>;
export type AllianceTopCharactersQueryResult = Apollo.QueryResult<AllianceTopCharactersQuery, AllianceTopCharactersQueryVariables>;
export const AlliancesDocument = gql`
    query Alliances($filter: AllianceFilter) {
  alliances(filter: $filter) {
    items {
      id
      name
      ticker
      date_founded
      memberCount
      corporationCount
      sovereigntySystemCount
      metrics {
        memberCountDelta7d
        corporationCountDelta7d
        memberCountGrowthRate7d
      }
    }
    pageInfo {
      currentPage
      totalPages
      totalCount
      hasNextPage
      hasPreviousPage
    }
  }
}
    `;

/**
 * __useAlliancesQuery__
 *
 * To run a query within a React component, call `useAlliancesQuery` and pass it any options that fit your needs.
 * When your component renders, `useAlliancesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useAlliancesQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useAlliancesQuery(baseOptions?: Apollo.QueryHookOptions<AlliancesQuery, AlliancesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<AlliancesQuery, AlliancesQueryVariables>(AlliancesDocument, options);
      }
export function useAlliancesLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<AlliancesQuery, AlliancesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<AlliancesQuery, AlliancesQueryVariables>(AlliancesDocument, options);
        }
// @ts-ignore
export function useAlliancesSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<AlliancesQuery, AlliancesQueryVariables>): Apollo.UseSuspenseQueryResult<AlliancesQuery, AlliancesQueryVariables>;
export function useAlliancesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AlliancesQuery, AlliancesQueryVariables>): Apollo.UseSuspenseQueryResult<AlliancesQuery | undefined, AlliancesQueryVariables>;
export function useAlliancesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<AlliancesQuery, AlliancesQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<AlliancesQuery, AlliancesQueryVariables>(AlliancesDocument, options);
        }
export type AlliancesQueryHookResult = ReturnType<typeof useAlliancesQuery>;
export type AlliancesLazyQueryHookResult = ReturnType<typeof useAlliancesLazyQuery>;
export type AlliancesSuspenseQueryHookResult = ReturnType<typeof useAlliancesSuspenseQuery>;
export type AlliancesQueryResult = Apollo.QueryResult<AlliancesQuery, AlliancesQueryVariables>;
export const ActiveUsersUpdatesDocument = gql`
    subscription ActiveUsersUpdates {
  activeUsersUpdates {
    count
    timestamp
  }
}
    `;

/**
 * __useActiveUsersUpdatesSubscription__
 *
 * To run a query within a React component, call `useActiveUsersUpdatesSubscription` and pass it any options that fit your needs.
 * When your component renders, `useActiveUsersUpdatesSubscription` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the subscription, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useActiveUsersUpdatesSubscription({
 *   variables: {
 *   },
 * });
 */
export function useActiveUsersUpdatesSubscription(baseOptions?: Apollo.SubscriptionHookOptions<ActiveUsersUpdatesSubscription, ActiveUsersUpdatesSubscriptionVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useSubscription<ActiveUsersUpdatesSubscription, ActiveUsersUpdatesSubscriptionVariables>(ActiveUsersUpdatesDocument, options);
      }
export type ActiveUsersUpdatesSubscriptionHookResult = ReturnType<typeof useActiveUsersUpdatesSubscription>;
export type ActiveUsersUpdatesSubscriptionResult = Apollo.SubscriptionResult<ActiveUsersUpdatesSubscription>;
export const ActiveUsersCountDocument = gql`
    query ActiveUsersCount {
  activeUsersCount
}
    `;

/**
 * __useActiveUsersCountQuery__
 *
 * To run a query within a React component, call `useActiveUsersCountQuery` and pass it any options that fit your needs.
 * When your component renders, `useActiveUsersCountQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useActiveUsersCountQuery({
 *   variables: {
 *   },
 * });
 */
export function useActiveUsersCountQuery(baseOptions?: Apollo.QueryHookOptions<ActiveUsersCountQuery, ActiveUsersCountQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<ActiveUsersCountQuery, ActiveUsersCountQueryVariables>(ActiveUsersCountDocument, options);
      }
export function useActiveUsersCountLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<ActiveUsersCountQuery, ActiveUsersCountQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<ActiveUsersCountQuery, ActiveUsersCountQueryVariables>(ActiveUsersCountDocument, options);
        }
// @ts-ignore
export function useActiveUsersCountSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<ActiveUsersCountQuery, ActiveUsersCountQueryVariables>): Apollo.UseSuspenseQueryResult<ActiveUsersCountQuery, ActiveUsersCountQueryVariables>;
export function useActiveUsersCountSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ActiveUsersCountQuery, ActiveUsersCountQueryVariables>): Apollo.UseSuspenseQueryResult<ActiveUsersCountQuery | undefined, ActiveUsersCountQueryVariables>;
export function useActiveUsersCountSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ActiveUsersCountQuery, ActiveUsersCountQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<ActiveUsersCountQuery, ActiveUsersCountQueryVariables>(ActiveUsersCountDocument, options);
        }
export type ActiveUsersCountQueryHookResult = ReturnType<typeof useActiveUsersCountQuery>;
export type ActiveUsersCountLazyQueryHookResult = ReturnType<typeof useActiveUsersCountLazyQuery>;
export type ActiveUsersCountSuspenseQueryHookResult = ReturnType<typeof useActiveUsersCountSuspenseQuery>;
export type ActiveUsersCountQueryResult = Apollo.QueryResult<ActiveUsersCountQuery, ActiveUsersCountQueryVariables>;
export const LoginDocument = gql`
    mutation Login($returnTo: String) {
  login(returnTo: $returnTo) {
    url
    state
  }
}
    `;
export type LoginMutationFn = Apollo.MutationFunction<LoginMutation, LoginMutationVariables>;

/**
 * __useLoginMutation__
 *
 * To run a mutation, you first call `useLoginMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useLoginMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [loginMutation, { data, loading, error }] = useLoginMutation({
 *   variables: {
 *      returnTo: // value for 'returnTo'
 *   },
 * });
 */
export function useLoginMutation(baseOptions?: Apollo.MutationHookOptions<LoginMutation, LoginMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<LoginMutation, LoginMutationVariables>(LoginDocument, options);
      }
export type LoginMutationHookResult = ReturnType<typeof useLoginMutation>;
export type LoginMutationResult = Apollo.MutationResult<LoginMutation>;
export type LoginMutationOptions = Apollo.BaseMutationOptions<LoginMutation, LoginMutationVariables>;
export const RefreshSessionDocument = gql`
    mutation RefreshSession {
  refreshSession {
    accessToken
    expiresIn
    user {
      id
      name
      email
      createdAt
    }
  }
}
    `;
export type RefreshSessionMutationFn = Apollo.MutationFunction<RefreshSessionMutation, RefreshSessionMutationVariables>;

/**
 * __useRefreshSessionMutation__
 *
 * To run a mutation, you first call `useRefreshSessionMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRefreshSessionMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [refreshSessionMutation, { data, loading, error }] = useRefreshSessionMutation({
 *   variables: {
 *   },
 * });
 */
export function useRefreshSessionMutation(baseOptions?: Apollo.MutationHookOptions<RefreshSessionMutation, RefreshSessionMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<RefreshSessionMutation, RefreshSessionMutationVariables>(RefreshSessionDocument, options);
      }
export type RefreshSessionMutationHookResult = ReturnType<typeof useRefreshSessionMutation>;
export type RefreshSessionMutationResult = Apollo.MutationResult<RefreshSessionMutation>;
export type RefreshSessionMutationOptions = Apollo.BaseMutationOptions<RefreshSessionMutation, RefreshSessionMutationVariables>;
export const LogoutDocument = gql`
    mutation Logout {
  logout
}
    `;
export type LogoutMutationFn = Apollo.MutationFunction<LogoutMutation, LogoutMutationVariables>;

/**
 * __useLogoutMutation__
 *
 * To run a mutation, you first call `useLogoutMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useLogoutMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [logoutMutation, { data, loading, error }] = useLogoutMutation({
 *   variables: {
 *   },
 * });
 */
export function useLogoutMutation(baseOptions?: Apollo.MutationHookOptions<LogoutMutation, LogoutMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<LogoutMutation, LogoutMutationVariables>(LogoutDocument, options);
      }
export type LogoutMutationHookResult = ReturnType<typeof useLogoutMutation>;
export type LogoutMutationResult = Apollo.MutationResult<LogoutMutation>;
export type LogoutMutationOptions = Apollo.BaseMutationOptions<LogoutMutation, LogoutMutationVariables>;
export const MySessionsDocument = gql`
    query MySessions {
  mySessions {
    id
    createdAt
    lastSeenAt
    expiresAt
    userAgent
    ip
    current
  }
}
    `;

/**
 * __useMySessionsQuery__
 *
 * To run a query within a React component, call `useMySessionsQuery` and pass it any options that fit your needs.
 * When your component renders, `useMySessionsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useMySessionsQuery({
 *   variables: {
 *   },
 * });
 */
export function useMySessionsQuery(baseOptions?: Apollo.QueryHookOptions<MySessionsQuery, MySessionsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<MySessionsQuery, MySessionsQueryVariables>(MySessionsDocument, options);
      }
export function useMySessionsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<MySessionsQuery, MySessionsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<MySessionsQuery, MySessionsQueryVariables>(MySessionsDocument, options);
        }
// @ts-ignore
export function useMySessionsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<MySessionsQuery, MySessionsQueryVariables>): Apollo.UseSuspenseQueryResult<MySessionsQuery, MySessionsQueryVariables>;
export function useMySessionsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MySessionsQuery, MySessionsQueryVariables>): Apollo.UseSuspenseQueryResult<MySessionsQuery | undefined, MySessionsQueryVariables>;
export function useMySessionsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MySessionsQuery, MySessionsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<MySessionsQuery, MySessionsQueryVariables>(MySessionsDocument, options);
        }
export type MySessionsQueryHookResult = ReturnType<typeof useMySessionsQuery>;
export type MySessionsLazyQueryHookResult = ReturnType<typeof useMySessionsLazyQuery>;
export type MySessionsSuspenseQueryHookResult = ReturnType<typeof useMySessionsSuspenseQuery>;
export type MySessionsQueryResult = Apollo.QueryResult<MySessionsQuery, MySessionsQueryVariables>;
export const RevokeSessionDocument = gql`
    mutation RevokeSession($id: ID!) {
  revokeSession(id: $id)
}
    `;
export type RevokeSessionMutationFn = Apollo.MutationFunction<RevokeSessionMutation, RevokeSessionMutationVariables>;

/**
 * __useRevokeSessionMutation__
 *
 * To run a mutation, you first call `useRevokeSessionMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRevokeSessionMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [revokeSessionMutation, { data, loading, error }] = useRevokeSessionMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useRevokeSessionMutation(baseOptions?: Apollo.MutationHookOptions<RevokeSessionMutation, RevokeSessionMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<RevokeSessionMutation, RevokeSessionMutationVariables>(RevokeSessionDocument, options);
      }
export type RevokeSessionMutationHookResult = ReturnType<typeof useRevokeSessionMutation>;
export type RevokeSessionMutationResult = Apollo.MutationResult<RevokeSessionMutation>;
export type RevokeSessionMutationOptions = Apollo.BaseMutationOptions<RevokeSessionMutation, RevokeSessionMutationVariables>;
export const BattleReportDocument = gql`
    query BattleReport($id: ID!) {
  battleReport(id: $id) {
    id
    createdAt
    ranges {
      solarSystem {
        id
        name
        securityStatus
        constellation {
          region {
            id
            name
          }
        }
      }
      start
      end
      killCount
      pilotCount
      iskLost
      firstKillAt
      lastKillAt
    }
    summary {
      killCount
      pilotCount
      iskLost
      firstKillAt
      lastKillAt
    }
    teams
    canEdit
    views
    creator {
      characterId
      name
    }
    units {
      key
      alliance {
        id
        name
        ticker
      }
      corporation {
        id
        name
        ticker
      }
      character {
        id
        name
      }
      pilots
      iskLost
      shipsLost
      damageDealt
    }
    pilots {
      characterId
      character {
        id
        name
      }
      unitKey
      corporationId
      corporation {
        id
        name
        ticker
      }
      alliance {
        id
        name
        ticker
      }
      ships {
        shipType {
          id
          name
          metaGroupId
          dogmaAttributes(ids: [422, 1692]) {
            attribute_id
            value
          }
        }
        damageDealt
        kills
        lossValue
        lossKillmailId
        damageTaken
      }
    }
    ships {
      unitKey
      shipType {
        id
        name
        group {
          id
          name
        }
        metaGroupId
        dogmaAttributes(ids: [422, 1692]) {
          attribute_id
          value
        }
      }
      pilots
      lost
      iskLost
    }
    losses {
      killmailId
      time
      unitKey
      attackerUnitKeys
      character {
        id
        name
      }
      corporationId
      corporation {
        id
        name
        ticker
      }
      alliance {
        id
        name
        ticker
      }
      shipType {
        id
        name
        group {
          id
          name
        }
        metaGroupId
        dogmaAttributes(ids: [422, 1692]) {
          attribute_id
          value
        }
      }
      value
      damageTaken
      solarSystem {
        id
        name
        securityStatus
      }
    }
  }
}
    `;

/**
 * __useBattleReportQuery__
 *
 * To run a query within a React component, call `useBattleReportQuery` and pass it any options that fit your needs.
 * When your component renders, `useBattleReportQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useBattleReportQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useBattleReportQuery(baseOptions: Apollo.QueryHookOptions<BattleReportQuery, BattleReportQueryVariables> & ({ variables: BattleReportQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<BattleReportQuery, BattleReportQueryVariables>(BattleReportDocument, options);
      }
export function useBattleReportLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<BattleReportQuery, BattleReportQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<BattleReportQuery, BattleReportQueryVariables>(BattleReportDocument, options);
        }
// @ts-ignore
export function useBattleReportSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<BattleReportQuery, BattleReportQueryVariables>): Apollo.UseSuspenseQueryResult<BattleReportQuery, BattleReportQueryVariables>;
export function useBattleReportSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<BattleReportQuery, BattleReportQueryVariables>): Apollo.UseSuspenseQueryResult<BattleReportQuery | undefined, BattleReportQueryVariables>;
export function useBattleReportSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<BattleReportQuery, BattleReportQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<BattleReportQuery, BattleReportQueryVariables>(BattleReportDocument, options);
        }
export type BattleReportQueryHookResult = ReturnType<typeof useBattleReportQuery>;
export type BattleReportLazyQueryHookResult = ReturnType<typeof useBattleReportLazyQuery>;
export type BattleReportSuspenseQueryHookResult = ReturnType<typeof useBattleReportSuspenseQuery>;
export type BattleReportQueryResult = Apollo.QueryResult<BattleReportQuery, BattleReportQueryVariables>;
export const CreateBattleReportDocument = gql`
    mutation CreateBattleReport($ranges: [BattleReportRangeInput!]!) {
  createBattleReport(ranges: $ranges) {
    id
  }
}
    `;
export type CreateBattleReportMutationFn = Apollo.MutationFunction<CreateBattleReportMutation, CreateBattleReportMutationVariables>;

/**
 * __useCreateBattleReportMutation__
 *
 * To run a mutation, you first call `useCreateBattleReportMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useCreateBattleReportMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [createBattleReportMutation, { data, loading, error }] = useCreateBattleReportMutation({
 *   variables: {
 *      ranges: // value for 'ranges'
 *   },
 * });
 */
export function useCreateBattleReportMutation(baseOptions?: Apollo.MutationHookOptions<CreateBattleReportMutation, CreateBattleReportMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<CreateBattleReportMutation, CreateBattleReportMutationVariables>(CreateBattleReportDocument, options);
      }
export type CreateBattleReportMutationHookResult = ReturnType<typeof useCreateBattleReportMutation>;
export type CreateBattleReportMutationResult = Apollo.MutationResult<CreateBattleReportMutation>;
export type CreateBattleReportMutationOptions = Apollo.BaseMutationOptions<CreateBattleReportMutation, CreateBattleReportMutationVariables>;
export const BattleReportsDocument = gql`
    query BattleReports($page: Int) {
  battleReports(page: $page) {
    items {
      id
      createdAt
      start
      end
      solarSystems {
        id
        name
        securityStatus
        constellation {
          region {
            id
            name
          }
        }
      }
      teams {
        ...BattleReportTeamUnitFields
      }
      kills
      pilots
      iskDestroyed
      views
    }
    pageInfo {
      currentPage
      totalPages
      totalCount
      hasNextPage
      hasPreviousPage
    }
  }
}
    ${BattleReportTeamUnitFieldsFragmentDoc}`;

/**
 * __useBattleReportsQuery__
 *
 * To run a query within a React component, call `useBattleReportsQuery` and pass it any options that fit your needs.
 * When your component renders, `useBattleReportsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useBattleReportsQuery({
 *   variables: {
 *      page: // value for 'page'
 *   },
 * });
 */
export function useBattleReportsQuery(baseOptions?: Apollo.QueryHookOptions<BattleReportsQuery, BattleReportsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<BattleReportsQuery, BattleReportsQueryVariables>(BattleReportsDocument, options);
      }
export function useBattleReportsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<BattleReportsQuery, BattleReportsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<BattleReportsQuery, BattleReportsQueryVariables>(BattleReportsDocument, options);
        }
// @ts-ignore
export function useBattleReportsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<BattleReportsQuery, BattleReportsQueryVariables>): Apollo.UseSuspenseQueryResult<BattleReportsQuery, BattleReportsQueryVariables>;
export function useBattleReportsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<BattleReportsQuery, BattleReportsQueryVariables>): Apollo.UseSuspenseQueryResult<BattleReportsQuery | undefined, BattleReportsQueryVariables>;
export function useBattleReportsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<BattleReportsQuery, BattleReportsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<BattleReportsQuery, BattleReportsQueryVariables>(BattleReportsDocument, options);
        }
export type BattleReportsQueryHookResult = ReturnType<typeof useBattleReportsQuery>;
export type BattleReportsLazyQueryHookResult = ReturnType<typeof useBattleReportsLazyQuery>;
export type BattleReportsSuspenseQueryHookResult = ReturnType<typeof useBattleReportsSuspenseQuery>;
export type BattleReportsQueryResult = Apollo.QueryResult<BattleReportsQuery, BattleReportsQueryVariables>;
export const RecordBattleReportViewDocument = gql`
    mutation RecordBattleReportView($id: ID!) {
  recordBattleReportView(id: $id)
}
    `;
export type RecordBattleReportViewMutationFn = Apollo.MutationFunction<RecordBattleReportViewMutation, RecordBattleReportViewMutationVariables>;

/**
 * __useRecordBattleReportViewMutation__
 *
 * To run a mutation, you first call `useRecordBattleReportViewMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRecordBattleReportViewMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [recordBattleReportViewMutation, { data, loading, error }] = useRecordBattleReportViewMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useRecordBattleReportViewMutation(baseOptions?: Apollo.MutationHookOptions<RecordBattleReportViewMutation, RecordBattleReportViewMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<RecordBattleReportViewMutation, RecordBattleReportViewMutationVariables>(RecordBattleReportViewDocument, options);
      }
export type RecordBattleReportViewMutationHookResult = ReturnType<typeof useRecordBattleReportViewMutation>;
export type RecordBattleReportViewMutationResult = Apollo.MutationResult<RecordBattleReportViewMutation>;
export type RecordBattleReportViewMutationOptions = Apollo.BaseMutationOptions<RecordBattleReportViewMutation, RecordBattleReportViewMutationVariables>;
export const UpdateBattleReportDocument = gql`
    mutation UpdateBattleReport($id: ID!, $ranges: [BattleReportRangeInput!]!, $teams: [[String!]!]) {
  updateBattleReport(id: $id, ranges: $ranges, teams: $teams) {
    id
    teams
  }
}
    `;
export type UpdateBattleReportMutationFn = Apollo.MutationFunction<UpdateBattleReportMutation, UpdateBattleReportMutationVariables>;

/**
 * __useUpdateBattleReportMutation__
 *
 * To run a mutation, you first call `useUpdateBattleReportMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUpdateBattleReportMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [updateBattleReportMutation, { data, loading, error }] = useUpdateBattleReportMutation({
 *   variables: {
 *      id: // value for 'id'
 *      ranges: // value for 'ranges'
 *      teams: // value for 'teams'
 *   },
 * });
 */
export function useUpdateBattleReportMutation(baseOptions?: Apollo.MutationHookOptions<UpdateBattleReportMutation, UpdateBattleReportMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UpdateBattleReportMutation, UpdateBattleReportMutationVariables>(UpdateBattleReportDocument, options);
      }
export type UpdateBattleReportMutationHookResult = ReturnType<typeof useUpdateBattleReportMutation>;
export type UpdateBattleReportMutationResult = Apollo.MutationResult<UpdateBattleReportMutation>;
export type UpdateBattleReportMutationOptions = Apollo.BaseMutationOptions<UpdateBattleReportMutation, UpdateBattleReportMutationVariables>;
export const DeleteBattleReportDocument = gql`
    mutation DeleteBattleReport($id: ID!) {
  deleteBattleReport(id: $id)
}
    `;
export type DeleteBattleReportMutationFn = Apollo.MutationFunction<DeleteBattleReportMutation, DeleteBattleReportMutationVariables>;

/**
 * __useDeleteBattleReportMutation__
 *
 * To run a mutation, you first call `useDeleteBattleReportMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useDeleteBattleReportMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [deleteBattleReportMutation, { data, loading, error }] = useDeleteBattleReportMutation({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useDeleteBattleReportMutation(baseOptions?: Apollo.MutationHookOptions<DeleteBattleReportMutation, DeleteBattleReportMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<DeleteBattleReportMutation, DeleteBattleReportMutationVariables>(DeleteBattleReportDocument, options);
      }
export type DeleteBattleReportMutationHookResult = ReturnType<typeof useDeleteBattleReportMutation>;
export type DeleteBattleReportMutationResult = Apollo.MutationResult<DeleteBattleReportMutation>;
export type DeleteBattleReportMutationOptions = Apollo.BaseMutationOptions<DeleteBattleReportMutation, DeleteBattleReportMutationVariables>;
export const BattleReportPreviewDocument = gql`
    query BattleReportPreview($ranges: [BattleReportRangeInput!]!) {
  battleReportPreview(ranges: $ranges) {
    killCount
    withinLimits
    ranges {
      killCount
      pilotCount
      iskLost
      firstKillAt
      lastKillAt
    }
  }
}
    `;

/**
 * __useBattleReportPreviewQuery__
 *
 * To run a query within a React component, call `useBattleReportPreviewQuery` and pass it any options that fit your needs.
 * When your component renders, `useBattleReportPreviewQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useBattleReportPreviewQuery({
 *   variables: {
 *      ranges: // value for 'ranges'
 *   },
 * });
 */
export function useBattleReportPreviewQuery(baseOptions: Apollo.QueryHookOptions<BattleReportPreviewQuery, BattleReportPreviewQueryVariables> & ({ variables: BattleReportPreviewQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<BattleReportPreviewQuery, BattleReportPreviewQueryVariables>(BattleReportPreviewDocument, options);
      }
export function useBattleReportPreviewLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<BattleReportPreviewQuery, BattleReportPreviewQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<BattleReportPreviewQuery, BattleReportPreviewQueryVariables>(BattleReportPreviewDocument, options);
        }
// @ts-ignore
export function useBattleReportPreviewSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<BattleReportPreviewQuery, BattleReportPreviewQueryVariables>): Apollo.UseSuspenseQueryResult<BattleReportPreviewQuery, BattleReportPreviewQueryVariables>;
export function useBattleReportPreviewSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<BattleReportPreviewQuery, BattleReportPreviewQueryVariables>): Apollo.UseSuspenseQueryResult<BattleReportPreviewQuery | undefined, BattleReportPreviewQueryVariables>;
export function useBattleReportPreviewSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<BattleReportPreviewQuery, BattleReportPreviewQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<BattleReportPreviewQuery, BattleReportPreviewQueryVariables>(BattleReportPreviewDocument, options);
        }
export type BattleReportPreviewQueryHookResult = ReturnType<typeof useBattleReportPreviewQuery>;
export type BattleReportPreviewLazyQueryHookResult = ReturnType<typeof useBattleReportPreviewLazyQuery>;
export type BattleReportPreviewSuspenseQueryHookResult = ReturnType<typeof useBattleReportPreviewSuspenseQuery>;
export type BattleReportPreviewQueryResult = Apollo.QueryResult<BattleReportPreviewQuery, BattleReportPreviewQueryVariables>;
export const CharacterDocument = gql`
    query Character($id: Int!) {
  character(id: $id) {
    id
    name
    birthday
    securityStatus
    description
    title
    characterTitle
    achievementScore
    updatedAt
    corporation {
      id
      name
      ticker
    }
    alliance {
      id
      name
      ticker
    }
  }
}
    `;

/**
 * __useCharacterQuery__
 *
 * To run a query within a React component, call `useCharacterQuery` and pass it any options that fit your needs.
 * When your component renders, `useCharacterQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCharacterQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useCharacterQuery(baseOptions: Apollo.QueryHookOptions<CharacterQuery, CharacterQueryVariables> & ({ variables: CharacterQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CharacterQuery, CharacterQueryVariables>(CharacterDocument, options);
      }
export function useCharacterLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CharacterQuery, CharacterQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CharacterQuery, CharacterQueryVariables>(CharacterDocument, options);
        }
// @ts-ignore
export function useCharacterSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CharacterQuery, CharacterQueryVariables>): Apollo.UseSuspenseQueryResult<CharacterQuery, CharacterQueryVariables>;
export function useCharacterSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CharacterQuery, CharacterQueryVariables>): Apollo.UseSuspenseQueryResult<CharacterQuery | undefined, CharacterQueryVariables>;
export function useCharacterSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CharacterQuery, CharacterQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CharacterQuery, CharacterQueryVariables>(CharacterDocument, options);
        }
export type CharacterQueryHookResult = ReturnType<typeof useCharacterQuery>;
export type CharacterLazyQueryHookResult = ReturnType<typeof useCharacterLazyQuery>;
export type CharacterSuspenseQueryHookResult = ReturnType<typeof useCharacterSuspenseQuery>;
export type CharacterQueryResult = Apollo.QueryResult<CharacterQuery, CharacterQueryVariables>;
export const CharacterCorporationHistoryDocument = gql`
    query CharacterCorporationHistory($characterId: Int!) {
  characterCorporationHistory(characterId: $characterId) {
    recordId
    corporationId
    startDate
    endDate
    isDeleted
    killLossTotals {
      kills
      losses
    }
    soloKills
    iskTotals {
      iskDestroyed
      iskLost
    }
    corporation {
      id
      name
      ticker
    }
  }
}
    `;

/**
 * __useCharacterCorporationHistoryQuery__
 *
 * To run a query within a React component, call `useCharacterCorporationHistoryQuery` and pass it any options that fit your needs.
 * When your component renders, `useCharacterCorporationHistoryQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCharacterCorporationHistoryQuery({
 *   variables: {
 *      characterId: // value for 'characterId'
 *   },
 * });
 */
export function useCharacterCorporationHistoryQuery(baseOptions: Apollo.QueryHookOptions<CharacterCorporationHistoryQuery, CharacterCorporationHistoryQueryVariables> & ({ variables: CharacterCorporationHistoryQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CharacterCorporationHistoryQuery, CharacterCorporationHistoryQueryVariables>(CharacterCorporationHistoryDocument, options);
      }
export function useCharacterCorporationHistoryLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CharacterCorporationHistoryQuery, CharacterCorporationHistoryQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CharacterCorporationHistoryQuery, CharacterCorporationHistoryQueryVariables>(CharacterCorporationHistoryDocument, options);
        }
// @ts-ignore
export function useCharacterCorporationHistorySuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CharacterCorporationHistoryQuery, CharacterCorporationHistoryQueryVariables>): Apollo.UseSuspenseQueryResult<CharacterCorporationHistoryQuery, CharacterCorporationHistoryQueryVariables>;
export function useCharacterCorporationHistorySuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CharacterCorporationHistoryQuery, CharacterCorporationHistoryQueryVariables>): Apollo.UseSuspenseQueryResult<CharacterCorporationHistoryQuery | undefined, CharacterCorporationHistoryQueryVariables>;
export function useCharacterCorporationHistorySuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CharacterCorporationHistoryQuery, CharacterCorporationHistoryQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CharacterCorporationHistoryQuery, CharacterCorporationHistoryQueryVariables>(CharacterCorporationHistoryDocument, options);
        }
export type CharacterCorporationHistoryQueryHookResult = ReturnType<typeof useCharacterCorporationHistoryQuery>;
export type CharacterCorporationHistoryLazyQueryHookResult = ReturnType<typeof useCharacterCorporationHistoryLazyQuery>;
export type CharacterCorporationHistorySuspenseQueryHookResult = ReturnType<typeof useCharacterCorporationHistorySuspenseQuery>;
export type CharacterCorporationHistoryQueryResult = Apollo.QueryResult<CharacterCorporationHistoryQuery, CharacterCorporationHistoryQueryVariables>;
export const CharacterFlagsDocument = gql`
    query CharacterFlags($characterId: Int!) {
  characterFlags(characterId: $characterId) {
    flag
    count
  }
}
    `;

/**
 * __useCharacterFlagsQuery__
 *
 * To run a query within a React component, call `useCharacterFlagsQuery` and pass it any options that fit your needs.
 * When your component renders, `useCharacterFlagsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCharacterFlagsQuery({
 *   variables: {
 *      characterId: // value for 'characterId'
 *   },
 * });
 */
export function useCharacterFlagsQuery(baseOptions: Apollo.QueryHookOptions<CharacterFlagsQuery, CharacterFlagsQueryVariables> & ({ variables: CharacterFlagsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CharacterFlagsQuery, CharacterFlagsQueryVariables>(CharacterFlagsDocument, options);
      }
export function useCharacterFlagsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CharacterFlagsQuery, CharacterFlagsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CharacterFlagsQuery, CharacterFlagsQueryVariables>(CharacterFlagsDocument, options);
        }
// @ts-ignore
export function useCharacterFlagsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CharacterFlagsQuery, CharacterFlagsQueryVariables>): Apollo.UseSuspenseQueryResult<CharacterFlagsQuery, CharacterFlagsQueryVariables>;
export function useCharacterFlagsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CharacterFlagsQuery, CharacterFlagsQueryVariables>): Apollo.UseSuspenseQueryResult<CharacterFlagsQuery | undefined, CharacterFlagsQueryVariables>;
export function useCharacterFlagsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CharacterFlagsQuery, CharacterFlagsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CharacterFlagsQuery, CharacterFlagsQueryVariables>(CharacterFlagsDocument, options);
        }
export type CharacterFlagsQueryHookResult = ReturnType<typeof useCharacterFlagsQuery>;
export type CharacterFlagsLazyQueryHookResult = ReturnType<typeof useCharacterFlagsLazyQuery>;
export type CharacterFlagsSuspenseQueryHookResult = ReturnType<typeof useCharacterFlagsSuspenseQuery>;
export type CharacterFlagsQueryResult = Apollo.QueryResult<CharacterFlagsQuery, CharacterFlagsQueryVariables>;
export const CharacterKillmailsDocument = gql`
    query CharacterKillmails($filter: KillmailFilter) {
  killmails(filter: $filter) {
    items {
      id
      killmailTime
      totalValue
      attackerCount
      solo
      npc
      isWarRelated
      victim {
        character {
          id
          name
        }
        corporation {
          id
          name
        }
        alliance {
          id
          name
        }
        shipType {
          id
          name
          group {
            name
          }
          metaGroupId
          dogmaAttributes(ids: [422, 1692]) {
            attribute_id
            value
          }
        }
        damageTaken
      }
      finalBlow {
        character {
          id
          name
        }
        corporation {
          id
          name
        }
        alliance {
          id
          name
        }
      }
      attackers {
        character {
          id
          name
        }
        corporation {
          id
          name
        }
        alliance {
          id
          name
        }
      }
      solarSystem {
        id
        name
        securityStatus
        constellation {
          id
          name
          region {
            id
            name
          }
        }
      }
    }
    pageInfo {
      hasNextPage
      hasPreviousPage
      currentPage
      totalPages
      totalCount
    }
  }
}
    `;

/**
 * __useCharacterKillmailsQuery__
 *
 * To run a query within a React component, call `useCharacterKillmailsQuery` and pass it any options that fit your needs.
 * When your component renders, `useCharacterKillmailsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCharacterKillmailsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useCharacterKillmailsQuery(baseOptions?: Apollo.QueryHookOptions<CharacterKillmailsQuery, CharacterKillmailsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CharacterKillmailsQuery, CharacterKillmailsQueryVariables>(CharacterKillmailsDocument, options);
      }
export function useCharacterKillmailsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CharacterKillmailsQuery, CharacterKillmailsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CharacterKillmailsQuery, CharacterKillmailsQueryVariables>(CharacterKillmailsDocument, options);
        }
// @ts-ignore
export function useCharacterKillmailsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CharacterKillmailsQuery, CharacterKillmailsQueryVariables>): Apollo.UseSuspenseQueryResult<CharacterKillmailsQuery, CharacterKillmailsQueryVariables>;
export function useCharacterKillmailsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CharacterKillmailsQuery, CharacterKillmailsQueryVariables>): Apollo.UseSuspenseQueryResult<CharacterKillmailsQuery | undefined, CharacterKillmailsQueryVariables>;
export function useCharacterKillmailsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CharacterKillmailsQuery, CharacterKillmailsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CharacterKillmailsQuery, CharacterKillmailsQueryVariables>(CharacterKillmailsDocument, options);
        }
export type CharacterKillmailsQueryHookResult = ReturnType<typeof useCharacterKillmailsQuery>;
export type CharacterKillmailsLazyQueryHookResult = ReturnType<typeof useCharacterKillmailsLazyQuery>;
export type CharacterKillmailsSuspenseQueryHookResult = ReturnType<typeof useCharacterKillmailsSuspenseQuery>;
export type CharacterKillmailsQueryResult = Apollo.QueryResult<CharacterKillmailsQuery, CharacterKillmailsQueryVariables>;
export const CharacterTopAllianceTargetsDocument = gql`
    query CharacterTopAllianceTargets($characterId: Int!, $filter: TopTargetFilter) {
  characterTopAllianceTargets(characterId: $characterId, filter: $filter) {
    killCount
    alliance {
      id
      name
      ticker
    }
  }
}
    `;

/**
 * __useCharacterTopAllianceTargetsQuery__
 *
 * To run a query within a React component, call `useCharacterTopAllianceTargetsQuery` and pass it any options that fit your needs.
 * When your component renders, `useCharacterTopAllianceTargetsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCharacterTopAllianceTargetsQuery({
 *   variables: {
 *      characterId: // value for 'characterId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useCharacterTopAllianceTargetsQuery(baseOptions: Apollo.QueryHookOptions<CharacterTopAllianceTargetsQuery, CharacterTopAllianceTargetsQueryVariables> & ({ variables: CharacterTopAllianceTargetsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CharacterTopAllianceTargetsQuery, CharacterTopAllianceTargetsQueryVariables>(CharacterTopAllianceTargetsDocument, options);
      }
export function useCharacterTopAllianceTargetsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CharacterTopAllianceTargetsQuery, CharacterTopAllianceTargetsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CharacterTopAllianceTargetsQuery, CharacterTopAllianceTargetsQueryVariables>(CharacterTopAllianceTargetsDocument, options);
        }
// @ts-ignore
export function useCharacterTopAllianceTargetsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CharacterTopAllianceTargetsQuery, CharacterTopAllianceTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<CharacterTopAllianceTargetsQuery, CharacterTopAllianceTargetsQueryVariables>;
export function useCharacterTopAllianceTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CharacterTopAllianceTargetsQuery, CharacterTopAllianceTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<CharacterTopAllianceTargetsQuery | undefined, CharacterTopAllianceTargetsQueryVariables>;
export function useCharacterTopAllianceTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CharacterTopAllianceTargetsQuery, CharacterTopAllianceTargetsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CharacterTopAllianceTargetsQuery, CharacterTopAllianceTargetsQueryVariables>(CharacterTopAllianceTargetsDocument, options);
        }
export type CharacterTopAllianceTargetsQueryHookResult = ReturnType<typeof useCharacterTopAllianceTargetsQuery>;
export type CharacterTopAllianceTargetsLazyQueryHookResult = ReturnType<typeof useCharacterTopAllianceTargetsLazyQuery>;
export type CharacterTopAllianceTargetsSuspenseQueryHookResult = ReturnType<typeof useCharacterTopAllianceTargetsSuspenseQuery>;
export type CharacterTopAllianceTargetsQueryResult = Apollo.QueryResult<CharacterTopAllianceTargetsQuery, CharacterTopAllianceTargetsQueryVariables>;
export const CharacterTopCorporationTargetsDocument = gql`
    query CharacterTopCorporationTargets($characterId: Int!, $filter: TopTargetFilter) {
  characterTopCorporationTargets(characterId: $characterId, filter: $filter) {
    killCount
    corporation {
      id
      name
      ticker
    }
  }
}
    `;

/**
 * __useCharacterTopCorporationTargetsQuery__
 *
 * To run a query within a React component, call `useCharacterTopCorporationTargetsQuery` and pass it any options that fit your needs.
 * When your component renders, `useCharacterTopCorporationTargetsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCharacterTopCorporationTargetsQuery({
 *   variables: {
 *      characterId: // value for 'characterId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useCharacterTopCorporationTargetsQuery(baseOptions: Apollo.QueryHookOptions<CharacterTopCorporationTargetsQuery, CharacterTopCorporationTargetsQueryVariables> & ({ variables: CharacterTopCorporationTargetsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CharacterTopCorporationTargetsQuery, CharacterTopCorporationTargetsQueryVariables>(CharacterTopCorporationTargetsDocument, options);
      }
export function useCharacterTopCorporationTargetsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CharacterTopCorporationTargetsQuery, CharacterTopCorporationTargetsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CharacterTopCorporationTargetsQuery, CharacterTopCorporationTargetsQueryVariables>(CharacterTopCorporationTargetsDocument, options);
        }
// @ts-ignore
export function useCharacterTopCorporationTargetsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CharacterTopCorporationTargetsQuery, CharacterTopCorporationTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<CharacterTopCorporationTargetsQuery, CharacterTopCorporationTargetsQueryVariables>;
export function useCharacterTopCorporationTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CharacterTopCorporationTargetsQuery, CharacterTopCorporationTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<CharacterTopCorporationTargetsQuery | undefined, CharacterTopCorporationTargetsQueryVariables>;
export function useCharacterTopCorporationTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CharacterTopCorporationTargetsQuery, CharacterTopCorporationTargetsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CharacterTopCorporationTargetsQuery, CharacterTopCorporationTargetsQueryVariables>(CharacterTopCorporationTargetsDocument, options);
        }
export type CharacterTopCorporationTargetsQueryHookResult = ReturnType<typeof useCharacterTopCorporationTargetsQuery>;
export type CharacterTopCorporationTargetsLazyQueryHookResult = ReturnType<typeof useCharacterTopCorporationTargetsLazyQuery>;
export type CharacterTopCorporationTargetsSuspenseQueryHookResult = ReturnType<typeof useCharacterTopCorporationTargetsSuspenseQuery>;
export type CharacterTopCorporationTargetsQueryResult = Apollo.QueryResult<CharacterTopCorporationTargetsQuery, CharacterTopCorporationTargetsQueryVariables>;
export const CharacterTopShipTargetsDocument = gql`
    query CharacterTopShipTargets($characterId: Int!, $filter: TopTargetFilter) {
  characterTopShipTargets(characterId: $characterId, filter: $filter) {
    killCount
    shipType {
      id
      name
      metaGroupId
      dogmaAttributes(ids: [422, 1692]) {
        attribute_id
        value
      }
    }
  }
}
    `;

/**
 * __useCharacterTopShipTargetsQuery__
 *
 * To run a query within a React component, call `useCharacterTopShipTargetsQuery` and pass it any options that fit your needs.
 * When your component renders, `useCharacterTopShipTargetsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCharacterTopShipTargetsQuery({
 *   variables: {
 *      characterId: // value for 'characterId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useCharacterTopShipTargetsQuery(baseOptions: Apollo.QueryHookOptions<CharacterTopShipTargetsQuery, CharacterTopShipTargetsQueryVariables> & ({ variables: CharacterTopShipTargetsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CharacterTopShipTargetsQuery, CharacterTopShipTargetsQueryVariables>(CharacterTopShipTargetsDocument, options);
      }
export function useCharacterTopShipTargetsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CharacterTopShipTargetsQuery, CharacterTopShipTargetsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CharacterTopShipTargetsQuery, CharacterTopShipTargetsQueryVariables>(CharacterTopShipTargetsDocument, options);
        }
// @ts-ignore
export function useCharacterTopShipTargetsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CharacterTopShipTargetsQuery, CharacterTopShipTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<CharacterTopShipTargetsQuery, CharacterTopShipTargetsQueryVariables>;
export function useCharacterTopShipTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CharacterTopShipTargetsQuery, CharacterTopShipTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<CharacterTopShipTargetsQuery | undefined, CharacterTopShipTargetsQueryVariables>;
export function useCharacterTopShipTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CharacterTopShipTargetsQuery, CharacterTopShipTargetsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CharacterTopShipTargetsQuery, CharacterTopShipTargetsQueryVariables>(CharacterTopShipTargetsDocument, options);
        }
export type CharacterTopShipTargetsQueryHookResult = ReturnType<typeof useCharacterTopShipTargetsQuery>;
export type CharacterTopShipTargetsLazyQueryHookResult = ReturnType<typeof useCharacterTopShipTargetsLazyQuery>;
export type CharacterTopShipTargetsSuspenseQueryHookResult = ReturnType<typeof useCharacterTopShipTargetsSuspenseQuery>;
export type CharacterTopShipTargetsQueryResult = Apollo.QueryResult<CharacterTopShipTargetsQuery, CharacterTopShipTargetsQueryVariables>;
export const CharacterTopShipsDocument = gql`
    query CharacterTopShips($characterId: Int!, $filter: TopTargetFilter) {
  characterTopShips(characterId: $characterId, filter: $filter) {
    killCount
    shipType {
      id
      name
      metaGroupId
      dogmaAttributes(ids: [422, 1692]) {
        attribute_id
        value
      }
    }
  }
}
    `;

/**
 * __useCharacterTopShipsQuery__
 *
 * To run a query within a React component, call `useCharacterTopShipsQuery` and pass it any options that fit your needs.
 * When your component renders, `useCharacterTopShipsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCharacterTopShipsQuery({
 *   variables: {
 *      characterId: // value for 'characterId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useCharacterTopShipsQuery(baseOptions: Apollo.QueryHookOptions<CharacterTopShipsQuery, CharacterTopShipsQueryVariables> & ({ variables: CharacterTopShipsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CharacterTopShipsQuery, CharacterTopShipsQueryVariables>(CharacterTopShipsDocument, options);
      }
export function useCharacterTopShipsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CharacterTopShipsQuery, CharacterTopShipsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CharacterTopShipsQuery, CharacterTopShipsQueryVariables>(CharacterTopShipsDocument, options);
        }
// @ts-ignore
export function useCharacterTopShipsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CharacterTopShipsQuery, CharacterTopShipsQueryVariables>): Apollo.UseSuspenseQueryResult<CharacterTopShipsQuery, CharacterTopShipsQueryVariables>;
export function useCharacterTopShipsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CharacterTopShipsQuery, CharacterTopShipsQueryVariables>): Apollo.UseSuspenseQueryResult<CharacterTopShipsQuery | undefined, CharacterTopShipsQueryVariables>;
export function useCharacterTopShipsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CharacterTopShipsQuery, CharacterTopShipsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CharacterTopShipsQuery, CharacterTopShipsQueryVariables>(CharacterTopShipsDocument, options);
        }
export type CharacterTopShipsQueryHookResult = ReturnType<typeof useCharacterTopShipsQuery>;
export type CharacterTopShipsLazyQueryHookResult = ReturnType<typeof useCharacterTopShipsLazyQuery>;
export type CharacterTopShipsSuspenseQueryHookResult = ReturnType<typeof useCharacterTopShipsSuspenseQuery>;
export type CharacterTopShipsQueryResult = Apollo.QueryResult<CharacterTopShipsQuery, CharacterTopShipsQueryVariables>;
export const CharactersDocument = gql`
    query Characters($filter: CharacterFilter) {
  characters(filter: $filter) {
    items {
      id
      name
      securityStatus
      corporation {
        id
        name
        ticker
      }
      alliance {
        id
        name
        ticker
      }
    }
    pageInfo {
      currentPage
      totalPages
      totalCount
      hasNextPage
      hasPreviousPage
    }
  }
}
    `;

/**
 * __useCharactersQuery__
 *
 * To run a query within a React component, call `useCharactersQuery` and pass it any options that fit your needs.
 * When your component renders, `useCharactersQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCharactersQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useCharactersQuery(baseOptions?: Apollo.QueryHookOptions<CharactersQuery, CharactersQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CharactersQuery, CharactersQueryVariables>(CharactersDocument, options);
      }
export function useCharactersLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CharactersQuery, CharactersQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CharactersQuery, CharactersQueryVariables>(CharactersDocument, options);
        }
// @ts-ignore
export function useCharactersSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CharactersQuery, CharactersQueryVariables>): Apollo.UseSuspenseQueryResult<CharactersQuery, CharactersQueryVariables>;
export function useCharactersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CharactersQuery, CharactersQueryVariables>): Apollo.UseSuspenseQueryResult<CharactersQuery | undefined, CharactersQueryVariables>;
export function useCharactersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CharactersQuery, CharactersQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CharactersQuery, CharactersQueryVariables>(CharactersDocument, options);
        }
export type CharactersQueryHookResult = ReturnType<typeof useCharactersQuery>;
export type CharactersLazyQueryHookResult = ReturnType<typeof useCharactersLazyQuery>;
export type CharactersSuspenseQueryHookResult = ReturnType<typeof useCharactersSuspenseQuery>;
export type CharactersQueryResult = Apollo.QueryResult<CharactersQuery, CharactersQueryVariables>;
export const ConflictHotspotsDocument = gql`
    query ConflictHotspots {
  conflictHotspots(limit: 30) {
    regionId
    regionName
    activeCampaigns
    warKills
    iskDestroyed
    intensityScore
  }
}
    `;

/**
 * __useConflictHotspotsQuery__
 *
 * To run a query within a React component, call `useConflictHotspotsQuery` and pass it any options that fit your needs.
 * When your component renders, `useConflictHotspotsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useConflictHotspotsQuery({
 *   variables: {
 *   },
 * });
 */
export function useConflictHotspotsQuery(baseOptions?: Apollo.QueryHookOptions<ConflictHotspotsQuery, ConflictHotspotsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<ConflictHotspotsQuery, ConflictHotspotsQueryVariables>(ConflictHotspotsDocument, options);
      }
export function useConflictHotspotsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<ConflictHotspotsQuery, ConflictHotspotsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<ConflictHotspotsQuery, ConflictHotspotsQueryVariables>(ConflictHotspotsDocument, options);
        }
// @ts-ignore
export function useConflictHotspotsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<ConflictHotspotsQuery, ConflictHotspotsQueryVariables>): Apollo.UseSuspenseQueryResult<ConflictHotspotsQuery, ConflictHotspotsQueryVariables>;
export function useConflictHotspotsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ConflictHotspotsQuery, ConflictHotspotsQueryVariables>): Apollo.UseSuspenseQueryResult<ConflictHotspotsQuery | undefined, ConflictHotspotsQueryVariables>;
export function useConflictHotspotsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ConflictHotspotsQuery, ConflictHotspotsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<ConflictHotspotsQuery, ConflictHotspotsQueryVariables>(ConflictHotspotsDocument, options);
        }
export type ConflictHotspotsQueryHookResult = ReturnType<typeof useConflictHotspotsQuery>;
export type ConflictHotspotsLazyQueryHookResult = ReturnType<typeof useConflictHotspotsLazyQuery>;
export type ConflictHotspotsSuspenseQueryHookResult = ReturnType<typeof useConflictHotspotsSuspenseQuery>;
export type ConflictHotspotsQueryResult = Apollo.QueryResult<ConflictHotspotsQuery, ConflictHotspotsQueryVariables>;
export const ConstellationsDocument = gql`
    query Constellations($filter: ConstellationFilter) {
  constellations(filter: $filter) {
    items {
      id
      name
      solarSystemCount
    }
    pageInfo {
      currentPage
      totalPages
      totalCount
      hasNextPage
      hasPreviousPage
    }
  }
}
    `;

/**
 * __useConstellationsQuery__
 *
 * To run a query within a React component, call `useConstellationsQuery` and pass it any options that fit your needs.
 * When your component renders, `useConstellationsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useConstellationsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useConstellationsQuery(baseOptions?: Apollo.QueryHookOptions<ConstellationsQuery, ConstellationsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<ConstellationsQuery, ConstellationsQueryVariables>(ConstellationsDocument, options);
      }
export function useConstellationsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<ConstellationsQuery, ConstellationsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<ConstellationsQuery, ConstellationsQueryVariables>(ConstellationsDocument, options);
        }
// @ts-ignore
export function useConstellationsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<ConstellationsQuery, ConstellationsQueryVariables>): Apollo.UseSuspenseQueryResult<ConstellationsQuery, ConstellationsQueryVariables>;
export function useConstellationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ConstellationsQuery, ConstellationsQueryVariables>): Apollo.UseSuspenseQueryResult<ConstellationsQuery | undefined, ConstellationsQueryVariables>;
export function useConstellationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ConstellationsQuery, ConstellationsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<ConstellationsQuery, ConstellationsQueryVariables>(ConstellationsDocument, options);
        }
export type ConstellationsQueryHookResult = ReturnType<typeof useConstellationsQuery>;
export type ConstellationsLazyQueryHookResult = ReturnType<typeof useConstellationsLazyQuery>;
export type ConstellationsSuspenseQueryHookResult = ReturnType<typeof useConstellationsSuspenseQuery>;
export type ConstellationsQueryResult = Apollo.QueryResult<ConstellationsQuery, ConstellationsQueryVariables>;
export const ConstellationDocument = gql`
    query Constellation($id: Int!) {
  constellation(id: $id) {
    id
    name
    solarSystemCount
    sovereignty {
      ownerType
      ownerId
      ownerName
      allianceTicker
      systemCount
    }
    region {
      id
      name
    }
    solarSystems {
      id
      name
      securityStatus
      security_class
      latestActivity {
        ship_kills
        pod_kills
        npc_kills
        timestamp
      }
    }
  }
}
    `;

/**
 * __useConstellationQuery__
 *
 * To run a query within a React component, call `useConstellationQuery` and pass it any options that fit your needs.
 * When your component renders, `useConstellationQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useConstellationQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useConstellationQuery(baseOptions: Apollo.QueryHookOptions<ConstellationQuery, ConstellationQueryVariables> & ({ variables: ConstellationQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<ConstellationQuery, ConstellationQueryVariables>(ConstellationDocument, options);
      }
export function useConstellationLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<ConstellationQuery, ConstellationQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<ConstellationQuery, ConstellationQueryVariables>(ConstellationDocument, options);
        }
// @ts-ignore
export function useConstellationSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<ConstellationQuery, ConstellationQueryVariables>): Apollo.UseSuspenseQueryResult<ConstellationQuery, ConstellationQueryVariables>;
export function useConstellationSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ConstellationQuery, ConstellationQueryVariables>): Apollo.UseSuspenseQueryResult<ConstellationQuery | undefined, ConstellationQueryVariables>;
export function useConstellationSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ConstellationQuery, ConstellationQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<ConstellationQuery, ConstellationQueryVariables>(ConstellationDocument, options);
        }
export type ConstellationQueryHookResult = ReturnType<typeof useConstellationQuery>;
export type ConstellationLazyQueryHookResult = ReturnType<typeof useConstellationLazyQuery>;
export type ConstellationSuspenseQueryHookResult = ReturnType<typeof useConstellationSuspenseQuery>;
export type ConstellationQueryResult = Apollo.QueryResult<ConstellationQuery, ConstellationQueryVariables>;
export const CorporationDocument = gql`
    query Corporation($id: Int!, $filter: TopTargetFilter) {
  corporation(id: $id) {
    id
    name
    ticker
    date_founded
    member_count
    tax_rate
    url
    alliance {
      id
      name
      ticker
    }
    ceo {
      id
      name
    }
    creator {
      id
      name
    }
    metrics {
      memberCountDelta7d
      memberCountGrowthRate7d
    }
    topShipTargets(filter: $filter) {
      killCount
      shipType {
        id
        name
      }
    }
    topAllianceTargets(filter: $filter) {
      killCount
      alliance {
        id
        name
        ticker
      }
    }
    topCorporationTargets(filter: $filter) {
      killCount
      corporation {
        id
        name
        ticker
      }
    }
  }
}
    `;

/**
 * __useCorporationQuery__
 *
 * To run a query within a React component, call `useCorporationQuery` and pass it any options that fit your needs.
 * When your component renders, `useCorporationQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCorporationQuery({
 *   variables: {
 *      id: // value for 'id'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useCorporationQuery(baseOptions: Apollo.QueryHookOptions<CorporationQuery, CorporationQueryVariables> & ({ variables: CorporationQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CorporationQuery, CorporationQueryVariables>(CorporationDocument, options);
      }
export function useCorporationLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CorporationQuery, CorporationQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CorporationQuery, CorporationQueryVariables>(CorporationDocument, options);
        }
// @ts-ignore
export function useCorporationSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CorporationQuery, CorporationQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationQuery, CorporationQueryVariables>;
export function useCorporationSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationQuery, CorporationQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationQuery | undefined, CorporationQueryVariables>;
export function useCorporationSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationQuery, CorporationQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CorporationQuery, CorporationQueryVariables>(CorporationDocument, options);
        }
export type CorporationQueryHookResult = ReturnType<typeof useCorporationQuery>;
export type CorporationLazyQueryHookResult = ReturnType<typeof useCorporationLazyQuery>;
export type CorporationSuspenseQueryHookResult = ReturnType<typeof useCorporationSuspenseQuery>;
export type CorporationQueryResult = Apollo.QueryResult<CorporationQuery, CorporationQueryVariables>;
export const CorporationGrowthDocument = gql`
    query CorporationGrowth($id: Int!, $days: Int) {
  corporation(id: $id) {
    id
    snapshots(days: $days) {
      date
      memberCount
    }
  }
}
    `;

/**
 * __useCorporationGrowthQuery__
 *
 * To run a query within a React component, call `useCorporationGrowthQuery` and pass it any options that fit your needs.
 * When your component renders, `useCorporationGrowthQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCorporationGrowthQuery({
 *   variables: {
 *      id: // value for 'id'
 *      days: // value for 'days'
 *   },
 * });
 */
export function useCorporationGrowthQuery(baseOptions: Apollo.QueryHookOptions<CorporationGrowthQuery, CorporationGrowthQueryVariables> & ({ variables: CorporationGrowthQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CorporationGrowthQuery, CorporationGrowthQueryVariables>(CorporationGrowthDocument, options);
      }
export function useCorporationGrowthLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CorporationGrowthQuery, CorporationGrowthQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CorporationGrowthQuery, CorporationGrowthQueryVariables>(CorporationGrowthDocument, options);
        }
// @ts-ignore
export function useCorporationGrowthSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CorporationGrowthQuery, CorporationGrowthQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationGrowthQuery, CorporationGrowthQueryVariables>;
export function useCorporationGrowthSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationGrowthQuery, CorporationGrowthQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationGrowthQuery | undefined, CorporationGrowthQueryVariables>;
export function useCorporationGrowthSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationGrowthQuery, CorporationGrowthQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CorporationGrowthQuery, CorporationGrowthQueryVariables>(CorporationGrowthDocument, options);
        }
export type CorporationGrowthQueryHookResult = ReturnType<typeof useCorporationGrowthQuery>;
export type CorporationGrowthLazyQueryHookResult = ReturnType<typeof useCorporationGrowthLazyQuery>;
export type CorporationGrowthSuspenseQueryHookResult = ReturnType<typeof useCorporationGrowthSuspenseQuery>;
export type CorporationGrowthQueryResult = Apollo.QueryResult<CorporationGrowthQuery, CorporationGrowthQueryVariables>;
export const CorporationCharactersDocument = gql`
    query CorporationCharacters($filter: CharacterFilter) {
  characters(filter: $filter) {
    items {
      id
      name
      securityStatus
    }
    pageInfo {
      currentPage
      totalPages
      totalCount
      hasNextPage
      hasPreviousPage
    }
  }
}
    `;

/**
 * __useCorporationCharactersQuery__
 *
 * To run a query within a React component, call `useCorporationCharactersQuery` and pass it any options that fit your needs.
 * When your component renders, `useCorporationCharactersQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCorporationCharactersQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useCorporationCharactersQuery(baseOptions?: Apollo.QueryHookOptions<CorporationCharactersQuery, CorporationCharactersQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CorporationCharactersQuery, CorporationCharactersQueryVariables>(CorporationCharactersDocument, options);
      }
export function useCorporationCharactersLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CorporationCharactersQuery, CorporationCharactersQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CorporationCharactersQuery, CorporationCharactersQueryVariables>(CorporationCharactersDocument, options);
        }
// @ts-ignore
export function useCorporationCharactersSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CorporationCharactersQuery, CorporationCharactersQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationCharactersQuery, CorporationCharactersQueryVariables>;
export function useCorporationCharactersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationCharactersQuery, CorporationCharactersQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationCharactersQuery | undefined, CorporationCharactersQueryVariables>;
export function useCorporationCharactersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationCharactersQuery, CorporationCharactersQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CorporationCharactersQuery, CorporationCharactersQueryVariables>(CorporationCharactersDocument, options);
        }
export type CorporationCharactersQueryHookResult = ReturnType<typeof useCorporationCharactersQuery>;
export type CorporationCharactersLazyQueryHookResult = ReturnType<typeof useCorporationCharactersLazyQuery>;
export type CorporationCharactersSuspenseQueryHookResult = ReturnType<typeof useCorporationCharactersSuspenseQuery>;
export type CorporationCharactersQueryResult = Apollo.QueryResult<CorporationCharactersQuery, CorporationCharactersQueryVariables>;
export const CorporationKillmailsDocument = gql`
    query CorporationKillmails($filter: KillmailFilter) {
  killmails(filter: $filter) {
    items {
      id
      killmailTime
      totalValue
      attackerCount
      solo
      npc
      isWarRelated
      victim {
        character {
          id
          name
        }
        corporation {
          id
          name
        }
        alliance {
          id
          name
        }
        shipType {
          id
          name
          group {
            name
          }
          metaGroupId
          dogmaAttributes(ids: [422, 1692]) {
            attribute_id
            value
          }
        }
        damageTaken
      }
      finalBlow {
        character {
          id
          name
        }
        corporation {
          id
          name
        }
        alliance {
          id
          name
        }
      }
      attackers {
        character {
          id
          name
        }
        corporation {
          id
          name
        }
        alliance {
          id
          name
        }
      }
      solarSystem {
        id
        name
        securityStatus
        constellation {
          id
          name
          region {
            id
            name
          }
        }
      }
    }
    pageInfo {
      hasNextPage
      hasPreviousPage
      currentPage
      totalPages
      totalCount
    }
  }
}
    `;

/**
 * __useCorporationKillmailsQuery__
 *
 * To run a query within a React component, call `useCorporationKillmailsQuery` and pass it any options that fit your needs.
 * When your component renders, `useCorporationKillmailsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCorporationKillmailsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useCorporationKillmailsQuery(baseOptions?: Apollo.QueryHookOptions<CorporationKillmailsQuery, CorporationKillmailsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CorporationKillmailsQuery, CorporationKillmailsQueryVariables>(CorporationKillmailsDocument, options);
      }
export function useCorporationKillmailsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CorporationKillmailsQuery, CorporationKillmailsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CorporationKillmailsQuery, CorporationKillmailsQueryVariables>(CorporationKillmailsDocument, options);
        }
// @ts-ignore
export function useCorporationKillmailsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CorporationKillmailsQuery, CorporationKillmailsQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationKillmailsQuery, CorporationKillmailsQueryVariables>;
export function useCorporationKillmailsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationKillmailsQuery, CorporationKillmailsQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationKillmailsQuery | undefined, CorporationKillmailsQueryVariables>;
export function useCorporationKillmailsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationKillmailsQuery, CorporationKillmailsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CorporationKillmailsQuery, CorporationKillmailsQueryVariables>(CorporationKillmailsDocument, options);
        }
export type CorporationKillmailsQueryHookResult = ReturnType<typeof useCorporationKillmailsQuery>;
export type CorporationKillmailsLazyQueryHookResult = ReturnType<typeof useCorporationKillmailsLazyQuery>;
export type CorporationKillmailsSuspenseQueryHookResult = ReturnType<typeof useCorporationKillmailsSuspenseQuery>;
export type CorporationKillmailsQueryResult = Apollo.QueryResult<CorporationKillmailsQuery, CorporationKillmailsQueryVariables>;
export const CorporationTopAllianceTargetsDocument = gql`
    query CorporationTopAllianceTargets($corporationId: Int!, $filter: TopTargetFilter) {
  corporationTopAllianceTargets(corporationId: $corporationId, filter: $filter) {
    killCount
    alliance {
      id
      name
      ticker
    }
  }
}
    `;

/**
 * __useCorporationTopAllianceTargetsQuery__
 *
 * To run a query within a React component, call `useCorporationTopAllianceTargetsQuery` and pass it any options that fit your needs.
 * When your component renders, `useCorporationTopAllianceTargetsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCorporationTopAllianceTargetsQuery({
 *   variables: {
 *      corporationId: // value for 'corporationId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useCorporationTopAllianceTargetsQuery(baseOptions: Apollo.QueryHookOptions<CorporationTopAllianceTargetsQuery, CorporationTopAllianceTargetsQueryVariables> & ({ variables: CorporationTopAllianceTargetsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CorporationTopAllianceTargetsQuery, CorporationTopAllianceTargetsQueryVariables>(CorporationTopAllianceTargetsDocument, options);
      }
export function useCorporationTopAllianceTargetsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CorporationTopAllianceTargetsQuery, CorporationTopAllianceTargetsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CorporationTopAllianceTargetsQuery, CorporationTopAllianceTargetsQueryVariables>(CorporationTopAllianceTargetsDocument, options);
        }
// @ts-ignore
export function useCorporationTopAllianceTargetsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CorporationTopAllianceTargetsQuery, CorporationTopAllianceTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationTopAllianceTargetsQuery, CorporationTopAllianceTargetsQueryVariables>;
export function useCorporationTopAllianceTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationTopAllianceTargetsQuery, CorporationTopAllianceTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationTopAllianceTargetsQuery | undefined, CorporationTopAllianceTargetsQueryVariables>;
export function useCorporationTopAllianceTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationTopAllianceTargetsQuery, CorporationTopAllianceTargetsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CorporationTopAllianceTargetsQuery, CorporationTopAllianceTargetsQueryVariables>(CorporationTopAllianceTargetsDocument, options);
        }
export type CorporationTopAllianceTargetsQueryHookResult = ReturnType<typeof useCorporationTopAllianceTargetsQuery>;
export type CorporationTopAllianceTargetsLazyQueryHookResult = ReturnType<typeof useCorporationTopAllianceTargetsLazyQuery>;
export type CorporationTopAllianceTargetsSuspenseQueryHookResult = ReturnType<typeof useCorporationTopAllianceTargetsSuspenseQuery>;
export type CorporationTopAllianceTargetsQueryResult = Apollo.QueryResult<CorporationTopAllianceTargetsQuery, CorporationTopAllianceTargetsQueryVariables>;
export const CorporationTopCorporationTargetsDocument = gql`
    query CorporationTopCorporationTargets($corporationId: Int!, $filter: TopTargetFilter) {
  corporationTopCorporationTargets(corporationId: $corporationId, filter: $filter) {
    killCount
    corporation {
      id
      name
      ticker
    }
  }
}
    `;

/**
 * __useCorporationTopCorporationTargetsQuery__
 *
 * To run a query within a React component, call `useCorporationTopCorporationTargetsQuery` and pass it any options that fit your needs.
 * When your component renders, `useCorporationTopCorporationTargetsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCorporationTopCorporationTargetsQuery({
 *   variables: {
 *      corporationId: // value for 'corporationId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useCorporationTopCorporationTargetsQuery(baseOptions: Apollo.QueryHookOptions<CorporationTopCorporationTargetsQuery, CorporationTopCorporationTargetsQueryVariables> & ({ variables: CorporationTopCorporationTargetsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CorporationTopCorporationTargetsQuery, CorporationTopCorporationTargetsQueryVariables>(CorporationTopCorporationTargetsDocument, options);
      }
export function useCorporationTopCorporationTargetsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CorporationTopCorporationTargetsQuery, CorporationTopCorporationTargetsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CorporationTopCorporationTargetsQuery, CorporationTopCorporationTargetsQueryVariables>(CorporationTopCorporationTargetsDocument, options);
        }
// @ts-ignore
export function useCorporationTopCorporationTargetsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CorporationTopCorporationTargetsQuery, CorporationTopCorporationTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationTopCorporationTargetsQuery, CorporationTopCorporationTargetsQueryVariables>;
export function useCorporationTopCorporationTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationTopCorporationTargetsQuery, CorporationTopCorporationTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationTopCorporationTargetsQuery | undefined, CorporationTopCorporationTargetsQueryVariables>;
export function useCorporationTopCorporationTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationTopCorporationTargetsQuery, CorporationTopCorporationTargetsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CorporationTopCorporationTargetsQuery, CorporationTopCorporationTargetsQueryVariables>(CorporationTopCorporationTargetsDocument, options);
        }
export type CorporationTopCorporationTargetsQueryHookResult = ReturnType<typeof useCorporationTopCorporationTargetsQuery>;
export type CorporationTopCorporationTargetsLazyQueryHookResult = ReturnType<typeof useCorporationTopCorporationTargetsLazyQuery>;
export type CorporationTopCorporationTargetsSuspenseQueryHookResult = ReturnType<typeof useCorporationTopCorporationTargetsSuspenseQuery>;
export type CorporationTopCorporationTargetsQueryResult = Apollo.QueryResult<CorporationTopCorporationTargetsQuery, CorporationTopCorporationTargetsQueryVariables>;
export const CorporationTopShipTargetsDocument = gql`
    query CorporationTopShipTargets($corporationId: Int!, $filter: TopTargetFilter) {
  corporationTopShipTargets(corporationId: $corporationId, filter: $filter) {
    killCount
    shipType {
      id
      name
      metaGroupId
      dogmaAttributes(ids: [422, 1692]) {
        attribute_id
        value
      }
    }
  }
}
    `;

/**
 * __useCorporationTopShipTargetsQuery__
 *
 * To run a query within a React component, call `useCorporationTopShipTargetsQuery` and pass it any options that fit your needs.
 * When your component renders, `useCorporationTopShipTargetsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCorporationTopShipTargetsQuery({
 *   variables: {
 *      corporationId: // value for 'corporationId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useCorporationTopShipTargetsQuery(baseOptions: Apollo.QueryHookOptions<CorporationTopShipTargetsQuery, CorporationTopShipTargetsQueryVariables> & ({ variables: CorporationTopShipTargetsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CorporationTopShipTargetsQuery, CorporationTopShipTargetsQueryVariables>(CorporationTopShipTargetsDocument, options);
      }
export function useCorporationTopShipTargetsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CorporationTopShipTargetsQuery, CorporationTopShipTargetsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CorporationTopShipTargetsQuery, CorporationTopShipTargetsQueryVariables>(CorporationTopShipTargetsDocument, options);
        }
// @ts-ignore
export function useCorporationTopShipTargetsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CorporationTopShipTargetsQuery, CorporationTopShipTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationTopShipTargetsQuery, CorporationTopShipTargetsQueryVariables>;
export function useCorporationTopShipTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationTopShipTargetsQuery, CorporationTopShipTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationTopShipTargetsQuery | undefined, CorporationTopShipTargetsQueryVariables>;
export function useCorporationTopShipTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationTopShipTargetsQuery, CorporationTopShipTargetsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CorporationTopShipTargetsQuery, CorporationTopShipTargetsQueryVariables>(CorporationTopShipTargetsDocument, options);
        }
export type CorporationTopShipTargetsQueryHookResult = ReturnType<typeof useCorporationTopShipTargetsQuery>;
export type CorporationTopShipTargetsLazyQueryHookResult = ReturnType<typeof useCorporationTopShipTargetsLazyQuery>;
export type CorporationTopShipTargetsSuspenseQueryHookResult = ReturnType<typeof useCorporationTopShipTargetsSuspenseQuery>;
export type CorporationTopShipTargetsQueryResult = Apollo.QueryResult<CorporationTopShipTargetsQuery, CorporationTopShipTargetsQueryVariables>;
export const CorporationTopShipsDocument = gql`
    query CorporationTopShips($corporationId: Int!, $filter: TopTargetFilter) {
  corporationTopShips(corporationId: $corporationId, filter: $filter) {
    killCount
    shipType {
      id
      name
      metaGroupId
      dogmaAttributes(ids: [422, 1692]) {
        attribute_id
        value
      }
    }
  }
}
    `;

/**
 * __useCorporationTopShipsQuery__
 *
 * To run a query within a React component, call `useCorporationTopShipsQuery` and pass it any options that fit your needs.
 * When your component renders, `useCorporationTopShipsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCorporationTopShipsQuery({
 *   variables: {
 *      corporationId: // value for 'corporationId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useCorporationTopShipsQuery(baseOptions: Apollo.QueryHookOptions<CorporationTopShipsQuery, CorporationTopShipsQueryVariables> & ({ variables: CorporationTopShipsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CorporationTopShipsQuery, CorporationTopShipsQueryVariables>(CorporationTopShipsDocument, options);
      }
export function useCorporationTopShipsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CorporationTopShipsQuery, CorporationTopShipsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CorporationTopShipsQuery, CorporationTopShipsQueryVariables>(CorporationTopShipsDocument, options);
        }
// @ts-ignore
export function useCorporationTopShipsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CorporationTopShipsQuery, CorporationTopShipsQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationTopShipsQuery, CorporationTopShipsQueryVariables>;
export function useCorporationTopShipsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationTopShipsQuery, CorporationTopShipsQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationTopShipsQuery | undefined, CorporationTopShipsQueryVariables>;
export function useCorporationTopShipsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationTopShipsQuery, CorporationTopShipsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CorporationTopShipsQuery, CorporationTopShipsQueryVariables>(CorporationTopShipsDocument, options);
        }
export type CorporationTopShipsQueryHookResult = ReturnType<typeof useCorporationTopShipsQuery>;
export type CorporationTopShipsLazyQueryHookResult = ReturnType<typeof useCorporationTopShipsLazyQuery>;
export type CorporationTopShipsSuspenseQueryHookResult = ReturnType<typeof useCorporationTopShipsSuspenseQuery>;
export type CorporationTopShipsQueryResult = Apollo.QueryResult<CorporationTopShipsQuery, CorporationTopShipsQueryVariables>;
export const CorporationTopCharactersDocument = gql`
    query CorporationTopCharacters($corporationId: Int!, $filter: TopTargetFilter) {
  corporationTopCharacters(corporationId: $corporationId, filter: $filter) {
    killCount
    character {
      id
      name
      securityStatus
      corporation {
        id
        name
      }
      alliance {
        id
        name
      }
    }
  }
}
    `;

/**
 * __useCorporationTopCharactersQuery__
 *
 * To run a query within a React component, call `useCorporationTopCharactersQuery` and pass it any options that fit your needs.
 * When your component renders, `useCorporationTopCharactersQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCorporationTopCharactersQuery({
 *   variables: {
 *      corporationId: // value for 'corporationId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useCorporationTopCharactersQuery(baseOptions: Apollo.QueryHookOptions<CorporationTopCharactersQuery, CorporationTopCharactersQueryVariables> & ({ variables: CorporationTopCharactersQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CorporationTopCharactersQuery, CorporationTopCharactersQueryVariables>(CorporationTopCharactersDocument, options);
      }
export function useCorporationTopCharactersLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CorporationTopCharactersQuery, CorporationTopCharactersQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CorporationTopCharactersQuery, CorporationTopCharactersQueryVariables>(CorporationTopCharactersDocument, options);
        }
// @ts-ignore
export function useCorporationTopCharactersSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CorporationTopCharactersQuery, CorporationTopCharactersQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationTopCharactersQuery, CorporationTopCharactersQueryVariables>;
export function useCorporationTopCharactersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationTopCharactersQuery, CorporationTopCharactersQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationTopCharactersQuery | undefined, CorporationTopCharactersQueryVariables>;
export function useCorporationTopCharactersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationTopCharactersQuery, CorporationTopCharactersQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CorporationTopCharactersQuery, CorporationTopCharactersQueryVariables>(CorporationTopCharactersDocument, options);
        }
export type CorporationTopCharactersQueryHookResult = ReturnType<typeof useCorporationTopCharactersQuery>;
export type CorporationTopCharactersLazyQueryHookResult = ReturnType<typeof useCorporationTopCharactersLazyQuery>;
export type CorporationTopCharactersSuspenseQueryHookResult = ReturnType<typeof useCorporationTopCharactersSuspenseQuery>;
export type CorporationTopCharactersQueryResult = Apollo.QueryResult<CorporationTopCharactersQuery, CorporationTopCharactersQueryVariables>;
export const CorporationsDocument = gql`
    query Corporations($filter: CorporationFilter) {
  corporations(filter: $filter) {
    items {
      id
      name
      ticker
      member_count
      date_founded
      alliance {
        id
        name
        ticker
      }
      metrics {
        memberCountDelta1d
        memberCountDelta7d
        memberCountDelta30d
        memberCountGrowthRate1d
        memberCountGrowthRate7d
        memberCountGrowthRate30d
      }
    }
    pageInfo {
      currentPage
      totalPages
      totalCount
      hasNextPage
      hasPreviousPage
    }
  }
}
    `;

/**
 * __useCorporationsQuery__
 *
 * To run a query within a React component, call `useCorporationsQuery` and pass it any options that fit your needs.
 * When your component renders, `useCorporationsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useCorporationsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useCorporationsQuery(baseOptions?: Apollo.QueryHookOptions<CorporationsQuery, CorporationsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<CorporationsQuery, CorporationsQueryVariables>(CorporationsDocument, options);
      }
export function useCorporationsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<CorporationsQuery, CorporationsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<CorporationsQuery, CorporationsQueryVariables>(CorporationsDocument, options);
        }
// @ts-ignore
export function useCorporationsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<CorporationsQuery, CorporationsQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationsQuery, CorporationsQueryVariables>;
export function useCorporationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationsQuery, CorporationsQueryVariables>): Apollo.UseSuspenseQueryResult<CorporationsQuery | undefined, CorporationsQueryVariables>;
export function useCorporationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<CorporationsQuery, CorporationsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<CorporationsQuery, CorporationsQueryVariables>(CorporationsDocument, options);
        }
export type CorporationsQueryHookResult = ReturnType<typeof useCorporationsQuery>;
export type CorporationsLazyQueryHookResult = ReturnType<typeof useCorporationsLazyQuery>;
export type CorporationsSuspenseQueryHookResult = ReturnType<typeof useCorporationsSuspenseQuery>;
export type CorporationsQueryResult = Apollo.QueryResult<CorporationsQuery, CorporationsQueryVariables>;
export const MyDiscordWebhooksDocument = gql`
    query MyDiscordWebhooks {
  myDiscordWebhooks {
    entityType
    entityId
    name
    disabled
  }
}
    `;

/**
 * __useMyDiscordWebhooksQuery__
 *
 * To run a query within a React component, call `useMyDiscordWebhooksQuery` and pass it any options that fit your needs.
 * When your component renders, `useMyDiscordWebhooksQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useMyDiscordWebhooksQuery({
 *   variables: {
 *   },
 * });
 */
export function useMyDiscordWebhooksQuery(baseOptions?: Apollo.QueryHookOptions<MyDiscordWebhooksQuery, MyDiscordWebhooksQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<MyDiscordWebhooksQuery, MyDiscordWebhooksQueryVariables>(MyDiscordWebhooksDocument, options);
      }
export function useMyDiscordWebhooksLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<MyDiscordWebhooksQuery, MyDiscordWebhooksQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<MyDiscordWebhooksQuery, MyDiscordWebhooksQueryVariables>(MyDiscordWebhooksDocument, options);
        }
// @ts-ignore
export function useMyDiscordWebhooksSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<MyDiscordWebhooksQuery, MyDiscordWebhooksQueryVariables>): Apollo.UseSuspenseQueryResult<MyDiscordWebhooksQuery, MyDiscordWebhooksQueryVariables>;
export function useMyDiscordWebhooksSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MyDiscordWebhooksQuery, MyDiscordWebhooksQueryVariables>): Apollo.UseSuspenseQueryResult<MyDiscordWebhooksQuery | undefined, MyDiscordWebhooksQueryVariables>;
export function useMyDiscordWebhooksSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MyDiscordWebhooksQuery, MyDiscordWebhooksQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<MyDiscordWebhooksQuery, MyDiscordWebhooksQueryVariables>(MyDiscordWebhooksDocument, options);
        }
export type MyDiscordWebhooksQueryHookResult = ReturnType<typeof useMyDiscordWebhooksQuery>;
export type MyDiscordWebhooksLazyQueryHookResult = ReturnType<typeof useMyDiscordWebhooksLazyQuery>;
export type MyDiscordWebhooksSuspenseQueryHookResult = ReturnType<typeof useMyDiscordWebhooksSuspenseQuery>;
export type MyDiscordWebhooksQueryResult = Apollo.QueryResult<MyDiscordWebhooksQuery, MyDiscordWebhooksQueryVariables>;
export const SetDiscordWebhookDocument = gql`
    mutation SetDiscordWebhook($type: TrackedEntityType!, $id: Int!, $url: String!) {
  setDiscordWebhook(type: $type, id: $id, url: $url) {
    entityType
    entityId
    name
    disabled
  }
}
    `;
export type SetDiscordWebhookMutationFn = Apollo.MutationFunction<SetDiscordWebhookMutation, SetDiscordWebhookMutationVariables>;

/**
 * __useSetDiscordWebhookMutation__
 *
 * To run a mutation, you first call `useSetDiscordWebhookMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useSetDiscordWebhookMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [setDiscordWebhookMutation, { data, loading, error }] = useSetDiscordWebhookMutation({
 *   variables: {
 *      type: // value for 'type'
 *      id: // value for 'id'
 *      url: // value for 'url'
 *   },
 * });
 */
export function useSetDiscordWebhookMutation(baseOptions?: Apollo.MutationHookOptions<SetDiscordWebhookMutation, SetDiscordWebhookMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<SetDiscordWebhookMutation, SetDiscordWebhookMutationVariables>(SetDiscordWebhookDocument, options);
      }
export type SetDiscordWebhookMutationHookResult = ReturnType<typeof useSetDiscordWebhookMutation>;
export type SetDiscordWebhookMutationResult = Apollo.MutationResult<SetDiscordWebhookMutation>;
export type SetDiscordWebhookMutationOptions = Apollo.BaseMutationOptions<SetDiscordWebhookMutation, SetDiscordWebhookMutationVariables>;
export const RemoveDiscordWebhookDocument = gql`
    mutation RemoveDiscordWebhook($type: TrackedEntityType!, $id: Int!) {
  removeDiscordWebhook(type: $type, id: $id)
}
    `;
export type RemoveDiscordWebhookMutationFn = Apollo.MutationFunction<RemoveDiscordWebhookMutation, RemoveDiscordWebhookMutationVariables>;

/**
 * __useRemoveDiscordWebhookMutation__
 *
 * To run a mutation, you first call `useRemoveDiscordWebhookMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useRemoveDiscordWebhookMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [removeDiscordWebhookMutation, { data, loading, error }] = useRemoveDiscordWebhookMutation({
 *   variables: {
 *      type: // value for 'type'
 *      id: // value for 'id'
 *   },
 * });
 */
export function useRemoveDiscordWebhookMutation(baseOptions?: Apollo.MutationHookOptions<RemoveDiscordWebhookMutation, RemoveDiscordWebhookMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<RemoveDiscordWebhookMutation, RemoveDiscordWebhookMutationVariables>(RemoveDiscordWebhookDocument, options);
      }
export type RemoveDiscordWebhookMutationHookResult = ReturnType<typeof useRemoveDiscordWebhookMutation>;
export type RemoveDiscordWebhookMutationResult = Apollo.MutationResult<RemoveDiscordWebhookMutation>;
export type RemoveDiscordWebhookMutationOptions = Apollo.BaseMutationOptions<RemoveDiscordWebhookMutation, RemoveDiscordWebhookMutationVariables>;
export const FactionDocument = gql`
    query Faction($id: Int!) {
  faction(id: $id) {
    id
    name
    description
    stationCount
    stationSystemCount
    memberCorporationCount
    memberCharacterCount
    sovereigntySystemCount
    solarSystem {
      id
      name
    }
    corporation {
      id
      name
    }
    militiaCorporation {
      id
      name
    }
  }
}
    `;

/**
 * __useFactionQuery__
 *
 * To run a query within a React component, call `useFactionQuery` and pass it any options that fit your needs.
 * When your component renders, `useFactionQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useFactionQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useFactionQuery(baseOptions: Apollo.QueryHookOptions<FactionQuery, FactionQueryVariables> & ({ variables: FactionQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<FactionQuery, FactionQueryVariables>(FactionDocument, options);
      }
export function useFactionLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<FactionQuery, FactionQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<FactionQuery, FactionQueryVariables>(FactionDocument, options);
        }
// @ts-ignore
export function useFactionSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<FactionQuery, FactionQueryVariables>): Apollo.UseSuspenseQueryResult<FactionQuery, FactionQueryVariables>;
export function useFactionSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FactionQuery, FactionQueryVariables>): Apollo.UseSuspenseQueryResult<FactionQuery | undefined, FactionQueryVariables>;
export function useFactionSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FactionQuery, FactionQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<FactionQuery, FactionQueryVariables>(FactionDocument, options);
        }
export type FactionQueryHookResult = ReturnType<typeof useFactionQuery>;
export type FactionLazyQueryHookResult = ReturnType<typeof useFactionLazyQuery>;
export type FactionSuspenseQueryHookResult = ReturnType<typeof useFactionSuspenseQuery>;
export type FactionQueryResult = Apollo.QueryResult<FactionQuery, FactionQueryVariables>;
export const FactionsDocument = gql`
    query Factions {
  factions {
    id
    name
    memberCorporationCount
    memberCharacterCount
    sovereigntySystemCount
  }
}
    `;

/**
 * __useFactionsQuery__
 *
 * To run a query within a React component, call `useFactionsQuery` and pass it any options that fit your needs.
 * When your component renders, `useFactionsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useFactionsQuery({
 *   variables: {
 *   },
 * });
 */
export function useFactionsQuery(baseOptions?: Apollo.QueryHookOptions<FactionsQuery, FactionsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<FactionsQuery, FactionsQueryVariables>(FactionsDocument, options);
      }
export function useFactionsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<FactionsQuery, FactionsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<FactionsQuery, FactionsQueryVariables>(FactionsDocument, options);
        }
// @ts-ignore
export function useFactionsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<FactionsQuery, FactionsQueryVariables>): Apollo.UseSuspenseQueryResult<FactionsQuery, FactionsQueryVariables>;
export function useFactionsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FactionsQuery, FactionsQueryVariables>): Apollo.UseSuspenseQueryResult<FactionsQuery | undefined, FactionsQueryVariables>;
export function useFactionsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FactionsQuery, FactionsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<FactionsQuery, FactionsQueryVariables>(FactionsDocument, options);
        }
export type FactionsQueryHookResult = ReturnType<typeof useFactionsQuery>;
export type FactionsLazyQueryHookResult = ReturnType<typeof useFactionsLazyQuery>;
export type FactionsSuspenseQueryHookResult = ReturnType<typeof useFactionsSuspenseQuery>;
export type FactionsQueryResult = Apollo.QueryResult<FactionsQuery, FactionsQueryVariables>;
export const FactionKillmailsDocument = gql`
    query FactionKillmails($filter: KillmailFilter) {
  killmails(filter: $filter) {
    items {
      id
      killmailTime
      totalValue
      attackerCount
      solo
      npc
      isWarRelated
      victim {
        character {
          id
          name
        }
        corporation {
          id
          name
        }
        alliance {
          id
          name
        }
        shipType {
          id
          name
          group {
            name
          }
          metaGroupId
          dogmaAttributes(ids: [422, 1692]) {
            attribute_id
            value
          }
        }
        damageTaken
      }
      finalBlow {
        character {
          id
          name
        }
        corporation {
          id
          name
        }
        alliance {
          id
          name
        }
      }
      attackers {
        character {
          id
          name
        }
        corporation {
          id
          name
        }
        alliance {
          id
          name
        }
      }
      solarSystem {
        id
        name
        securityStatus
        constellation {
          id
          name
          region {
            id
            name
          }
        }
      }
    }
    pageInfo {
      hasNextPage
      hasPreviousPage
      currentPage
      totalPages
      totalCount
    }
  }
}
    `;

/**
 * __useFactionKillmailsQuery__
 *
 * To run a query within a React component, call `useFactionKillmailsQuery` and pass it any options that fit your needs.
 * When your component renders, `useFactionKillmailsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useFactionKillmailsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useFactionKillmailsQuery(baseOptions?: Apollo.QueryHookOptions<FactionKillmailsQuery, FactionKillmailsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<FactionKillmailsQuery, FactionKillmailsQueryVariables>(FactionKillmailsDocument, options);
      }
export function useFactionKillmailsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<FactionKillmailsQuery, FactionKillmailsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<FactionKillmailsQuery, FactionKillmailsQueryVariables>(FactionKillmailsDocument, options);
        }
// @ts-ignore
export function useFactionKillmailsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<FactionKillmailsQuery, FactionKillmailsQueryVariables>): Apollo.UseSuspenseQueryResult<FactionKillmailsQuery, FactionKillmailsQueryVariables>;
export function useFactionKillmailsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FactionKillmailsQuery, FactionKillmailsQueryVariables>): Apollo.UseSuspenseQueryResult<FactionKillmailsQuery | undefined, FactionKillmailsQueryVariables>;
export function useFactionKillmailsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FactionKillmailsQuery, FactionKillmailsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<FactionKillmailsQuery, FactionKillmailsQueryVariables>(FactionKillmailsDocument, options);
        }
export type FactionKillmailsQueryHookResult = ReturnType<typeof useFactionKillmailsQuery>;
export type FactionKillmailsLazyQueryHookResult = ReturnType<typeof useFactionKillmailsLazyQuery>;
export type FactionKillmailsSuspenseQueryHookResult = ReturnType<typeof useFactionKillmailsSuspenseQuery>;
export type FactionKillmailsQueryResult = Apollo.QueryResult<FactionKillmailsQuery, FactionKillmailsQueryVariables>;
export const FactionCorporationsDocument = gql`
    query FactionCorporations($filter: CorporationFilter) {
  corporations(filter: $filter) {
    items {
      id
      name
      ticker
      member_count
      ceo {
        id
        name
      }
    }
    pageInfo {
      currentPage
      totalPages
      totalCount
      hasNextPage
      hasPreviousPage
    }
  }
}
    `;

/**
 * __useFactionCorporationsQuery__
 *
 * To run a query within a React component, call `useFactionCorporationsQuery` and pass it any options that fit your needs.
 * When your component renders, `useFactionCorporationsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useFactionCorporationsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useFactionCorporationsQuery(baseOptions?: Apollo.QueryHookOptions<FactionCorporationsQuery, FactionCorporationsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<FactionCorporationsQuery, FactionCorporationsQueryVariables>(FactionCorporationsDocument, options);
      }
export function useFactionCorporationsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<FactionCorporationsQuery, FactionCorporationsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<FactionCorporationsQuery, FactionCorporationsQueryVariables>(FactionCorporationsDocument, options);
        }
// @ts-ignore
export function useFactionCorporationsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<FactionCorporationsQuery, FactionCorporationsQueryVariables>): Apollo.UseSuspenseQueryResult<FactionCorporationsQuery, FactionCorporationsQueryVariables>;
export function useFactionCorporationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FactionCorporationsQuery, FactionCorporationsQueryVariables>): Apollo.UseSuspenseQueryResult<FactionCorporationsQuery | undefined, FactionCorporationsQueryVariables>;
export function useFactionCorporationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FactionCorporationsQuery, FactionCorporationsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<FactionCorporationsQuery, FactionCorporationsQueryVariables>(FactionCorporationsDocument, options);
        }
export type FactionCorporationsQueryHookResult = ReturnType<typeof useFactionCorporationsQuery>;
export type FactionCorporationsLazyQueryHookResult = ReturnType<typeof useFactionCorporationsLazyQuery>;
export type FactionCorporationsSuspenseQueryHookResult = ReturnType<typeof useFactionCorporationsSuspenseQuery>;
export type FactionCorporationsQueryResult = Apollo.QueryResult<FactionCorporationsQuery, FactionCorporationsQueryVariables>;
export const FactionTopCharactersDocument = gql`
    query FactionTopCharacters($factionId: Int!, $filter: TopTargetFilter) {
  factionTopCharacters(factionId: $factionId, filter: $filter) {
    killCount
    character {
      id
      name
      securityStatus
      corporation {
        id
        name
      }
      alliance {
        id
        name
      }
    }
  }
}
    `;

/**
 * __useFactionTopCharactersQuery__
 *
 * To run a query within a React component, call `useFactionTopCharactersQuery` and pass it any options that fit your needs.
 * When your component renders, `useFactionTopCharactersQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useFactionTopCharactersQuery({
 *   variables: {
 *      factionId: // value for 'factionId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useFactionTopCharactersQuery(baseOptions: Apollo.QueryHookOptions<FactionTopCharactersQuery, FactionTopCharactersQueryVariables> & ({ variables: FactionTopCharactersQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<FactionTopCharactersQuery, FactionTopCharactersQueryVariables>(FactionTopCharactersDocument, options);
      }
export function useFactionTopCharactersLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<FactionTopCharactersQuery, FactionTopCharactersQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<FactionTopCharactersQuery, FactionTopCharactersQueryVariables>(FactionTopCharactersDocument, options);
        }
// @ts-ignore
export function useFactionTopCharactersSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<FactionTopCharactersQuery, FactionTopCharactersQueryVariables>): Apollo.UseSuspenseQueryResult<FactionTopCharactersQuery, FactionTopCharactersQueryVariables>;
export function useFactionTopCharactersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FactionTopCharactersQuery, FactionTopCharactersQueryVariables>): Apollo.UseSuspenseQueryResult<FactionTopCharactersQuery | undefined, FactionTopCharactersQueryVariables>;
export function useFactionTopCharactersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FactionTopCharactersQuery, FactionTopCharactersQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<FactionTopCharactersQuery, FactionTopCharactersQueryVariables>(FactionTopCharactersDocument, options);
        }
export type FactionTopCharactersQueryHookResult = ReturnType<typeof useFactionTopCharactersQuery>;
export type FactionTopCharactersLazyQueryHookResult = ReturnType<typeof useFactionTopCharactersLazyQuery>;
export type FactionTopCharactersSuspenseQueryHookResult = ReturnType<typeof useFactionTopCharactersSuspenseQuery>;
export type FactionTopCharactersQueryResult = Apollo.QueryResult<FactionTopCharactersQuery, FactionTopCharactersQueryVariables>;
export const FactionTopCorporationsDocument = gql`
    query FactionTopCorporations($factionId: Int!, $filter: TopTargetFilter) {
  factionTopCorporations(factionId: $factionId, filter: $filter) {
    killCount
    corporation {
      id
      name
      ticker
    }
  }
}
    `;

/**
 * __useFactionTopCorporationsQuery__
 *
 * To run a query within a React component, call `useFactionTopCorporationsQuery` and pass it any options that fit your needs.
 * When your component renders, `useFactionTopCorporationsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useFactionTopCorporationsQuery({
 *   variables: {
 *      factionId: // value for 'factionId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useFactionTopCorporationsQuery(baseOptions: Apollo.QueryHookOptions<FactionTopCorporationsQuery, FactionTopCorporationsQueryVariables> & ({ variables: FactionTopCorporationsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<FactionTopCorporationsQuery, FactionTopCorporationsQueryVariables>(FactionTopCorporationsDocument, options);
      }
export function useFactionTopCorporationsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<FactionTopCorporationsQuery, FactionTopCorporationsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<FactionTopCorporationsQuery, FactionTopCorporationsQueryVariables>(FactionTopCorporationsDocument, options);
        }
// @ts-ignore
export function useFactionTopCorporationsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<FactionTopCorporationsQuery, FactionTopCorporationsQueryVariables>): Apollo.UseSuspenseQueryResult<FactionTopCorporationsQuery, FactionTopCorporationsQueryVariables>;
export function useFactionTopCorporationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FactionTopCorporationsQuery, FactionTopCorporationsQueryVariables>): Apollo.UseSuspenseQueryResult<FactionTopCorporationsQuery | undefined, FactionTopCorporationsQueryVariables>;
export function useFactionTopCorporationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FactionTopCorporationsQuery, FactionTopCorporationsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<FactionTopCorporationsQuery, FactionTopCorporationsQueryVariables>(FactionTopCorporationsDocument, options);
        }
export type FactionTopCorporationsQueryHookResult = ReturnType<typeof useFactionTopCorporationsQuery>;
export type FactionTopCorporationsLazyQueryHookResult = ReturnType<typeof useFactionTopCorporationsLazyQuery>;
export type FactionTopCorporationsSuspenseQueryHookResult = ReturnType<typeof useFactionTopCorporationsSuspenseQuery>;
export type FactionTopCorporationsQueryResult = Apollo.QueryResult<FactionTopCorporationsQuery, FactionTopCorporationsQueryVariables>;
export const FactionTopShipsDocument = gql`
    query FactionTopShips($factionId: Int!, $filter: TopTargetFilter) {
  factionTopShips(factionId: $factionId, filter: $filter) {
    killCount
    shipType {
      id
      name
      metaGroupId
      dogmaAttributes(ids: [422, 1692]) {
        attribute_id
        value
      }
    }
  }
}
    `;

/**
 * __useFactionTopShipsQuery__
 *
 * To run a query within a React component, call `useFactionTopShipsQuery` and pass it any options that fit your needs.
 * When your component renders, `useFactionTopShipsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useFactionTopShipsQuery({
 *   variables: {
 *      factionId: // value for 'factionId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useFactionTopShipsQuery(baseOptions: Apollo.QueryHookOptions<FactionTopShipsQuery, FactionTopShipsQueryVariables> & ({ variables: FactionTopShipsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<FactionTopShipsQuery, FactionTopShipsQueryVariables>(FactionTopShipsDocument, options);
      }
export function useFactionTopShipsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<FactionTopShipsQuery, FactionTopShipsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<FactionTopShipsQuery, FactionTopShipsQueryVariables>(FactionTopShipsDocument, options);
        }
// @ts-ignore
export function useFactionTopShipsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<FactionTopShipsQuery, FactionTopShipsQueryVariables>): Apollo.UseSuspenseQueryResult<FactionTopShipsQuery, FactionTopShipsQueryVariables>;
export function useFactionTopShipsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FactionTopShipsQuery, FactionTopShipsQueryVariables>): Apollo.UseSuspenseQueryResult<FactionTopShipsQuery | undefined, FactionTopShipsQueryVariables>;
export function useFactionTopShipsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FactionTopShipsQuery, FactionTopShipsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<FactionTopShipsQuery, FactionTopShipsQueryVariables>(FactionTopShipsDocument, options);
        }
export type FactionTopShipsQueryHookResult = ReturnType<typeof useFactionTopShipsQuery>;
export type FactionTopShipsLazyQueryHookResult = ReturnType<typeof useFactionTopShipsLazyQuery>;
export type FactionTopShipsSuspenseQueryHookResult = ReturnType<typeof useFactionTopShipsSuspenseQuery>;
export type FactionTopShipsQueryResult = Apollo.QueryResult<FactionTopShipsQuery, FactionTopShipsQueryVariables>;
export const FactionTopFactionTargetsDocument = gql`
    query FactionTopFactionTargets($factionId: Int!, $filter: TopTargetFilter) {
  factionTopFactionTargets(factionId: $factionId, filter: $filter) {
    killCount
    faction {
      id
      name
    }
  }
}
    `;

/**
 * __useFactionTopFactionTargetsQuery__
 *
 * To run a query within a React component, call `useFactionTopFactionTargetsQuery` and pass it any options that fit your needs.
 * When your component renders, `useFactionTopFactionTargetsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useFactionTopFactionTargetsQuery({
 *   variables: {
 *      factionId: // value for 'factionId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useFactionTopFactionTargetsQuery(baseOptions: Apollo.QueryHookOptions<FactionTopFactionTargetsQuery, FactionTopFactionTargetsQueryVariables> & ({ variables: FactionTopFactionTargetsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<FactionTopFactionTargetsQuery, FactionTopFactionTargetsQueryVariables>(FactionTopFactionTargetsDocument, options);
      }
export function useFactionTopFactionTargetsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<FactionTopFactionTargetsQuery, FactionTopFactionTargetsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<FactionTopFactionTargetsQuery, FactionTopFactionTargetsQueryVariables>(FactionTopFactionTargetsDocument, options);
        }
// @ts-ignore
export function useFactionTopFactionTargetsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<FactionTopFactionTargetsQuery, FactionTopFactionTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<FactionTopFactionTargetsQuery, FactionTopFactionTargetsQueryVariables>;
export function useFactionTopFactionTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FactionTopFactionTargetsQuery, FactionTopFactionTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<FactionTopFactionTargetsQuery | undefined, FactionTopFactionTargetsQueryVariables>;
export function useFactionTopFactionTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FactionTopFactionTargetsQuery, FactionTopFactionTargetsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<FactionTopFactionTargetsQuery, FactionTopFactionTargetsQueryVariables>(FactionTopFactionTargetsDocument, options);
        }
export type FactionTopFactionTargetsQueryHookResult = ReturnType<typeof useFactionTopFactionTargetsQuery>;
export type FactionTopFactionTargetsLazyQueryHookResult = ReturnType<typeof useFactionTopFactionTargetsLazyQuery>;
export type FactionTopFactionTargetsSuspenseQueryHookResult = ReturnType<typeof useFactionTopFactionTargetsSuspenseQuery>;
export type FactionTopFactionTargetsQueryResult = Apollo.QueryResult<FactionTopFactionTargetsQuery, FactionTopFactionTargetsQueryVariables>;
export const FactionTopShipTargetsDocument = gql`
    query FactionTopShipTargets($factionId: Int!, $filter: TopTargetFilter) {
  factionTopShipTargets(factionId: $factionId, filter: $filter) {
    killCount
    shipType {
      id
      name
      metaGroupId
      dogmaAttributes(ids: [422, 1692]) {
        attribute_id
        value
      }
    }
  }
}
    `;

/**
 * __useFactionTopShipTargetsQuery__
 *
 * To run a query within a React component, call `useFactionTopShipTargetsQuery` and pass it any options that fit your needs.
 * When your component renders, `useFactionTopShipTargetsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useFactionTopShipTargetsQuery({
 *   variables: {
 *      factionId: // value for 'factionId'
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useFactionTopShipTargetsQuery(baseOptions: Apollo.QueryHookOptions<FactionTopShipTargetsQuery, FactionTopShipTargetsQueryVariables> & ({ variables: FactionTopShipTargetsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<FactionTopShipTargetsQuery, FactionTopShipTargetsQueryVariables>(FactionTopShipTargetsDocument, options);
      }
export function useFactionTopShipTargetsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<FactionTopShipTargetsQuery, FactionTopShipTargetsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<FactionTopShipTargetsQuery, FactionTopShipTargetsQueryVariables>(FactionTopShipTargetsDocument, options);
        }
// @ts-ignore
export function useFactionTopShipTargetsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<FactionTopShipTargetsQuery, FactionTopShipTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<FactionTopShipTargetsQuery, FactionTopShipTargetsQueryVariables>;
export function useFactionTopShipTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FactionTopShipTargetsQuery, FactionTopShipTargetsQueryVariables>): Apollo.UseSuspenseQueryResult<FactionTopShipTargetsQuery | undefined, FactionTopShipTargetsQueryVariables>;
export function useFactionTopShipTargetsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<FactionTopShipTargetsQuery, FactionTopShipTargetsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<FactionTopShipTargetsQuery, FactionTopShipTargetsQueryVariables>(FactionTopShipTargetsDocument, options);
        }
export type FactionTopShipTargetsQueryHookResult = ReturnType<typeof useFactionTopShipTargetsQuery>;
export type FactionTopShipTargetsLazyQueryHookResult = ReturnType<typeof useFactionTopShipTargetsLazyQuery>;
export type FactionTopShipTargetsSuspenseQueryHookResult = ReturnType<typeof useFactionTopShipTargetsSuspenseQuery>;
export type FactionTopShipTargetsQueryResult = Apollo.QueryResult<FactionTopShipTargetsQuery, FactionTopShipTargetsQueryVariables>;
export const IntelReportDocument = gql`
    query IntelReport($id: ID!) {
  intelReport(id: $id) {
    id
    createdAt
    expiresAt
    result {
      ...IntelResultFields
    }
  }
}
    ${IntelResultFieldsFragmentDoc}`;

/**
 * __useIntelReportQuery__
 *
 * To run a query within a React component, call `useIntelReportQuery` and pass it any options that fit your needs.
 * When your component renders, `useIntelReportQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useIntelReportQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useIntelReportQuery(baseOptions: Apollo.QueryHookOptions<IntelReportQuery, IntelReportQueryVariables> & ({ variables: IntelReportQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<IntelReportQuery, IntelReportQueryVariables>(IntelReportDocument, options);
      }
export function useIntelReportLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<IntelReportQuery, IntelReportQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<IntelReportQuery, IntelReportQueryVariables>(IntelReportDocument, options);
        }
// @ts-ignore
export function useIntelReportSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<IntelReportQuery, IntelReportQueryVariables>): Apollo.UseSuspenseQueryResult<IntelReportQuery, IntelReportQueryVariables>;
export function useIntelReportSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<IntelReportQuery, IntelReportQueryVariables>): Apollo.UseSuspenseQueryResult<IntelReportQuery | undefined, IntelReportQueryVariables>;
export function useIntelReportSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<IntelReportQuery, IntelReportQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<IntelReportQuery, IntelReportQueryVariables>(IntelReportDocument, options);
        }
export type IntelReportQueryHookResult = ReturnType<typeof useIntelReportQuery>;
export type IntelReportLazyQueryHookResult = ReturnType<typeof useIntelReportLazyQuery>;
export type IntelReportSuspenseQueryHookResult = ReturnType<typeof useIntelReportSuspenseQuery>;
export type IntelReportQueryResult = Apollo.QueryResult<IntelReportQuery, IntelReportQueryVariables>;
export const ShareIntelReportDocument = gql`
    mutation ShareIntelReport($text: String!, $ttl: IntelReportTtl) {
  shareIntelReport(text: $text, ttl: $ttl) {
    id
    createdAt
    expiresAt
  }
}
    `;
export type ShareIntelReportMutationFn = Apollo.MutationFunction<ShareIntelReportMutation, ShareIntelReportMutationVariables>;

/**
 * __useShareIntelReportMutation__
 *
 * To run a mutation, you first call `useShareIntelReportMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useShareIntelReportMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [shareIntelReportMutation, { data, loading, error }] = useShareIntelReportMutation({
 *   variables: {
 *      text: // value for 'text'
 *      ttl: // value for 'ttl'
 *   },
 * });
 */
export function useShareIntelReportMutation(baseOptions?: Apollo.MutationHookOptions<ShareIntelReportMutation, ShareIntelReportMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<ShareIntelReportMutation, ShareIntelReportMutationVariables>(ShareIntelReportDocument, options);
      }
export type ShareIntelReportMutationHookResult = ReturnType<typeof useShareIntelReportMutation>;
export type ShareIntelReportMutationResult = Apollo.MutationResult<ShareIntelReportMutation>;
export type ShareIntelReportMutationOptions = Apollo.BaseMutationOptions<ShareIntelReportMutation, ShareIntelReportMutationVariables>;
export const KillmailDocument = gql`
    query Killmail($id: ID!) {
  killmail(id: $id) {
    id
    killmailHash
    killmailTime
    destroyedValue
    droppedValue
    totalValue
    attackerCount
    solo
    npc
    isWarRelated
    solarSystem {
      id
      name
      securityStatus
      constellation {
        id
        name
        region {
          id
          name
        }
      }
    }
    location {
      kind
      id
      name
      distance
    }
    victim {
      damageTaken
      shipUnitPrice
      character {
        id
        name
      }
      corporation {
        id
        name
        ticker
      }
      alliance {
        id
        name
        ticker
      }
      shipType {
        id
        name
        description
        metaGroupId
        dogmaAttributes(ids: [422, 1692]) {
          attribute_id
          value
        }
        group {
          name
          category {
            name
          }
        }
      }
    }
    attackers {
      damageDone
      finalBlow
      securityStatus
      character {
        id
        name
      }
      corporation {
        id
        name
      }
      alliance {
        id
        name
      }
      shipType {
        id
        name
        metaGroupId
        dogmaAttributes(ids: [422, 1692]) {
          attribute_id
          value
        }
        group {
          name
        }
      }
      weaponType {
        id
        name
      }
    }
    fitting {
      highSlots {
        totalSlots
        slots {
          slotIndex
          module {
            flag
            singleton
            unitPrice
            itemType {
              id
              name
              volume
              group {
                name
              }
            }
            quantityDropped
            quantityDestroyed
            charge {
              singleton
              unitPrice
              itemType {
                id
                name
                volume
                group {
                  name
                  category {
                    name
                  }
                }
              }
              quantityDropped
              quantityDestroyed
            }
          }
        }
      }
      midSlots {
        totalSlots
        slots {
          slotIndex
          module {
            flag
            singleton
            unitPrice
            itemType {
              id
              name
              volume
              group {
                name
              }
            }
            quantityDropped
            quantityDestroyed
            charge {
              singleton
              unitPrice
              itemType {
                id
                name
                volume
                group {
                  name
                }
              }
              quantityDropped
              quantityDestroyed
            }
          }
        }
      }
      lowSlots {
        totalSlots
        slots {
          slotIndex
          module {
            flag
            singleton
            unitPrice
            itemType {
              id
              name
              volume
              group {
                name
              }
            }
            quantityDropped
            quantityDestroyed
            charge {
              singleton
              unitPrice
              itemType {
                id
                name
                volume
                group {
                  name
                }
              }
              quantityDropped
              quantityDestroyed
            }
          }
        }
      }
      rigs {
        totalSlots
        slots {
          slotIndex
          module {
            flag
            singleton
            unitPrice
            itemType {
              id
              name
              volume
              group {
                name
                category {
                  name
                }
              }
            }
            quantityDropped
            quantityDestroyed
          }
        }
      }
      subsystems {
        totalSlots
        slots {
          slotIndex
          module {
            flag
            singleton
            unitPrice
            itemType {
              id
              name
              volume
              group {
                name
                category {
                  name
                }
              }
            }
            quantityDropped
            quantityDestroyed
          }
        }
      }
      serviceSlots {
        totalSlots
        slots {
          slotIndex
          module {
            flag
            singleton
            unitPrice
            itemType {
              id
              name
              volume
              group {
                name
                category {
                  name
                }
              }
            }
            quantityDropped
            quantityDestroyed
          }
        }
      }
      implants {
        totalSlots
        slots {
          slotIndex
          module {
            singleton
            unitPrice
            itemType {
              id
              name
              volume
              group {
                name
                category {
                  name
                }
              }
            }
            quantityDropped
            quantityDestroyed
          }
        }
      }
      cargo {
        flag
        singleton
        unitPrice
        itemType {
          id
          name
          volume
          group {
            name
            category {
              name
            }
          }
        }
        quantityDropped
        quantityDestroyed
        contents {
          flag
          singleton
          unitPrice
          itemType {
            id
            name
            volume
            group {
              name
              category {
                name
              }
            }
          }
          quantityDropped
          quantityDestroyed
        }
      }
      droneBay {
        flag
        singleton
        unitPrice
        itemType {
          id
          name
          volume
          group {
            name
            category {
              name
            }
          }
        }
        quantityDropped
        quantityDestroyed
      }
      fleetHangar {
        flag
        singleton
        unitPrice
        itemType {
          id
          name
          volume
          group {
            name
            category {
              name
            }
          }
        }
        quantityDropped
        quantityDestroyed
        contents {
          flag
          singleton
          unitPrice
          itemType {
            id
            name
            volume
            group {
              name
              category {
                name
              }
            }
          }
          quantityDropped
          quantityDestroyed
        }
      }
      shipHangar {
        flag
        singleton
        unitPrice
        itemType {
          id
          name
          volume
          group {
            name
            category {
              name
            }
          }
        }
        quantityDropped
        quantityDestroyed
        contents {
          flag
          singleton
          unitPrice
          itemType {
            id
            name
            volume
            group {
              name
              category {
                name
              }
            }
          }
          quantityDropped
          quantityDestroyed
        }
      }
      infrastructureHangar {
        flag
        singleton
        unitPrice
        itemType {
          id
          name
          volume
          group {
            name
            category {
              name
            }
          }
        }
        quantityDropped
        quantityDestroyed
        contents {
          flag
          singleton
          unitPrice
          itemType {
            id
            name
            volume
            group {
              name
              category {
                name
              }
            }
          }
          quantityDropped
          quantityDestroyed
        }
      }
      fuelBay {
        flag
        singleton
        unitPrice
        itemType {
          id
          name
          volume
          group {
            name
            category {
              name
            }
          }
        }
        quantityDropped
        quantityDestroyed
      }
      oreHold {
        flag
        singleton
        unitPrice
        itemType {
          id
          name
          volume
          group {
            name
            category {
              name
            }
          }
        }
        quantityDropped
        quantityDestroyed
      }
      gasHold {
        flag
        singleton
        unitPrice
        itemType {
          id
          name
          volume
          group {
            name
            category {
              name
            }
          }
        }
        quantityDropped
        quantityDestroyed
      }
      mineralHold {
        flag
        singleton
        unitPrice
        itemType {
          id
          name
          volume
          group {
            name
            category {
              name
            }
          }
        }
        quantityDropped
        quantityDestroyed
      }
      salvageHold {
        flag
        singleton
        unitPrice
        itemType {
          id
          name
          volume
          group {
            name
            category {
              name
            }
          }
        }
        quantityDropped
        quantityDestroyed
      }
      planetaryCommoditiesHold {
        flag
        singleton
        unitPrice
        itemType {
          id
          name
          volume
          group {
            name
            category {
              name
            }
          }
        }
        quantityDropped
        quantityDestroyed
      }
      iceHold {
        flag
        singleton
        unitPrice
        itemType {
          id
          name
          volume
          group {
            name
            category {
              name
            }
          }
        }
        quantityDropped
        quantityDestroyed
      }
      infrastructureHold {
        flag
        singleton
        unitPrice
        itemType {
          id
          name
          volume
          group {
            name
            category {
              name
            }
          }
        }
        quantityDropped
        quantityDestroyed
      }
      fighterBay {
        flag
        singleton
        unitPrice
        itemType {
          id
          name
          volume
          group {
            name
            category {
              name
            }
          }
        }
        quantityDropped
        quantityDestroyed
      }
      structureFuel {
        flag
        singleton
        unitPrice
        itemType {
          id
          name
          volume
          group {
            name
            category {
              name
            }
          }
        }
        quantityDropped
        quantityDestroyed
      }
      coreRoom {
        flag
        singleton
        unitPrice
        itemType {
          id
          name
          volume
          group {
            name
            category {
              name
            }
          }
        }
        quantityDropped
        quantityDestroyed
      }
    }
  }
}
    `;

/**
 * __useKillmailQuery__
 *
 * To run a query within a React component, call `useKillmailQuery` and pass it any options that fit your needs.
 * When your component renders, `useKillmailQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useKillmailQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useKillmailQuery(baseOptions: Apollo.QueryHookOptions<KillmailQuery, KillmailQueryVariables> & ({ variables: KillmailQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<KillmailQuery, KillmailQueryVariables>(KillmailDocument, options);
      }
export function useKillmailLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<KillmailQuery, KillmailQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<KillmailQuery, KillmailQueryVariables>(KillmailDocument, options);
        }
// @ts-ignore
export function useKillmailSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<KillmailQuery, KillmailQueryVariables>): Apollo.UseSuspenseQueryResult<KillmailQuery, KillmailQueryVariables>;
export function useKillmailSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<KillmailQuery, KillmailQueryVariables>): Apollo.UseSuspenseQueryResult<KillmailQuery | undefined, KillmailQueryVariables>;
export function useKillmailSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<KillmailQuery, KillmailQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<KillmailQuery, KillmailQueryVariables>(KillmailDocument, options);
        }
export type KillmailQueryHookResult = ReturnType<typeof useKillmailQuery>;
export type KillmailLazyQueryHookResult = ReturnType<typeof useKillmailLazyQuery>;
export type KillmailSuspenseQueryHookResult = ReturnType<typeof useKillmailSuspenseQuery>;
export type KillmailQueryResult = Apollo.QueryResult<KillmailQuery, KillmailQueryVariables>;
export const KillmailsDocument = gql`
    query Killmails($filter: KillmailFilter) {
  killmails(filter: $filter) {
    items {
      id
      killmailTime
      totalValue
      attackerCount
      solo
      npc
      isWarRelated
      solarSystem {
        id
        name
        securityStatus
        constellation {
          id
          name
          region {
            id
            name
          }
        }
      }
      victim {
        character {
          id
          name
        }
        corporation {
          id
          name
        }
        alliance {
          id
          name
        }
        shipType {
          id
          name
          group {
            id
            name
          }
          metaGroupId
          dogmaAttributes(ids: [422, 1692]) {
            attribute_id
            value
          }
        }
        damageTaken
      }
      finalBlow {
        character {
          id
          name
        }
        corporation {
          id
          name
        }
        alliance {
          id
          name
        }
      }
      attackers {
        character {
          id
          name
        }
        corporation {
          id
          name
        }
        alliance {
          id
          name
        }
      }
    }
    pageInfo {
      hasNextPage
      hasPreviousPage
      currentPage
      totalPages
      totalCount
    }
  }
}
    `;

/**
 * __useKillmailsQuery__
 *
 * To run a query within a React component, call `useKillmailsQuery` and pass it any options that fit your needs.
 * When your component renders, `useKillmailsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useKillmailsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useKillmailsQuery(baseOptions?: Apollo.QueryHookOptions<KillmailsQuery, KillmailsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<KillmailsQuery, KillmailsQueryVariables>(KillmailsDocument, options);
      }
export function useKillmailsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<KillmailsQuery, KillmailsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<KillmailsQuery, KillmailsQueryVariables>(KillmailsDocument, options);
        }
// @ts-ignore
export function useKillmailsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<KillmailsQuery, KillmailsQueryVariables>): Apollo.UseSuspenseQueryResult<KillmailsQuery, KillmailsQueryVariables>;
export function useKillmailsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<KillmailsQuery, KillmailsQueryVariables>): Apollo.UseSuspenseQueryResult<KillmailsQuery | undefined, KillmailsQueryVariables>;
export function useKillmailsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<KillmailsQuery, KillmailsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<KillmailsQuery, KillmailsQueryVariables>(KillmailsDocument, options);
        }
export type KillmailsQueryHookResult = ReturnType<typeof useKillmailsQuery>;
export type KillmailsLazyQueryHookResult = ReturnType<typeof useKillmailsLazyQuery>;
export type KillmailsSuspenseQueryHookResult = ReturnType<typeof useKillmailsSuspenseQuery>;
export type KillmailsQueryResult = Apollo.QueryResult<KillmailsQuery, KillmailsQueryVariables>;
export const KillmailsDateCountsDocument = gql`
    query KillmailsDateCounts($filter: KillmailFilter) {
  killmailsDateCounts(filter: $filter) {
    date
    count
    iskDestroyed
    iskLost
  }
}
    `;

/**
 * __useKillmailsDateCountsQuery__
 *
 * To run a query within a React component, call `useKillmailsDateCountsQuery` and pass it any options that fit your needs.
 * When your component renders, `useKillmailsDateCountsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useKillmailsDateCountsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useKillmailsDateCountsQuery(baseOptions?: Apollo.QueryHookOptions<KillmailsDateCountsQuery, KillmailsDateCountsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<KillmailsDateCountsQuery, KillmailsDateCountsQueryVariables>(KillmailsDateCountsDocument, options);
      }
export function useKillmailsDateCountsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<KillmailsDateCountsQuery, KillmailsDateCountsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<KillmailsDateCountsQuery, KillmailsDateCountsQueryVariables>(KillmailsDateCountsDocument, options);
        }
// @ts-ignore
export function useKillmailsDateCountsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<KillmailsDateCountsQuery, KillmailsDateCountsQueryVariables>): Apollo.UseSuspenseQueryResult<KillmailsDateCountsQuery, KillmailsDateCountsQueryVariables>;
export function useKillmailsDateCountsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<KillmailsDateCountsQuery, KillmailsDateCountsQueryVariables>): Apollo.UseSuspenseQueryResult<KillmailsDateCountsQuery | undefined, KillmailsDateCountsQueryVariables>;
export function useKillmailsDateCountsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<KillmailsDateCountsQuery, KillmailsDateCountsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<KillmailsDateCountsQuery, KillmailsDateCountsQueryVariables>(KillmailsDateCountsDocument, options);
        }
export type KillmailsDateCountsQueryHookResult = ReturnType<typeof useKillmailsDateCountsQuery>;
export type KillmailsDateCountsLazyQueryHookResult = ReturnType<typeof useKillmailsDateCountsLazyQuery>;
export type KillmailsDateCountsSuspenseQueryHookResult = ReturnType<typeof useKillmailsDateCountsSuspenseQuery>;
export type KillmailsDateCountsQueryResult = Apollo.QueryResult<KillmailsDateCountsQuery, KillmailsDateCountsQueryVariables>;
export const MapCelestialsDocument = gql`
    query MapCelestials($systemIds: [Int!]!) {
  mapCelestials(systemIds: $systemIds) {
    id
    systemId
    name
    kind
    x
    z
    orbitIndex
    planetId
    destinationSystemId
  }
}
    `;

/**
 * __useMapCelestialsQuery__
 *
 * To run a query within a React component, call `useMapCelestialsQuery` and pass it any options that fit your needs.
 * When your component renders, `useMapCelestialsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useMapCelestialsQuery({
 *   variables: {
 *      systemIds: // value for 'systemIds'
 *   },
 * });
 */
export function useMapCelestialsQuery(baseOptions: Apollo.QueryHookOptions<MapCelestialsQuery, MapCelestialsQueryVariables> & ({ variables: MapCelestialsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<MapCelestialsQuery, MapCelestialsQueryVariables>(MapCelestialsDocument, options);
      }
export function useMapCelestialsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<MapCelestialsQuery, MapCelestialsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<MapCelestialsQuery, MapCelestialsQueryVariables>(MapCelestialsDocument, options);
        }
// @ts-ignore
export function useMapCelestialsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<MapCelestialsQuery, MapCelestialsQueryVariables>): Apollo.UseSuspenseQueryResult<MapCelestialsQuery, MapCelestialsQueryVariables>;
export function useMapCelestialsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MapCelestialsQuery, MapCelestialsQueryVariables>): Apollo.UseSuspenseQueryResult<MapCelestialsQuery | undefined, MapCelestialsQueryVariables>;
export function useMapCelestialsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MapCelestialsQuery, MapCelestialsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<MapCelestialsQuery, MapCelestialsQueryVariables>(MapCelestialsDocument, options);
        }
export type MapCelestialsQueryHookResult = ReturnType<typeof useMapCelestialsQuery>;
export type MapCelestialsLazyQueryHookResult = ReturnType<typeof useMapCelestialsLazyQuery>;
export type MapCelestialsSuspenseQueryHookResult = ReturnType<typeof useMapCelestialsSuspenseQuery>;
export type MapCelestialsQueryResult = Apollo.QueryResult<MapCelestialsQuery, MapCelestialsQueryVariables>;
export const MapGeometryDocument = gql`
    query MapGeometry($scope: MapScope!, $projection: MapProjection!) {
  mapGeometry(scope: $scope, projection: $projection) {
    scope
    bounds {
      minX
      maxX
      minZ
      maxZ
    }
    nodes {
      systemId
      name
      x
      z
      radius
      securityStatus
      constellationId
      regionId
    }
    edges {
      from
      to
    }
  }
}
    `;

/**
 * __useMapGeometryQuery__
 *
 * To run a query within a React component, call `useMapGeometryQuery` and pass it any options that fit your needs.
 * When your component renders, `useMapGeometryQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useMapGeometryQuery({
 *   variables: {
 *      scope: // value for 'scope'
 *      projection: // value for 'projection'
 *   },
 * });
 */
export function useMapGeometryQuery(baseOptions: Apollo.QueryHookOptions<MapGeometryQuery, MapGeometryQueryVariables> & ({ variables: MapGeometryQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<MapGeometryQuery, MapGeometryQueryVariables>(MapGeometryDocument, options);
      }
export function useMapGeometryLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<MapGeometryQuery, MapGeometryQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<MapGeometryQuery, MapGeometryQueryVariables>(MapGeometryDocument, options);
        }
// @ts-ignore
export function useMapGeometrySuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<MapGeometryQuery, MapGeometryQueryVariables>): Apollo.UseSuspenseQueryResult<MapGeometryQuery, MapGeometryQueryVariables>;
export function useMapGeometrySuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MapGeometryQuery, MapGeometryQueryVariables>): Apollo.UseSuspenseQueryResult<MapGeometryQuery | undefined, MapGeometryQueryVariables>;
export function useMapGeometrySuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MapGeometryQuery, MapGeometryQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<MapGeometryQuery, MapGeometryQueryVariables>(MapGeometryDocument, options);
        }
export type MapGeometryQueryHookResult = ReturnType<typeof useMapGeometryQuery>;
export type MapGeometryLazyQueryHookResult = ReturnType<typeof useMapGeometryLazyQuery>;
export type MapGeometrySuspenseQueryHookResult = ReturnType<typeof useMapGeometrySuspenseQuery>;
export type MapGeometryQueryResult = Apollo.QueryResult<MapGeometryQuery, MapGeometryQueryVariables>;
export const MapLabelsDocument = gql`
    query MapLabels($scope: MapScope!, $kind: MapLabelKind!, $projection: MapProjection!) {
  mapLabels(scope: $scope, kind: $kind, projection: $projection) {
    id
    name
    kind
    x
    z
    systemId
    bounds {
      minX
      maxX
      minZ
      maxZ
    }
  }
}
    `;

/**
 * __useMapLabelsQuery__
 *
 * To run a query within a React component, call `useMapLabelsQuery` and pass it any options that fit your needs.
 * When your component renders, `useMapLabelsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useMapLabelsQuery({
 *   variables: {
 *      scope: // value for 'scope'
 *      kind: // value for 'kind'
 *      projection: // value for 'projection'
 *   },
 * });
 */
export function useMapLabelsQuery(baseOptions: Apollo.QueryHookOptions<MapLabelsQuery, MapLabelsQueryVariables> & ({ variables: MapLabelsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<MapLabelsQuery, MapLabelsQueryVariables>(MapLabelsDocument, options);
      }
export function useMapLabelsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<MapLabelsQuery, MapLabelsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<MapLabelsQuery, MapLabelsQueryVariables>(MapLabelsDocument, options);
        }
// @ts-ignore
export function useMapLabelsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<MapLabelsQuery, MapLabelsQueryVariables>): Apollo.UseSuspenseQueryResult<MapLabelsQuery, MapLabelsQueryVariables>;
export function useMapLabelsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MapLabelsQuery, MapLabelsQueryVariables>): Apollo.UseSuspenseQueryResult<MapLabelsQuery | undefined, MapLabelsQueryVariables>;
export function useMapLabelsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MapLabelsQuery, MapLabelsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<MapLabelsQuery, MapLabelsQueryVariables>(MapLabelsDocument, options);
        }
export type MapLabelsQueryHookResult = ReturnType<typeof useMapLabelsQuery>;
export type MapLabelsLazyQueryHookResult = ReturnType<typeof useMapLabelsLazyQuery>;
export type MapLabelsSuspenseQueryHookResult = ReturnType<typeof useMapLabelsSuspenseQuery>;
export type MapLabelsQueryResult = Apollo.QueryResult<MapLabelsQuery, MapLabelsQueryVariables>;
export const MapSovCampaignsDocument = gql`
    query MapSovCampaigns {
  sovereigntyActiveCampaigns(limit: 200) {
    campaignId
    eventType
    solarSystemId
    solarSystemName
    regionName
    defenderId
    defenderName
    defenderTicker
    defenderScore
    attackersScore
    startTime
    updatedAt
  }
}
    `;

/**
 * __useMapSovCampaignsQuery__
 *
 * To run a query within a React component, call `useMapSovCampaignsQuery` and pass it any options that fit your needs.
 * When your component renders, `useMapSovCampaignsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useMapSovCampaignsQuery({
 *   variables: {
 *   },
 * });
 */
export function useMapSovCampaignsQuery(baseOptions?: Apollo.QueryHookOptions<MapSovCampaignsQuery, MapSovCampaignsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<MapSovCampaignsQuery, MapSovCampaignsQueryVariables>(MapSovCampaignsDocument, options);
      }
export function useMapSovCampaignsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<MapSovCampaignsQuery, MapSovCampaignsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<MapSovCampaignsQuery, MapSovCampaignsQueryVariables>(MapSovCampaignsDocument, options);
        }
// @ts-ignore
export function useMapSovCampaignsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<MapSovCampaignsQuery, MapSovCampaignsQueryVariables>): Apollo.UseSuspenseQueryResult<MapSovCampaignsQuery, MapSovCampaignsQueryVariables>;
export function useMapSovCampaignsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MapSovCampaignsQuery, MapSovCampaignsQueryVariables>): Apollo.UseSuspenseQueryResult<MapSovCampaignsQuery | undefined, MapSovCampaignsQueryVariables>;
export function useMapSovCampaignsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MapSovCampaignsQuery, MapSovCampaignsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<MapSovCampaignsQuery, MapSovCampaignsQueryVariables>(MapSovCampaignsDocument, options);
        }
export type MapSovCampaignsQueryHookResult = ReturnType<typeof useMapSovCampaignsQuery>;
export type MapSovCampaignsLazyQueryHookResult = ReturnType<typeof useMapSovCampaignsLazyQuery>;
export type MapSovCampaignsSuspenseQueryHookResult = ReturnType<typeof useMapSovCampaignsSuspenseQuery>;
export type MapSovCampaignsQueryResult = Apollo.QueryResult<MapSovCampaignsQuery, MapSovCampaignsQueryVariables>;
export const MapSovChangesDocument = gql`
    query MapSovChanges {
  recentTerritoryChanges(limit: 50) {
    id
    solarSystemId
    solarSystemName
    previousOwnerId
    previousOwnerName
    newOwnerId
    newOwnerName
    changeType
    detectedAt
  }
}
    `;

/**
 * __useMapSovChangesQuery__
 *
 * To run a query within a React component, call `useMapSovChangesQuery` and pass it any options that fit your needs.
 * When your component renders, `useMapSovChangesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useMapSovChangesQuery({
 *   variables: {
 *   },
 * });
 */
export function useMapSovChangesQuery(baseOptions?: Apollo.QueryHookOptions<MapSovChangesQuery, MapSovChangesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<MapSovChangesQuery, MapSovChangesQueryVariables>(MapSovChangesDocument, options);
      }
export function useMapSovChangesLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<MapSovChangesQuery, MapSovChangesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<MapSovChangesQuery, MapSovChangesQueryVariables>(MapSovChangesDocument, options);
        }
// @ts-ignore
export function useMapSovChangesSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<MapSovChangesQuery, MapSovChangesQueryVariables>): Apollo.UseSuspenseQueryResult<MapSovChangesQuery, MapSovChangesQueryVariables>;
export function useMapSovChangesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MapSovChangesQuery, MapSovChangesQueryVariables>): Apollo.UseSuspenseQueryResult<MapSovChangesQuery | undefined, MapSovChangesQueryVariables>;
export function useMapSovChangesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MapSovChangesQuery, MapSovChangesQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<MapSovChangesQuery, MapSovChangesQueryVariables>(MapSovChangesDocument, options);
        }
export type MapSovChangesQueryHookResult = ReturnType<typeof useMapSovChangesQuery>;
export type MapSovChangesLazyQueryHookResult = ReturnType<typeof useMapSovChangesLazyQuery>;
export type MapSovChangesSuspenseQueryHookResult = ReturnType<typeof useMapSovChangesSuspenseQuery>;
export type MapSovChangesQueryResult = Apollo.QueryResult<MapSovChangesQuery, MapSovChangesQueryVariables>;
export const MapSovereigntyDocument = gql`
    query MapSovereignty($scope: MapScope!) {
  mapSovereignty(scope: $scope) {
    scope
    updatedAt
    owners {
      ownerId
      kind
      name
      ticker
      systemCount
    }
    systems {
      systemId
      ownerId
    }
  }
}
    `;

/**
 * __useMapSovereigntyQuery__
 *
 * To run a query within a React component, call `useMapSovereigntyQuery` and pass it any options that fit your needs.
 * When your component renders, `useMapSovereigntyQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useMapSovereigntyQuery({
 *   variables: {
 *      scope: // value for 'scope'
 *   },
 * });
 */
export function useMapSovereigntyQuery(baseOptions: Apollo.QueryHookOptions<MapSovereigntyQuery, MapSovereigntyQueryVariables> & ({ variables: MapSovereigntyQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<MapSovereigntyQuery, MapSovereigntyQueryVariables>(MapSovereigntyDocument, options);
      }
export function useMapSovereigntyLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<MapSovereigntyQuery, MapSovereigntyQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<MapSovereigntyQuery, MapSovereigntyQueryVariables>(MapSovereigntyDocument, options);
        }
// @ts-ignore
export function useMapSovereigntySuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<MapSovereigntyQuery, MapSovereigntyQueryVariables>): Apollo.UseSuspenseQueryResult<MapSovereigntyQuery, MapSovereigntyQueryVariables>;
export function useMapSovereigntySuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MapSovereigntyQuery, MapSovereigntyQueryVariables>): Apollo.UseSuspenseQueryResult<MapSovereigntyQuery | undefined, MapSovereigntyQueryVariables>;
export function useMapSovereigntySuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MapSovereigntyQuery, MapSovereigntyQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<MapSovereigntyQuery, MapSovereigntyQueryVariables>(MapSovereigntyDocument, options);
        }
export type MapSovereigntyQueryHookResult = ReturnType<typeof useMapSovereigntyQuery>;
export type MapSovereigntyLazyQueryHookResult = ReturnType<typeof useMapSovereigntyLazyQuery>;
export type MapSovereigntySuspenseQueryHookResult = ReturnType<typeof useMapSovereigntySuspenseQuery>;
export type MapSovereigntyQueryResult = Apollo.QueryResult<MapSovereigntyQuery, MapSovereigntyQueryVariables>;
export const MapSystemDetailsDocument = gql`
    query MapSystemDetails($systemId: Int!) {
  mapSystemDetails(systemId: $systemId) {
    systemId
    name
    securityStatus
    constellationName
    regionName
    owner {
      ownerId
      kind
      name
      ticker
    }
    stargates {
      stargateId
      destinationSystemId
      destinationName
      destinationSecurityStatus
    }
    shipKills
    podKills
    npcKills
    shipJumps
    snapshotAt
  }
}
    `;

/**
 * __useMapSystemDetailsQuery__
 *
 * To run a query within a React component, call `useMapSystemDetailsQuery` and pass it any options that fit your needs.
 * When your component renders, `useMapSystemDetailsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useMapSystemDetailsQuery({
 *   variables: {
 *      systemId: // value for 'systemId'
 *   },
 * });
 */
export function useMapSystemDetailsQuery(baseOptions: Apollo.QueryHookOptions<MapSystemDetailsQuery, MapSystemDetailsQueryVariables> & ({ variables: MapSystemDetailsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<MapSystemDetailsQuery, MapSystemDetailsQueryVariables>(MapSystemDetailsDocument, options);
      }
export function useMapSystemDetailsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<MapSystemDetailsQuery, MapSystemDetailsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<MapSystemDetailsQuery, MapSystemDetailsQueryVariables>(MapSystemDetailsDocument, options);
        }
// @ts-ignore
export function useMapSystemDetailsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<MapSystemDetailsQuery, MapSystemDetailsQueryVariables>): Apollo.UseSuspenseQueryResult<MapSystemDetailsQuery, MapSystemDetailsQueryVariables>;
export function useMapSystemDetailsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MapSystemDetailsQuery, MapSystemDetailsQueryVariables>): Apollo.UseSuspenseQueryResult<MapSystemDetailsQuery | undefined, MapSystemDetailsQueryVariables>;
export function useMapSystemDetailsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MapSystemDetailsQuery, MapSystemDetailsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<MapSystemDetailsQuery, MapSystemDetailsQueryVariables>(MapSystemDetailsDocument, options);
        }
export type MapSystemDetailsQueryHookResult = ReturnType<typeof useMapSystemDetailsQuery>;
export type MapSystemDetailsLazyQueryHookResult = ReturnType<typeof useMapSystemDetailsLazyQuery>;
export type MapSystemDetailsSuspenseQueryHookResult = ReturnType<typeof useMapSystemDetailsSuspenseQuery>;
export type MapSystemDetailsQueryResult = Apollo.QueryResult<MapSystemDetailsQuery, MapSystemDetailsQueryVariables>;
export const MostValuableKillmailsDocument = gql`
    query MostValuableKillmails($scope: MostValuableScope!, $days: Int, $limit: Int, $regionId: Int) {
  mostValuableKillmails(
    scope: $scope
    days: $days
    limit: $limit
    regionId: $regionId
  ) {
    id
    killmailTime
    totalValue
    victim {
      character {
        id
        name
      }
      corporation {
        id
        name
      }
      alliance {
        id
        name
      }
      shipType {
        id
        name
        metaGroupId
        dogmaAttributes(ids: [422, 1692]) {
          attribute_id
          value
        }
      }
    }
    solarSystem {
      id
      name
      securityStatus
      constellation {
        id
        region {
          id
          name
        }
      }
    }
    finalBlow {
      character {
        id
        name
      }
      corporation {
        id
        name
      }
      alliance {
        id
        name
      }
    }
  }
}
    `;

/**
 * __useMostValuableKillmailsQuery__
 *
 * To run a query within a React component, call `useMostValuableKillmailsQuery` and pass it any options that fit your needs.
 * When your component renders, `useMostValuableKillmailsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useMostValuableKillmailsQuery({
 *   variables: {
 *      scope: // value for 'scope'
 *      days: // value for 'days'
 *      limit: // value for 'limit'
 *      regionId: // value for 'regionId'
 *   },
 * });
 */
export function useMostValuableKillmailsQuery(baseOptions: Apollo.QueryHookOptions<MostValuableKillmailsQuery, MostValuableKillmailsQueryVariables> & ({ variables: MostValuableKillmailsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<MostValuableKillmailsQuery, MostValuableKillmailsQueryVariables>(MostValuableKillmailsDocument, options);
      }
export function useMostValuableKillmailsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<MostValuableKillmailsQuery, MostValuableKillmailsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<MostValuableKillmailsQuery, MostValuableKillmailsQueryVariables>(MostValuableKillmailsDocument, options);
        }
// @ts-ignore
export function useMostValuableKillmailsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<MostValuableKillmailsQuery, MostValuableKillmailsQueryVariables>): Apollo.UseSuspenseQueryResult<MostValuableKillmailsQuery, MostValuableKillmailsQueryVariables>;
export function useMostValuableKillmailsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MostValuableKillmailsQuery, MostValuableKillmailsQueryVariables>): Apollo.UseSuspenseQueryResult<MostValuableKillmailsQuery | undefined, MostValuableKillmailsQueryVariables>;
export function useMostValuableKillmailsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MostValuableKillmailsQuery, MostValuableKillmailsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<MostValuableKillmailsQuery, MostValuableKillmailsQueryVariables>(MostValuableKillmailsDocument, options);
        }
export type MostValuableKillmailsQueryHookResult = ReturnType<typeof useMostValuableKillmailsQuery>;
export type MostValuableKillmailsLazyQueryHookResult = ReturnType<typeof useMostValuableKillmailsLazyQuery>;
export type MostValuableKillmailsSuspenseQueryHookResult = ReturnType<typeof useMostValuableKillmailsSuspenseQuery>;
export type MostValuableKillmailsQueryResult = Apollo.QueryResult<MostValuableKillmailsQuery, MostValuableKillmailsQueryVariables>;
export const NewKillmailDocument = gql`
    subscription NewKillmail {
  newKillmail {
    id
    killmailTime
    totalValue
    attackerCount
    solo
    npc
    isWarRelated
    solarSystem {
      id
      name
      securityStatus
      constellation {
        id
        name
        region {
          id
          name
        }
      }
    }
    victim {
      character {
        id
        name
      }
      corporation {
        id
        name
      }
      alliance {
        id
        name
      }
      shipType {
        id
        name
        group {
          name
        }
        metaGroupId
        dogmaAttributes(ids: [422, 1692]) {
          attribute_id
          value
        }
      }
      damageTaken
    }
    finalBlow {
      character {
        id
        name
      }
      corporation {
        id
        name
      }
      alliance {
        id
        name
      }
    }
  }
}
    `;

/**
 * __useNewKillmailSubscription__
 *
 * To run a query within a React component, call `useNewKillmailSubscription` and pass it any options that fit your needs.
 * When your component renders, `useNewKillmailSubscription` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the subscription, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useNewKillmailSubscription({
 *   variables: {
 *   },
 * });
 */
export function useNewKillmailSubscription(baseOptions?: Apollo.SubscriptionHookOptions<NewKillmailSubscription, NewKillmailSubscriptionVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useSubscription<NewKillmailSubscription, NewKillmailSubscriptionVariables>(NewKillmailDocument, options);
      }
export type NewKillmailSubscriptionHookResult = ReturnType<typeof useNewKillmailSubscription>;
export type NewKillmailSubscriptionResult = Apollo.SubscriptionResult<NewKillmailSubscription>;
export const RegionsDocument = gql`
    query Regions($filter: RegionFilter) {
  regions(filter: $filter) {
    items {
      id
      name
      description
      constellationCount
      solarSystemCount
    }
    pageInfo {
      currentPage
      totalPages
      totalCount
      hasNextPage
      hasPreviousPage
    }
  }
}
    `;

/**
 * __useRegionsQuery__
 *
 * To run a query within a React component, call `useRegionsQuery` and pass it any options that fit your needs.
 * When your component renders, `useRegionsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useRegionsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useRegionsQuery(baseOptions?: Apollo.QueryHookOptions<RegionsQuery, RegionsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<RegionsQuery, RegionsQueryVariables>(RegionsDocument, options);
      }
export function useRegionsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<RegionsQuery, RegionsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<RegionsQuery, RegionsQueryVariables>(RegionsDocument, options);
        }
// @ts-ignore
export function useRegionsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<RegionsQuery, RegionsQueryVariables>): Apollo.UseSuspenseQueryResult<RegionsQuery, RegionsQueryVariables>;
export function useRegionsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<RegionsQuery, RegionsQueryVariables>): Apollo.UseSuspenseQueryResult<RegionsQuery | undefined, RegionsQueryVariables>;
export function useRegionsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<RegionsQuery, RegionsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<RegionsQuery, RegionsQueryVariables>(RegionsDocument, options);
        }
export type RegionsQueryHookResult = ReturnType<typeof useRegionsQuery>;
export type RegionsLazyQueryHookResult = ReturnType<typeof useRegionsLazyQuery>;
export type RegionsSuspenseQueryHookResult = ReturnType<typeof useRegionsSuspenseQuery>;
export type RegionsQueryResult = Apollo.QueryResult<RegionsQuery, RegionsQueryVariables>;
export const RegionDocument = gql`
    query Region($id: Int!) {
  region(id: $id) {
    id
    name
    description
    constellationCount
    sovereignty {
      ownerType
      ownerId
      ownerName
      allianceTicker
      systemCount
    }
    constellations {
      id
      name
      solarSystemCount
      sovereignty {
        ownerType
        ownerId
        ownerName
        allianceTicker
        systemCount
      }
    }
  }
}
    `;

/**
 * __useRegionQuery__
 *
 * To run a query within a React component, call `useRegionQuery` and pass it any options that fit your needs.
 * When your component renders, `useRegionQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useRegionQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useRegionQuery(baseOptions: Apollo.QueryHookOptions<RegionQuery, RegionQueryVariables> & ({ variables: RegionQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<RegionQuery, RegionQueryVariables>(RegionDocument, options);
      }
export function useRegionLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<RegionQuery, RegionQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<RegionQuery, RegionQueryVariables>(RegionDocument, options);
        }
// @ts-ignore
export function useRegionSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<RegionQuery, RegionQueryVariables>): Apollo.UseSuspenseQueryResult<RegionQuery, RegionQueryVariables>;
export function useRegionSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<RegionQuery, RegionQueryVariables>): Apollo.UseSuspenseQueryResult<RegionQuery | undefined, RegionQueryVariables>;
export function useRegionSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<RegionQuery, RegionQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<RegionQuery, RegionQueryVariables>(RegionDocument, options);
        }
export type RegionQueryHookResult = ReturnType<typeof useRegionQuery>;
export type RegionLazyQueryHookResult = ReturnType<typeof useRegionLazyQuery>;
export type RegionSuspenseQueryHookResult = ReturnType<typeof useRegionSuspenseQuery>;
export type RegionQueryResult = Apollo.QueryResult<RegionQuery, RegionQueryVariables>;
export const SearchAlliancesDocument = gql`
    query SearchAlliances($search: String!, $limit: Int = 40) {
  alliances(filter: {search: $search, limit: $limit}) {
    items {
      id
      name
      ticker
      memberCount
      corporationCount
    }
  }
}
    `;

/**
 * __useSearchAlliancesQuery__
 *
 * To run a query within a React component, call `useSearchAlliancesQuery` and pass it any options that fit your needs.
 * When your component renders, `useSearchAlliancesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSearchAlliancesQuery({
 *   variables: {
 *      search: // value for 'search'
 *      limit: // value for 'limit'
 *   },
 * });
 */
export function useSearchAlliancesQuery(baseOptions: Apollo.QueryHookOptions<SearchAlliancesQuery, SearchAlliancesQueryVariables> & ({ variables: SearchAlliancesQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SearchAlliancesQuery, SearchAlliancesQueryVariables>(SearchAlliancesDocument, options);
      }
export function useSearchAlliancesLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SearchAlliancesQuery, SearchAlliancesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SearchAlliancesQuery, SearchAlliancesQueryVariables>(SearchAlliancesDocument, options);
        }
// @ts-ignore
export function useSearchAlliancesSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SearchAlliancesQuery, SearchAlliancesQueryVariables>): Apollo.UseSuspenseQueryResult<SearchAlliancesQuery, SearchAlliancesQueryVariables>;
export function useSearchAlliancesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchAlliancesQuery, SearchAlliancesQueryVariables>): Apollo.UseSuspenseQueryResult<SearchAlliancesQuery | undefined, SearchAlliancesQueryVariables>;
export function useSearchAlliancesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchAlliancesQuery, SearchAlliancesQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SearchAlliancesQuery, SearchAlliancesQueryVariables>(SearchAlliancesDocument, options);
        }
export type SearchAlliancesQueryHookResult = ReturnType<typeof useSearchAlliancesQuery>;
export type SearchAlliancesLazyQueryHookResult = ReturnType<typeof useSearchAlliancesLazyQuery>;
export type SearchAlliancesSuspenseQueryHookResult = ReturnType<typeof useSearchAlliancesSuspenseQuery>;
export type SearchAlliancesQueryResult = Apollo.QueryResult<SearchAlliancesQuery, SearchAlliancesQueryVariables>;
export const SearchCharacterDocument = gql`
    query SearchCharacter($id: Int!) {
  character(id: $id) {
    id
    name
    corporation {
      id
      name
      ticker
    }
    alliance {
      id
      name
      ticker
    }
  }
}
    `;

/**
 * __useSearchCharacterQuery__
 *
 * To run a query within a React component, call `useSearchCharacterQuery` and pass it any options that fit your needs.
 * When your component renders, `useSearchCharacterQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSearchCharacterQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useSearchCharacterQuery(baseOptions: Apollo.QueryHookOptions<SearchCharacterQuery, SearchCharacterQueryVariables> & ({ variables: SearchCharacterQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SearchCharacterQuery, SearchCharacterQueryVariables>(SearchCharacterDocument, options);
      }
export function useSearchCharacterLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SearchCharacterQuery, SearchCharacterQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SearchCharacterQuery, SearchCharacterQueryVariables>(SearchCharacterDocument, options);
        }
// @ts-ignore
export function useSearchCharacterSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SearchCharacterQuery, SearchCharacterQueryVariables>): Apollo.UseSuspenseQueryResult<SearchCharacterQuery, SearchCharacterQueryVariables>;
export function useSearchCharacterSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchCharacterQuery, SearchCharacterQueryVariables>): Apollo.UseSuspenseQueryResult<SearchCharacterQuery | undefined, SearchCharacterQueryVariables>;
export function useSearchCharacterSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchCharacterQuery, SearchCharacterQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SearchCharacterQuery, SearchCharacterQueryVariables>(SearchCharacterDocument, options);
        }
export type SearchCharacterQueryHookResult = ReturnType<typeof useSearchCharacterQuery>;
export type SearchCharacterLazyQueryHookResult = ReturnType<typeof useSearchCharacterLazyQuery>;
export type SearchCharacterSuspenseQueryHookResult = ReturnType<typeof useSearchCharacterSuspenseQuery>;
export type SearchCharacterQueryResult = Apollo.QueryResult<SearchCharacterQuery, SearchCharacterQueryVariables>;
export const SearchCharactersDocument = gql`
    query SearchCharacters($search: String!, $limit: Int = 40) {
  characters(filter: {search: $search, limit: $limit}) {
    items {
      id
      name
      corporation {
        id
        name
        ticker
      }
      alliance {
        id
        name
        ticker
      }
    }
  }
}
    `;

/**
 * __useSearchCharactersQuery__
 *
 * To run a query within a React component, call `useSearchCharactersQuery` and pass it any options that fit your needs.
 * When your component renders, `useSearchCharactersQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSearchCharactersQuery({
 *   variables: {
 *      search: // value for 'search'
 *      limit: // value for 'limit'
 *   },
 * });
 */
export function useSearchCharactersQuery(baseOptions: Apollo.QueryHookOptions<SearchCharactersQuery, SearchCharactersQueryVariables> & ({ variables: SearchCharactersQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SearchCharactersQuery, SearchCharactersQueryVariables>(SearchCharactersDocument, options);
      }
export function useSearchCharactersLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SearchCharactersQuery, SearchCharactersQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SearchCharactersQuery, SearchCharactersQueryVariables>(SearchCharactersDocument, options);
        }
// @ts-ignore
export function useSearchCharactersSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SearchCharactersQuery, SearchCharactersQueryVariables>): Apollo.UseSuspenseQueryResult<SearchCharactersQuery, SearchCharactersQueryVariables>;
export function useSearchCharactersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchCharactersQuery, SearchCharactersQueryVariables>): Apollo.UseSuspenseQueryResult<SearchCharactersQuery | undefined, SearchCharactersQueryVariables>;
export function useSearchCharactersSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchCharactersQuery, SearchCharactersQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SearchCharactersQuery, SearchCharactersQueryVariables>(SearchCharactersDocument, options);
        }
export type SearchCharactersQueryHookResult = ReturnType<typeof useSearchCharactersQuery>;
export type SearchCharactersLazyQueryHookResult = ReturnType<typeof useSearchCharactersLazyQuery>;
export type SearchCharactersSuspenseQueryHookResult = ReturnType<typeof useSearchCharactersSuspenseQuery>;
export type SearchCharactersQueryResult = Apollo.QueryResult<SearchCharactersQuery, SearchCharactersQueryVariables>;
export const SearchConstellationDocument = gql`
    query SearchConstellation($id: Int!) {
  constellation(id: $id) {
    id
    name
    region {
      id
      name
    }
  }
}
    `;

/**
 * __useSearchConstellationQuery__
 *
 * To run a query within a React component, call `useSearchConstellationQuery` and pass it any options that fit your needs.
 * When your component renders, `useSearchConstellationQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSearchConstellationQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useSearchConstellationQuery(baseOptions: Apollo.QueryHookOptions<SearchConstellationQuery, SearchConstellationQueryVariables> & ({ variables: SearchConstellationQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SearchConstellationQuery, SearchConstellationQueryVariables>(SearchConstellationDocument, options);
      }
export function useSearchConstellationLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SearchConstellationQuery, SearchConstellationQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SearchConstellationQuery, SearchConstellationQueryVariables>(SearchConstellationDocument, options);
        }
// @ts-ignore
export function useSearchConstellationSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SearchConstellationQuery, SearchConstellationQueryVariables>): Apollo.UseSuspenseQueryResult<SearchConstellationQuery, SearchConstellationQueryVariables>;
export function useSearchConstellationSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchConstellationQuery, SearchConstellationQueryVariables>): Apollo.UseSuspenseQueryResult<SearchConstellationQuery | undefined, SearchConstellationQueryVariables>;
export function useSearchConstellationSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchConstellationQuery, SearchConstellationQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SearchConstellationQuery, SearchConstellationQueryVariables>(SearchConstellationDocument, options);
        }
export type SearchConstellationQueryHookResult = ReturnType<typeof useSearchConstellationQuery>;
export type SearchConstellationLazyQueryHookResult = ReturnType<typeof useSearchConstellationLazyQuery>;
export type SearchConstellationSuspenseQueryHookResult = ReturnType<typeof useSearchConstellationSuspenseQuery>;
export type SearchConstellationQueryResult = Apollo.QueryResult<SearchConstellationQuery, SearchConstellationQueryVariables>;
export const SearchConstellationsDocument = gql`
    query SearchConstellations($search: String!, $limit: Int = 40) {
  constellations(filter: {search: $search, limit: $limit}) {
    items {
      id
      name
      solarSystemCount
      region {
        id
        name
      }
    }
  }
}
    `;

/**
 * __useSearchConstellationsQuery__
 *
 * To run a query within a React component, call `useSearchConstellationsQuery` and pass it any options that fit your needs.
 * When your component renders, `useSearchConstellationsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSearchConstellationsQuery({
 *   variables: {
 *      search: // value for 'search'
 *      limit: // value for 'limit'
 *   },
 * });
 */
export function useSearchConstellationsQuery(baseOptions: Apollo.QueryHookOptions<SearchConstellationsQuery, SearchConstellationsQueryVariables> & ({ variables: SearchConstellationsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SearchConstellationsQuery, SearchConstellationsQueryVariables>(SearchConstellationsDocument, options);
      }
export function useSearchConstellationsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SearchConstellationsQuery, SearchConstellationsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SearchConstellationsQuery, SearchConstellationsQueryVariables>(SearchConstellationsDocument, options);
        }
// @ts-ignore
export function useSearchConstellationsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SearchConstellationsQuery, SearchConstellationsQueryVariables>): Apollo.UseSuspenseQueryResult<SearchConstellationsQuery, SearchConstellationsQueryVariables>;
export function useSearchConstellationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchConstellationsQuery, SearchConstellationsQueryVariables>): Apollo.UseSuspenseQueryResult<SearchConstellationsQuery | undefined, SearchConstellationsQueryVariables>;
export function useSearchConstellationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchConstellationsQuery, SearchConstellationsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SearchConstellationsQuery, SearchConstellationsQueryVariables>(SearchConstellationsDocument, options);
        }
export type SearchConstellationsQueryHookResult = ReturnType<typeof useSearchConstellationsQuery>;
export type SearchConstellationsLazyQueryHookResult = ReturnType<typeof useSearchConstellationsLazyQuery>;
export type SearchConstellationsSuspenseQueryHookResult = ReturnType<typeof useSearchConstellationsSuspenseQuery>;
export type SearchConstellationsQueryResult = Apollo.QueryResult<SearchConstellationsQuery, SearchConstellationsQueryVariables>;
export const SearchCorporationsDocument = gql`
    query SearchCorporations($search: String!, $limit: Int = 40) {
  corporations(filter: {search: $search, limit: $limit}) {
    items {
      id
      name
      ticker
      member_count
      alliance {
        id
        name
        ticker
      }
    }
  }
}
    `;

/**
 * __useSearchCorporationsQuery__
 *
 * To run a query within a React component, call `useSearchCorporationsQuery` and pass it any options that fit your needs.
 * When your component renders, `useSearchCorporationsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSearchCorporationsQuery({
 *   variables: {
 *      search: // value for 'search'
 *      limit: // value for 'limit'
 *   },
 * });
 */
export function useSearchCorporationsQuery(baseOptions: Apollo.QueryHookOptions<SearchCorporationsQuery, SearchCorporationsQueryVariables> & ({ variables: SearchCorporationsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SearchCorporationsQuery, SearchCorporationsQueryVariables>(SearchCorporationsDocument, options);
      }
export function useSearchCorporationsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SearchCorporationsQuery, SearchCorporationsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SearchCorporationsQuery, SearchCorporationsQueryVariables>(SearchCorporationsDocument, options);
        }
// @ts-ignore
export function useSearchCorporationsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SearchCorporationsQuery, SearchCorporationsQueryVariables>): Apollo.UseSuspenseQueryResult<SearchCorporationsQuery, SearchCorporationsQueryVariables>;
export function useSearchCorporationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchCorporationsQuery, SearchCorporationsQueryVariables>): Apollo.UseSuspenseQueryResult<SearchCorporationsQuery | undefined, SearchCorporationsQueryVariables>;
export function useSearchCorporationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchCorporationsQuery, SearchCorporationsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SearchCorporationsQuery, SearchCorporationsQueryVariables>(SearchCorporationsDocument, options);
        }
export type SearchCorporationsQueryHookResult = ReturnType<typeof useSearchCorporationsQuery>;
export type SearchCorporationsLazyQueryHookResult = ReturnType<typeof useSearchCorporationsLazyQuery>;
export type SearchCorporationsSuspenseQueryHookResult = ReturnType<typeof useSearchCorporationsSuspenseQuery>;
export type SearchCorporationsQueryResult = Apollo.QueryResult<SearchCorporationsQuery, SearchCorporationsQueryVariables>;
export const SearchItemGroupsDocument = gql`
    query SearchItemGroups($search: String!, $limit: Int = 20) {
  itemGroups(filter: {search: $search, limit: $limit, category_id: 6}) {
    items {
      id
      name
      category {
        id
        name
      }
    }
  }
}
    `;

/**
 * __useSearchItemGroupsQuery__
 *
 * To run a query within a React component, call `useSearchItemGroupsQuery` and pass it any options that fit your needs.
 * When your component renders, `useSearchItemGroupsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSearchItemGroupsQuery({
 *   variables: {
 *      search: // value for 'search'
 *      limit: // value for 'limit'
 *   },
 * });
 */
export function useSearchItemGroupsQuery(baseOptions: Apollo.QueryHookOptions<SearchItemGroupsQuery, SearchItemGroupsQueryVariables> & ({ variables: SearchItemGroupsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SearchItemGroupsQuery, SearchItemGroupsQueryVariables>(SearchItemGroupsDocument, options);
      }
export function useSearchItemGroupsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SearchItemGroupsQuery, SearchItemGroupsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SearchItemGroupsQuery, SearchItemGroupsQueryVariables>(SearchItemGroupsDocument, options);
        }
// @ts-ignore
export function useSearchItemGroupsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SearchItemGroupsQuery, SearchItemGroupsQueryVariables>): Apollo.UseSuspenseQueryResult<SearchItemGroupsQuery, SearchItemGroupsQueryVariables>;
export function useSearchItemGroupsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchItemGroupsQuery, SearchItemGroupsQueryVariables>): Apollo.UseSuspenseQueryResult<SearchItemGroupsQuery | undefined, SearchItemGroupsQueryVariables>;
export function useSearchItemGroupsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchItemGroupsQuery, SearchItemGroupsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SearchItemGroupsQuery, SearchItemGroupsQueryVariables>(SearchItemGroupsDocument, options);
        }
export type SearchItemGroupsQueryHookResult = ReturnType<typeof useSearchItemGroupsQuery>;
export type SearchItemGroupsLazyQueryHookResult = ReturnType<typeof useSearchItemGroupsLazyQuery>;
export type SearchItemGroupsSuspenseQueryHookResult = ReturnType<typeof useSearchItemGroupsSuspenseQuery>;
export type SearchItemGroupsQueryResult = Apollo.QueryResult<SearchItemGroupsQuery, SearchItemGroupsQueryVariables>;
export const SearchItemGroupDocument = gql`
    query SearchItemGroup($id: Int!) {
  itemGroup(id: $id) {
    id
    name
    category {
      id
      name
    }
  }
}
    `;

/**
 * __useSearchItemGroupQuery__
 *
 * To run a query within a React component, call `useSearchItemGroupQuery` and pass it any options that fit your needs.
 * When your component renders, `useSearchItemGroupQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSearchItemGroupQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useSearchItemGroupQuery(baseOptions: Apollo.QueryHookOptions<SearchItemGroupQuery, SearchItemGroupQueryVariables> & ({ variables: SearchItemGroupQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SearchItemGroupQuery, SearchItemGroupQueryVariables>(SearchItemGroupDocument, options);
      }
export function useSearchItemGroupLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SearchItemGroupQuery, SearchItemGroupQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SearchItemGroupQuery, SearchItemGroupQueryVariables>(SearchItemGroupDocument, options);
        }
// @ts-ignore
export function useSearchItemGroupSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SearchItemGroupQuery, SearchItemGroupQueryVariables>): Apollo.UseSuspenseQueryResult<SearchItemGroupQuery, SearchItemGroupQueryVariables>;
export function useSearchItemGroupSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchItemGroupQuery, SearchItemGroupQueryVariables>): Apollo.UseSuspenseQueryResult<SearchItemGroupQuery | undefined, SearchItemGroupQueryVariables>;
export function useSearchItemGroupSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchItemGroupQuery, SearchItemGroupQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SearchItemGroupQuery, SearchItemGroupQueryVariables>(SearchItemGroupDocument, options);
        }
export type SearchItemGroupQueryHookResult = ReturnType<typeof useSearchItemGroupQuery>;
export type SearchItemGroupLazyQueryHookResult = ReturnType<typeof useSearchItemGroupLazyQuery>;
export type SearchItemGroupSuspenseQueryHookResult = ReturnType<typeof useSearchItemGroupSuspenseQuery>;
export type SearchItemGroupQueryResult = Apollo.QueryResult<SearchItemGroupQuery, SearchItemGroupQueryVariables>;
export const SearchRegionDocument = gql`
    query SearchRegion($id: Int!) {
  region(id: $id) {
    id
    name
  }
}
    `;

/**
 * __useSearchRegionQuery__
 *
 * To run a query within a React component, call `useSearchRegionQuery` and pass it any options that fit your needs.
 * When your component renders, `useSearchRegionQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSearchRegionQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useSearchRegionQuery(baseOptions: Apollo.QueryHookOptions<SearchRegionQuery, SearchRegionQueryVariables> & ({ variables: SearchRegionQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SearchRegionQuery, SearchRegionQueryVariables>(SearchRegionDocument, options);
      }
export function useSearchRegionLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SearchRegionQuery, SearchRegionQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SearchRegionQuery, SearchRegionQueryVariables>(SearchRegionDocument, options);
        }
// @ts-ignore
export function useSearchRegionSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SearchRegionQuery, SearchRegionQueryVariables>): Apollo.UseSuspenseQueryResult<SearchRegionQuery, SearchRegionQueryVariables>;
export function useSearchRegionSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchRegionQuery, SearchRegionQueryVariables>): Apollo.UseSuspenseQueryResult<SearchRegionQuery | undefined, SearchRegionQueryVariables>;
export function useSearchRegionSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchRegionQuery, SearchRegionQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SearchRegionQuery, SearchRegionQueryVariables>(SearchRegionDocument, options);
        }
export type SearchRegionQueryHookResult = ReturnType<typeof useSearchRegionQuery>;
export type SearchRegionLazyQueryHookResult = ReturnType<typeof useSearchRegionLazyQuery>;
export type SearchRegionSuspenseQueryHookResult = ReturnType<typeof useSearchRegionSuspenseQuery>;
export type SearchRegionQueryResult = Apollo.QueryResult<SearchRegionQuery, SearchRegionQueryVariables>;
export const SearchRegionsDocument = gql`
    query SearchRegions($search: String!, $limit: Int = 40) {
  regions(filter: {search: $search, limit: $limit}) {
    items {
      id
      name
      solarSystemCount
      constellationCount
    }
  }
}
    `;

/**
 * __useSearchRegionsQuery__
 *
 * To run a query within a React component, call `useSearchRegionsQuery` and pass it any options that fit your needs.
 * When your component renders, `useSearchRegionsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSearchRegionsQuery({
 *   variables: {
 *      search: // value for 'search'
 *      limit: // value for 'limit'
 *   },
 * });
 */
export function useSearchRegionsQuery(baseOptions: Apollo.QueryHookOptions<SearchRegionsQuery, SearchRegionsQueryVariables> & ({ variables: SearchRegionsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SearchRegionsQuery, SearchRegionsQueryVariables>(SearchRegionsDocument, options);
      }
export function useSearchRegionsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SearchRegionsQuery, SearchRegionsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SearchRegionsQuery, SearchRegionsQueryVariables>(SearchRegionsDocument, options);
        }
// @ts-ignore
export function useSearchRegionsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SearchRegionsQuery, SearchRegionsQueryVariables>): Apollo.UseSuspenseQueryResult<SearchRegionsQuery, SearchRegionsQueryVariables>;
export function useSearchRegionsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchRegionsQuery, SearchRegionsQueryVariables>): Apollo.UseSuspenseQueryResult<SearchRegionsQuery | undefined, SearchRegionsQueryVariables>;
export function useSearchRegionsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchRegionsQuery, SearchRegionsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SearchRegionsQuery, SearchRegionsQueryVariables>(SearchRegionsDocument, options);
        }
export type SearchRegionsQueryHookResult = ReturnType<typeof useSearchRegionsQuery>;
export type SearchRegionsLazyQueryHookResult = ReturnType<typeof useSearchRegionsLazyQuery>;
export type SearchRegionsSuspenseQueryHookResult = ReturnType<typeof useSearchRegionsSuspenseQuery>;
export type SearchRegionsQueryResult = Apollo.QueryResult<SearchRegionsQuery, SearchRegionsQueryVariables>;
export const SearchSolarSystemDocument = gql`
    query SearchSolarSystem($id: Int!) {
  solarSystem(id: $id) {
    id
    name
    securityStatus
    constellation {
      id
      name
      region {
        id
        name
      }
    }
  }
}
    `;

/**
 * __useSearchSolarSystemQuery__
 *
 * To run a query within a React component, call `useSearchSolarSystemQuery` and pass it any options that fit your needs.
 * When your component renders, `useSearchSolarSystemQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSearchSolarSystemQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useSearchSolarSystemQuery(baseOptions: Apollo.QueryHookOptions<SearchSolarSystemQuery, SearchSolarSystemQueryVariables> & ({ variables: SearchSolarSystemQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SearchSolarSystemQuery, SearchSolarSystemQueryVariables>(SearchSolarSystemDocument, options);
      }
export function useSearchSolarSystemLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SearchSolarSystemQuery, SearchSolarSystemQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SearchSolarSystemQuery, SearchSolarSystemQueryVariables>(SearchSolarSystemDocument, options);
        }
// @ts-ignore
export function useSearchSolarSystemSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SearchSolarSystemQuery, SearchSolarSystemQueryVariables>): Apollo.UseSuspenseQueryResult<SearchSolarSystemQuery, SearchSolarSystemQueryVariables>;
export function useSearchSolarSystemSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchSolarSystemQuery, SearchSolarSystemQueryVariables>): Apollo.UseSuspenseQueryResult<SearchSolarSystemQuery | undefined, SearchSolarSystemQueryVariables>;
export function useSearchSolarSystemSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchSolarSystemQuery, SearchSolarSystemQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SearchSolarSystemQuery, SearchSolarSystemQueryVariables>(SearchSolarSystemDocument, options);
        }
export type SearchSolarSystemQueryHookResult = ReturnType<typeof useSearchSolarSystemQuery>;
export type SearchSolarSystemLazyQueryHookResult = ReturnType<typeof useSearchSolarSystemLazyQuery>;
export type SearchSolarSystemSuspenseQueryHookResult = ReturnType<typeof useSearchSolarSystemSuspenseQuery>;
export type SearchSolarSystemQueryResult = Apollo.QueryResult<SearchSolarSystemQuery, SearchSolarSystemQueryVariables>;
export const SearchSolarSystemsDocument = gql`
    query SearchSolarSystems($search: String!, $limit: Int = 40) {
  solarSystems(filter: {search: $search, limit: $limit}) {
    items {
      id
      name
      securityStatus
      security_class
      constellation {
        id
        name
        region {
          id
          name
        }
      }
    }
  }
}
    `;

/**
 * __useSearchSolarSystemsQuery__
 *
 * To run a query within a React component, call `useSearchSolarSystemsQuery` and pass it any options that fit your needs.
 * When your component renders, `useSearchSolarSystemsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSearchSolarSystemsQuery({
 *   variables: {
 *      search: // value for 'search'
 *      limit: // value for 'limit'
 *   },
 * });
 */
export function useSearchSolarSystemsQuery(baseOptions: Apollo.QueryHookOptions<SearchSolarSystemsQuery, SearchSolarSystemsQueryVariables> & ({ variables: SearchSolarSystemsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SearchSolarSystemsQuery, SearchSolarSystemsQueryVariables>(SearchSolarSystemsDocument, options);
      }
export function useSearchSolarSystemsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SearchSolarSystemsQuery, SearchSolarSystemsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SearchSolarSystemsQuery, SearchSolarSystemsQueryVariables>(SearchSolarSystemsDocument, options);
        }
// @ts-ignore
export function useSearchSolarSystemsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SearchSolarSystemsQuery, SearchSolarSystemsQueryVariables>): Apollo.UseSuspenseQueryResult<SearchSolarSystemsQuery, SearchSolarSystemsQueryVariables>;
export function useSearchSolarSystemsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchSolarSystemsQuery, SearchSolarSystemsQueryVariables>): Apollo.UseSuspenseQueryResult<SearchSolarSystemsQuery | undefined, SearchSolarSystemsQueryVariables>;
export function useSearchSolarSystemsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchSolarSystemsQuery, SearchSolarSystemsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SearchSolarSystemsQuery, SearchSolarSystemsQueryVariables>(SearchSolarSystemsDocument, options);
        }
export type SearchSolarSystemsQueryHookResult = ReturnType<typeof useSearchSolarSystemsQuery>;
export type SearchSolarSystemsLazyQueryHookResult = ReturnType<typeof useSearchSolarSystemsLazyQuery>;
export type SearchSolarSystemsSuspenseQueryHookResult = ReturnType<typeof useSearchSolarSystemsSuspenseQuery>;
export type SearchSolarSystemsQueryResult = Apollo.QueryResult<SearchSolarSystemsQuery, SearchSolarSystemsQueryVariables>;
export const SearchTypeDocument = gql`
    query SearchType($id: Int!) {
  type(id: $id) {
    id
    name
    group {
      id
      name
    }
  }
}
    `;

/**
 * __useSearchTypeQuery__
 *
 * To run a query within a React component, call `useSearchTypeQuery` and pass it any options that fit your needs.
 * When your component renders, `useSearchTypeQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSearchTypeQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useSearchTypeQuery(baseOptions: Apollo.QueryHookOptions<SearchTypeQuery, SearchTypeQueryVariables> & ({ variables: SearchTypeQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SearchTypeQuery, SearchTypeQueryVariables>(SearchTypeDocument, options);
      }
export function useSearchTypeLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SearchTypeQuery, SearchTypeQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SearchTypeQuery, SearchTypeQueryVariables>(SearchTypeDocument, options);
        }
// @ts-ignore
export function useSearchTypeSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SearchTypeQuery, SearchTypeQueryVariables>): Apollo.UseSuspenseQueryResult<SearchTypeQuery, SearchTypeQueryVariables>;
export function useSearchTypeSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchTypeQuery, SearchTypeQueryVariables>): Apollo.UseSuspenseQueryResult<SearchTypeQuery | undefined, SearchTypeQueryVariables>;
export function useSearchTypeSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchTypeQuery, SearchTypeQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SearchTypeQuery, SearchTypeQueryVariables>(SearchTypeDocument, options);
        }
export type SearchTypeQueryHookResult = ReturnType<typeof useSearchTypeQuery>;
export type SearchTypeLazyQueryHookResult = ReturnType<typeof useSearchTypeLazyQuery>;
export type SearchTypeSuspenseQueryHookResult = ReturnType<typeof useSearchTypeSuspenseQuery>;
export type SearchTypeQueryResult = Apollo.QueryResult<SearchTypeQuery, SearchTypeQueryVariables>;
export const SearchTypesDocument = gql`
    query SearchTypes($name: String!, $limit: Int = 40) {
  types(
    filter: {name: $name, limit: $limit, categoryList: [6, 22, 23, 40, 65], groupList: [1025]}
  ) {
    items {
      id
      name
      group {
        id
        name
      }
    }
  }
}
    `;

/**
 * __useSearchTypesQuery__
 *
 * To run a query within a React component, call `useSearchTypesQuery` and pass it any options that fit your needs.
 * When your component renders, `useSearchTypesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSearchTypesQuery({
 *   variables: {
 *      name: // value for 'name'
 *      limit: // value for 'limit'
 *   },
 * });
 */
export function useSearchTypesQuery(baseOptions: Apollo.QueryHookOptions<SearchTypesQuery, SearchTypesQueryVariables> & ({ variables: SearchTypesQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SearchTypesQuery, SearchTypesQueryVariables>(SearchTypesDocument, options);
      }
export function useSearchTypesLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SearchTypesQuery, SearchTypesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SearchTypesQuery, SearchTypesQueryVariables>(SearchTypesDocument, options);
        }
// @ts-ignore
export function useSearchTypesSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SearchTypesQuery, SearchTypesQueryVariables>): Apollo.UseSuspenseQueryResult<SearchTypesQuery, SearchTypesQueryVariables>;
export function useSearchTypesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchTypesQuery, SearchTypesQueryVariables>): Apollo.UseSuspenseQueryResult<SearchTypesQuery | undefined, SearchTypesQueryVariables>;
export function useSearchTypesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SearchTypesQuery, SearchTypesQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SearchTypesQuery, SearchTypesQueryVariables>(SearchTypesDocument, options);
        }
export type SearchTypesQueryHookResult = ReturnType<typeof useSearchTypesQuery>;
export type SearchTypesLazyQueryHookResult = ReturnType<typeof useSearchTypesLazyQuery>;
export type SearchTypesSuspenseQueryHookResult = ReturnType<typeof useSearchTypesSuspenseQuery>;
export type SearchTypesQueryResult = Apollo.QueryResult<SearchTypesQuery, SearchTypesQueryVariables>;
export const ShareAllianceDocument = gql`
    query ShareAlliance($id: Int!) {
  alliance(id: $id) {
    name
    memberCount
    corporationCount
    sovereigntySystemCount
  }
  allianceKillLossTotals(allianceId: $id) {
    kills
    losses
  }
}
    `;

/**
 * __useShareAllianceQuery__
 *
 * To run a query within a React component, call `useShareAllianceQuery` and pass it any options that fit your needs.
 * When your component renders, `useShareAllianceQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useShareAllianceQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useShareAllianceQuery(baseOptions: Apollo.QueryHookOptions<ShareAllianceQuery, ShareAllianceQueryVariables> & ({ variables: ShareAllianceQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<ShareAllianceQuery, ShareAllianceQueryVariables>(ShareAllianceDocument, options);
      }
export function useShareAllianceLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<ShareAllianceQuery, ShareAllianceQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<ShareAllianceQuery, ShareAllianceQueryVariables>(ShareAllianceDocument, options);
        }
// @ts-ignore
export function useShareAllianceSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<ShareAllianceQuery, ShareAllianceQueryVariables>): Apollo.UseSuspenseQueryResult<ShareAllianceQuery, ShareAllianceQueryVariables>;
export function useShareAllianceSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ShareAllianceQuery, ShareAllianceQueryVariables>): Apollo.UseSuspenseQueryResult<ShareAllianceQuery | undefined, ShareAllianceQueryVariables>;
export function useShareAllianceSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ShareAllianceQuery, ShareAllianceQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<ShareAllianceQuery, ShareAllianceQueryVariables>(ShareAllianceDocument, options);
        }
export type ShareAllianceQueryHookResult = ReturnType<typeof useShareAllianceQuery>;
export type ShareAllianceLazyQueryHookResult = ReturnType<typeof useShareAllianceLazyQuery>;
export type ShareAllianceSuspenseQueryHookResult = ReturnType<typeof useShareAllianceSuspenseQuery>;
export type ShareAllianceQueryResult = Apollo.QueryResult<ShareAllianceQuery, ShareAllianceQueryVariables>;
export const ShareBattleReportDocument = gql`
    query ShareBattleReport($id: ID!) {
  battleReport(id: $id) {
    id
    ranges {
      start
      end
      solarSystem {
        id
        name
        securityStatus
        constellation {
          region {
            name
          }
        }
      }
    }
    summary {
      killCount
      pilotCount
      iskLost
      firstKillAt
      lastKillAt
    }
    teams
    units {
      key
      pilots
      iskLost
      shipsLost
      damageDealt
      alliance {
        id
        name
        ticker
      }
      corporation {
        id
        name
        ticker
      }
      character {
        id
        name
      }
    }
    losses {
      unitKey
      value
      attackerUnitKeys
    }
  }
}
    `;

/**
 * __useShareBattleReportQuery__
 *
 * To run a query within a React component, call `useShareBattleReportQuery` and pass it any options that fit your needs.
 * When your component renders, `useShareBattleReportQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useShareBattleReportQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useShareBattleReportQuery(baseOptions: Apollo.QueryHookOptions<ShareBattleReportQuery, ShareBattleReportQueryVariables> & ({ variables: ShareBattleReportQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<ShareBattleReportQuery, ShareBattleReportQueryVariables>(ShareBattleReportDocument, options);
      }
export function useShareBattleReportLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<ShareBattleReportQuery, ShareBattleReportQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<ShareBattleReportQuery, ShareBattleReportQueryVariables>(ShareBattleReportDocument, options);
        }
// @ts-ignore
export function useShareBattleReportSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<ShareBattleReportQuery, ShareBattleReportQueryVariables>): Apollo.UseSuspenseQueryResult<ShareBattleReportQuery, ShareBattleReportQueryVariables>;
export function useShareBattleReportSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ShareBattleReportQuery, ShareBattleReportQueryVariables>): Apollo.UseSuspenseQueryResult<ShareBattleReportQuery | undefined, ShareBattleReportQueryVariables>;
export function useShareBattleReportSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ShareBattleReportQuery, ShareBattleReportQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<ShareBattleReportQuery, ShareBattleReportQueryVariables>(ShareBattleReportDocument, options);
        }
export type ShareBattleReportQueryHookResult = ReturnType<typeof useShareBattleReportQuery>;
export type ShareBattleReportLazyQueryHookResult = ReturnType<typeof useShareBattleReportLazyQuery>;
export type ShareBattleReportSuspenseQueryHookResult = ReturnType<typeof useShareBattleReportSuspenseQuery>;
export type ShareBattleReportQueryResult = Apollo.QueryResult<ShareBattleReportQuery, ShareBattleReportQueryVariables>;
export const ShareCharacterDocument = gql`
    query ShareCharacter($id: Int!) {
  character(id: $id) {
    name
    corporation {
      id
      name
    }
    alliance {
      id
      name
    }
  }
  characterKillLossTotals(characterId: $id) {
    kills
    losses
  }
}
    `;

/**
 * __useShareCharacterQuery__
 *
 * To run a query within a React component, call `useShareCharacterQuery` and pass it any options that fit your needs.
 * When your component renders, `useShareCharacterQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useShareCharacterQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useShareCharacterQuery(baseOptions: Apollo.QueryHookOptions<ShareCharacterQuery, ShareCharacterQueryVariables> & ({ variables: ShareCharacterQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<ShareCharacterQuery, ShareCharacterQueryVariables>(ShareCharacterDocument, options);
      }
export function useShareCharacterLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<ShareCharacterQuery, ShareCharacterQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<ShareCharacterQuery, ShareCharacterQueryVariables>(ShareCharacterDocument, options);
        }
// @ts-ignore
export function useShareCharacterSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<ShareCharacterQuery, ShareCharacterQueryVariables>): Apollo.UseSuspenseQueryResult<ShareCharacterQuery, ShareCharacterQueryVariables>;
export function useShareCharacterSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ShareCharacterQuery, ShareCharacterQueryVariables>): Apollo.UseSuspenseQueryResult<ShareCharacterQuery | undefined, ShareCharacterQueryVariables>;
export function useShareCharacterSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ShareCharacterQuery, ShareCharacterQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<ShareCharacterQuery, ShareCharacterQueryVariables>(ShareCharacterDocument, options);
        }
export type ShareCharacterQueryHookResult = ReturnType<typeof useShareCharacterQuery>;
export type ShareCharacterLazyQueryHookResult = ReturnType<typeof useShareCharacterLazyQuery>;
export type ShareCharacterSuspenseQueryHookResult = ReturnType<typeof useShareCharacterSuspenseQuery>;
export type ShareCharacterQueryResult = Apollo.QueryResult<ShareCharacterQuery, ShareCharacterQueryVariables>;
export const ShareCorporationDocument = gql`
    query ShareCorporation($id: Int!) {
  corporation(id: $id) {
    name
    member_count
    alliance {
      id
      name
    }
  }
  corporationKillLossTotals(corporationId: $id) {
    kills
    losses
  }
}
    `;

/**
 * __useShareCorporationQuery__
 *
 * To run a query within a React component, call `useShareCorporationQuery` and pass it any options that fit your needs.
 * When your component renders, `useShareCorporationQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useShareCorporationQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useShareCorporationQuery(baseOptions: Apollo.QueryHookOptions<ShareCorporationQuery, ShareCorporationQueryVariables> & ({ variables: ShareCorporationQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<ShareCorporationQuery, ShareCorporationQueryVariables>(ShareCorporationDocument, options);
      }
export function useShareCorporationLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<ShareCorporationQuery, ShareCorporationQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<ShareCorporationQuery, ShareCorporationQueryVariables>(ShareCorporationDocument, options);
        }
// @ts-ignore
export function useShareCorporationSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<ShareCorporationQuery, ShareCorporationQueryVariables>): Apollo.UseSuspenseQueryResult<ShareCorporationQuery, ShareCorporationQueryVariables>;
export function useShareCorporationSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ShareCorporationQuery, ShareCorporationQueryVariables>): Apollo.UseSuspenseQueryResult<ShareCorporationQuery | undefined, ShareCorporationQueryVariables>;
export function useShareCorporationSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ShareCorporationQuery, ShareCorporationQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<ShareCorporationQuery, ShareCorporationQueryVariables>(ShareCorporationDocument, options);
        }
export type ShareCorporationQueryHookResult = ReturnType<typeof useShareCorporationQuery>;
export type ShareCorporationLazyQueryHookResult = ReturnType<typeof useShareCorporationLazyQuery>;
export type ShareCorporationSuspenseQueryHookResult = ReturnType<typeof useShareCorporationSuspenseQuery>;
export type ShareCorporationQueryResult = Apollo.QueryResult<ShareCorporationQuery, ShareCorporationQueryVariables>;
export const ShareKillmailDocument = gql`
    query ShareKillmail($id: ID!) {
  killmail(id: $id) {
    killmailTime
    totalValue
    destroyedValue
    droppedValue
    attackerCount
    solo
    npc
    victim {
      character {
        id
        name
      }
      corporation {
        id
        name
      }
      alliance {
        id
        name
      }
      shipType {
        id
        name
        metaGroupId
        dogmaAttributes(ids: [422, 1692]) {
          attribute_id
          value
        }
      }
    }
    solarSystem {
      name
      securityStatus
      constellation {
        region {
          name
        }
      }
    }
  }
}
    `;

/**
 * __useShareKillmailQuery__
 *
 * To run a query within a React component, call `useShareKillmailQuery` and pass it any options that fit your needs.
 * When your component renders, `useShareKillmailQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useShareKillmailQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useShareKillmailQuery(baseOptions: Apollo.QueryHookOptions<ShareKillmailQuery, ShareKillmailQueryVariables> & ({ variables: ShareKillmailQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<ShareKillmailQuery, ShareKillmailQueryVariables>(ShareKillmailDocument, options);
      }
export function useShareKillmailLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<ShareKillmailQuery, ShareKillmailQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<ShareKillmailQuery, ShareKillmailQueryVariables>(ShareKillmailDocument, options);
        }
// @ts-ignore
export function useShareKillmailSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<ShareKillmailQuery, ShareKillmailQueryVariables>): Apollo.UseSuspenseQueryResult<ShareKillmailQuery, ShareKillmailQueryVariables>;
export function useShareKillmailSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ShareKillmailQuery, ShareKillmailQueryVariables>): Apollo.UseSuspenseQueryResult<ShareKillmailQuery | undefined, ShareKillmailQueryVariables>;
export function useShareKillmailSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ShareKillmailQuery, ShareKillmailQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<ShareKillmailQuery, ShareKillmailQueryVariables>(ShareKillmailDocument, options);
        }
export type ShareKillmailQueryHookResult = ReturnType<typeof useShareKillmailQuery>;
export type ShareKillmailLazyQueryHookResult = ReturnType<typeof useShareKillmailLazyQuery>;
export type ShareKillmailSuspenseQueryHookResult = ReturnType<typeof useShareKillmailSuspenseQuery>;
export type ShareKillmailQueryResult = Apollo.QueryResult<ShareKillmailQuery, ShareKillmailQueryVariables>;
export const ShareSolarSystemDocument = gql`
    query ShareSolarSystem($id: Int!) {
  solarSystem(id: $id) {
    name
    securityStatus
    star {
      typeId
    }
    constellation {
      name
      region {
        id
        name
      }
    }
  }
  solarSystemStats(systemId: $id) {
    kills24h
  }
  systemActivityHistory(filter: {system_id: $id, hours: 24}) {
    npc_kills
  }
}
    `;

/**
 * __useShareSolarSystemQuery__
 *
 * To run a query within a React component, call `useShareSolarSystemQuery` and pass it any options that fit your needs.
 * When your component renders, `useShareSolarSystemQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useShareSolarSystemQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useShareSolarSystemQuery(baseOptions: Apollo.QueryHookOptions<ShareSolarSystemQuery, ShareSolarSystemQueryVariables> & ({ variables: ShareSolarSystemQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<ShareSolarSystemQuery, ShareSolarSystemQueryVariables>(ShareSolarSystemDocument, options);
      }
export function useShareSolarSystemLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<ShareSolarSystemQuery, ShareSolarSystemQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<ShareSolarSystemQuery, ShareSolarSystemQueryVariables>(ShareSolarSystemDocument, options);
        }
// @ts-ignore
export function useShareSolarSystemSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<ShareSolarSystemQuery, ShareSolarSystemQueryVariables>): Apollo.UseSuspenseQueryResult<ShareSolarSystemQuery, ShareSolarSystemQueryVariables>;
export function useShareSolarSystemSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ShareSolarSystemQuery, ShareSolarSystemQueryVariables>): Apollo.UseSuspenseQueryResult<ShareSolarSystemQuery | undefined, ShareSolarSystemQueryVariables>;
export function useShareSolarSystemSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<ShareSolarSystemQuery, ShareSolarSystemQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<ShareSolarSystemQuery, ShareSolarSystemQueryVariables>(ShareSolarSystemDocument, options);
        }
export type ShareSolarSystemQueryHookResult = ReturnType<typeof useShareSolarSystemQuery>;
export type ShareSolarSystemLazyQueryHookResult = ReturnType<typeof useShareSolarSystemLazyQuery>;
export type ShareSolarSystemSuspenseQueryHookResult = ReturnType<typeof useShareSolarSystemSuspenseQuery>;
export type ShareSolarSystemQueryResult = Apollo.QueryResult<ShareSolarSystemQuery, ShareSolarSystemQueryVariables>;
export const SolarSystemDocument = gql`
    query SolarSystem($id: Int!) {
  solarSystem(id: $id) {
    id
    name
    securityStatus
    security_class
    star_id
    position {
      x
      y
      z
    }
    constellation {
      id
      name
      region {
        id
        name
      }
    }
    latestActivity {
      ship_kills
      pod_kills
      npc_kills
      timestamp
    }
    star {
      id
      name
      spectralClass
      temperature
      radius
      type {
        id
        name
      }
    }
    counts {
      stargates
      planets
      moons
      asteroidBelts
      stations
      sovereigntyStructures
    }
  }
}
    `;

/**
 * __useSolarSystemQuery__
 *
 * To run a query within a React component, call `useSolarSystemQuery` and pass it any options that fit your needs.
 * When your component renders, `useSolarSystemQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSolarSystemQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useSolarSystemQuery(baseOptions: Apollo.QueryHookOptions<SolarSystemQuery, SolarSystemQueryVariables> & ({ variables: SolarSystemQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SolarSystemQuery, SolarSystemQueryVariables>(SolarSystemDocument, options);
      }
export function useSolarSystemLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SolarSystemQuery, SolarSystemQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SolarSystemQuery, SolarSystemQueryVariables>(SolarSystemDocument, options);
        }
// @ts-ignore
export function useSolarSystemSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SolarSystemQuery, SolarSystemQueryVariables>): Apollo.UseSuspenseQueryResult<SolarSystemQuery, SolarSystemQueryVariables>;
export function useSolarSystemSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SolarSystemQuery, SolarSystemQueryVariables>): Apollo.UseSuspenseQueryResult<SolarSystemQuery | undefined, SolarSystemQueryVariables>;
export function useSolarSystemSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SolarSystemQuery, SolarSystemQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SolarSystemQuery, SolarSystemQueryVariables>(SolarSystemDocument, options);
        }
export type SolarSystemQueryHookResult = ReturnType<typeof useSolarSystemQuery>;
export type SolarSystemLazyQueryHookResult = ReturnType<typeof useSolarSystemLazyQuery>;
export type SolarSystemSuspenseQueryHookResult = ReturnType<typeof useSolarSystemSuspenseQuery>;
export type SolarSystemQueryResult = Apollo.QueryResult<SolarSystemQuery, SolarSystemQueryVariables>;
export const SolarSystemAdjacentDocument = gql`
    query SolarSystemAdjacent($id: Int!) {
  solarSystem(id: $id) {
    id
    stargates {
      id
      name
      destination {
        destinationSystemId
        system {
          id
          name
          securityStatus
          constellation {
            id
            name
            region {
              id
              name
            }
          }
          latestActivity {
            ship_kills
            pod_kills
            npc_kills
          }
        }
      }
    }
  }
}
    `;

/**
 * __useSolarSystemAdjacentQuery__
 *
 * To run a query within a React component, call `useSolarSystemAdjacentQuery` and pass it any options that fit your needs.
 * When your component renders, `useSolarSystemAdjacentQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSolarSystemAdjacentQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useSolarSystemAdjacentQuery(baseOptions: Apollo.QueryHookOptions<SolarSystemAdjacentQuery, SolarSystemAdjacentQueryVariables> & ({ variables: SolarSystemAdjacentQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SolarSystemAdjacentQuery, SolarSystemAdjacentQueryVariables>(SolarSystemAdjacentDocument, options);
      }
export function useSolarSystemAdjacentLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SolarSystemAdjacentQuery, SolarSystemAdjacentQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SolarSystemAdjacentQuery, SolarSystemAdjacentQueryVariables>(SolarSystemAdjacentDocument, options);
        }
// @ts-ignore
export function useSolarSystemAdjacentSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SolarSystemAdjacentQuery, SolarSystemAdjacentQueryVariables>): Apollo.UseSuspenseQueryResult<SolarSystemAdjacentQuery, SolarSystemAdjacentQueryVariables>;
export function useSolarSystemAdjacentSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SolarSystemAdjacentQuery, SolarSystemAdjacentQueryVariables>): Apollo.UseSuspenseQueryResult<SolarSystemAdjacentQuery | undefined, SolarSystemAdjacentQueryVariables>;
export function useSolarSystemAdjacentSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SolarSystemAdjacentQuery, SolarSystemAdjacentQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SolarSystemAdjacentQuery, SolarSystemAdjacentQueryVariables>(SolarSystemAdjacentDocument, options);
        }
export type SolarSystemAdjacentQueryHookResult = ReturnType<typeof useSolarSystemAdjacentQuery>;
export type SolarSystemAdjacentLazyQueryHookResult = ReturnType<typeof useSolarSystemAdjacentLazyQuery>;
export type SolarSystemAdjacentSuspenseQueryHookResult = ReturnType<typeof useSolarSystemAdjacentSuspenseQuery>;
export type SolarSystemAdjacentQueryResult = Apollo.QueryResult<SolarSystemAdjacentQuery, SolarSystemAdjacentQueryVariables>;
export const SolarSystemOrbitalBodiesDocument = gql`
    query SolarSystemOrbitalBodies($id: Int!) {
  solarSystem(id: $id) {
    id
    planets {
      id
      name
      orbitIndex
      typeId
      type {
        id
        name
      }
      moons {
        id
        name
        orbitIndex
      }
      asteroidBelts {
        id
        name
        orbitIndex
      }
    }
  }
}
    `;

/**
 * __useSolarSystemOrbitalBodiesQuery__
 *
 * To run a query within a React component, call `useSolarSystemOrbitalBodiesQuery` and pass it any options that fit your needs.
 * When your component renders, `useSolarSystemOrbitalBodiesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSolarSystemOrbitalBodiesQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useSolarSystemOrbitalBodiesQuery(baseOptions: Apollo.QueryHookOptions<SolarSystemOrbitalBodiesQuery, SolarSystemOrbitalBodiesQueryVariables> & ({ variables: SolarSystemOrbitalBodiesQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SolarSystemOrbitalBodiesQuery, SolarSystemOrbitalBodiesQueryVariables>(SolarSystemOrbitalBodiesDocument, options);
      }
export function useSolarSystemOrbitalBodiesLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SolarSystemOrbitalBodiesQuery, SolarSystemOrbitalBodiesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SolarSystemOrbitalBodiesQuery, SolarSystemOrbitalBodiesQueryVariables>(SolarSystemOrbitalBodiesDocument, options);
        }
// @ts-ignore
export function useSolarSystemOrbitalBodiesSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SolarSystemOrbitalBodiesQuery, SolarSystemOrbitalBodiesQueryVariables>): Apollo.UseSuspenseQueryResult<SolarSystemOrbitalBodiesQuery, SolarSystemOrbitalBodiesQueryVariables>;
export function useSolarSystemOrbitalBodiesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SolarSystemOrbitalBodiesQuery, SolarSystemOrbitalBodiesQueryVariables>): Apollo.UseSuspenseQueryResult<SolarSystemOrbitalBodiesQuery | undefined, SolarSystemOrbitalBodiesQueryVariables>;
export function useSolarSystemOrbitalBodiesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SolarSystemOrbitalBodiesQuery, SolarSystemOrbitalBodiesQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SolarSystemOrbitalBodiesQuery, SolarSystemOrbitalBodiesQueryVariables>(SolarSystemOrbitalBodiesDocument, options);
        }
export type SolarSystemOrbitalBodiesQueryHookResult = ReturnType<typeof useSolarSystemOrbitalBodiesQuery>;
export type SolarSystemOrbitalBodiesLazyQueryHookResult = ReturnType<typeof useSolarSystemOrbitalBodiesLazyQuery>;
export type SolarSystemOrbitalBodiesSuspenseQueryHookResult = ReturnType<typeof useSolarSystemOrbitalBodiesSuspenseQuery>;
export type SolarSystemOrbitalBodiesQueryResult = Apollo.QueryResult<SolarSystemOrbitalBodiesQuery, SolarSystemOrbitalBodiesQueryVariables>;
export const SolarSystemSovereigntyDocument = gql`
    query SolarSystemSovereignty($systemId: Int!) {
  sovereigntyStructures(systemId: $systemId, limit: 50) {
    structureId
    solarSystemId
    allianceId
    allianceName
    allianceTicker
    structureTypeId
    structureTypeName
    occupancyLevel
    vulnerableStartTime
    vulnerableEndTime
    lastSeen
  }
  sovereigntyActiveCampaigns(systemId: $systemId, limit: 25) {
    campaignId
    eventType
    solarSystemId
    solarSystemName
    defenderId
    defenderName
    defenderTicker
    defenderScore
    attackersScore
    startTime
  }
}
    `;

/**
 * __useSolarSystemSovereigntyQuery__
 *
 * To run a query within a React component, call `useSolarSystemSovereigntyQuery` and pass it any options that fit your needs.
 * When your component renders, `useSolarSystemSovereigntyQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSolarSystemSovereigntyQuery({
 *   variables: {
 *      systemId: // value for 'systemId'
 *   },
 * });
 */
export function useSolarSystemSovereigntyQuery(baseOptions: Apollo.QueryHookOptions<SolarSystemSovereigntyQuery, SolarSystemSovereigntyQueryVariables> & ({ variables: SolarSystemSovereigntyQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SolarSystemSovereigntyQuery, SolarSystemSovereigntyQueryVariables>(SolarSystemSovereigntyDocument, options);
      }
export function useSolarSystemSovereigntyLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SolarSystemSovereigntyQuery, SolarSystemSovereigntyQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SolarSystemSovereigntyQuery, SolarSystemSovereigntyQueryVariables>(SolarSystemSovereigntyDocument, options);
        }
// @ts-ignore
export function useSolarSystemSovereigntySuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SolarSystemSovereigntyQuery, SolarSystemSovereigntyQueryVariables>): Apollo.UseSuspenseQueryResult<SolarSystemSovereigntyQuery, SolarSystemSovereigntyQueryVariables>;
export function useSolarSystemSovereigntySuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SolarSystemSovereigntyQuery, SolarSystemSovereigntyQueryVariables>): Apollo.UseSuspenseQueryResult<SolarSystemSovereigntyQuery | undefined, SolarSystemSovereigntyQueryVariables>;
export function useSolarSystemSovereigntySuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SolarSystemSovereigntyQuery, SolarSystemSovereigntyQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SolarSystemSovereigntyQuery, SolarSystemSovereigntyQueryVariables>(SolarSystemSovereigntyDocument, options);
        }
export type SolarSystemSovereigntyQueryHookResult = ReturnType<typeof useSolarSystemSovereigntyQuery>;
export type SolarSystemSovereigntyLazyQueryHookResult = ReturnType<typeof useSolarSystemSovereigntyLazyQuery>;
export type SolarSystemSovereigntySuspenseQueryHookResult = ReturnType<typeof useSolarSystemSovereigntySuspenseQuery>;
export type SolarSystemSovereigntyQueryResult = Apollo.QueryResult<SolarSystemSovereigntyQuery, SolarSystemSovereigntyQueryVariables>;
export const SolarSystemStationsDocument = gql`
    query SolarSystemStations($id: Int!) {
  solarSystem(id: $id) {
    id
    stations {
      id
      name
      typeId
      type {
        id
        name
      }
      ownerCorporationId
      ownerCorporation {
        id
        name
        ticker
      }
      services
      reprocessingEfficiency
      reprocessingStationsTake
      officeRentalCost
      maxDockableShipVolume
    }
  }
}
    `;

/**
 * __useSolarSystemStationsQuery__
 *
 * To run a query within a React component, call `useSolarSystemStationsQuery` and pass it any options that fit your needs.
 * When your component renders, `useSolarSystemStationsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSolarSystemStationsQuery({
 *   variables: {
 *      id: // value for 'id'
 *   },
 * });
 */
export function useSolarSystemStationsQuery(baseOptions: Apollo.QueryHookOptions<SolarSystemStationsQuery, SolarSystemStationsQueryVariables> & ({ variables: SolarSystemStationsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SolarSystemStationsQuery, SolarSystemStationsQueryVariables>(SolarSystemStationsDocument, options);
      }
export function useSolarSystemStationsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SolarSystemStationsQuery, SolarSystemStationsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SolarSystemStationsQuery, SolarSystemStationsQueryVariables>(SolarSystemStationsDocument, options);
        }
// @ts-ignore
export function useSolarSystemStationsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SolarSystemStationsQuery, SolarSystemStationsQueryVariables>): Apollo.UseSuspenseQueryResult<SolarSystemStationsQuery, SolarSystemStationsQueryVariables>;
export function useSolarSystemStationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SolarSystemStationsQuery, SolarSystemStationsQueryVariables>): Apollo.UseSuspenseQueryResult<SolarSystemStationsQuery | undefined, SolarSystemStationsQueryVariables>;
export function useSolarSystemStationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SolarSystemStationsQuery, SolarSystemStationsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SolarSystemStationsQuery, SolarSystemStationsQueryVariables>(SolarSystemStationsDocument, options);
        }
export type SolarSystemStationsQueryHookResult = ReturnType<typeof useSolarSystemStationsQuery>;
export type SolarSystemStationsLazyQueryHookResult = ReturnType<typeof useSolarSystemStationsLazyQuery>;
export type SolarSystemStationsSuspenseQueryHookResult = ReturnType<typeof useSolarSystemStationsSuspenseQuery>;
export type SolarSystemStationsQueryResult = Apollo.QueryResult<SolarSystemStationsQuery, SolarSystemStationsQueryVariables>;
export const SolarSystemStatsDocument = gql`
    query SolarSystemStats($systemId: Int!) {
  solarSystemStats(systemId: $systemId) {
    systemId
    totalKills
    totalIskDestroyed
    kills24h
    kills7d
    iskDestroyed7d
    lastKillTime
    busiestHourUtc
  }
}
    `;

/**
 * __useSolarSystemStatsQuery__
 *
 * To run a query within a React component, call `useSolarSystemStatsQuery` and pass it any options that fit your needs.
 * When your component renders, `useSolarSystemStatsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSolarSystemStatsQuery({
 *   variables: {
 *      systemId: // value for 'systemId'
 *   },
 * });
 */
export function useSolarSystemStatsQuery(baseOptions: Apollo.QueryHookOptions<SolarSystemStatsQuery, SolarSystemStatsQueryVariables> & ({ variables: SolarSystemStatsQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SolarSystemStatsQuery, SolarSystemStatsQueryVariables>(SolarSystemStatsDocument, options);
      }
export function useSolarSystemStatsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SolarSystemStatsQuery, SolarSystemStatsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SolarSystemStatsQuery, SolarSystemStatsQueryVariables>(SolarSystemStatsDocument, options);
        }
// @ts-ignore
export function useSolarSystemStatsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SolarSystemStatsQuery, SolarSystemStatsQueryVariables>): Apollo.UseSuspenseQueryResult<SolarSystemStatsQuery, SolarSystemStatsQueryVariables>;
export function useSolarSystemStatsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SolarSystemStatsQuery, SolarSystemStatsQueryVariables>): Apollo.UseSuspenseQueryResult<SolarSystemStatsQuery | undefined, SolarSystemStatsQueryVariables>;
export function useSolarSystemStatsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SolarSystemStatsQuery, SolarSystemStatsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SolarSystemStatsQuery, SolarSystemStatsQueryVariables>(SolarSystemStatsDocument, options);
        }
export type SolarSystemStatsQueryHookResult = ReturnType<typeof useSolarSystemStatsQuery>;
export type SolarSystemStatsLazyQueryHookResult = ReturnType<typeof useSolarSystemStatsLazyQuery>;
export type SolarSystemStatsSuspenseQueryHookResult = ReturnType<typeof useSolarSystemStatsSuspenseQuery>;
export type SolarSystemStatsQueryResult = Apollo.QueryResult<SolarSystemStatsQuery, SolarSystemStatsQueryVariables>;
export const SolarSystemsDocument = gql`
    query SolarSystems($filter: SolarSystemFilter) {
  solarSystems(filter: $filter) {
    items {
      id
      name
      securityStatus
      constellation {
        id
        name
        region {
          id
          name
        }
      }
      latestActivity {
        ship_kills
        pod_kills
        npc_kills
        timestamp
      }
    }
    pageInfo {
      currentPage
      totalPages
      totalCount
      hasNextPage
      hasPreviousPage
    }
  }
}
    `;

/**
 * __useSolarSystemsQuery__
 *
 * To run a query within a React component, call `useSolarSystemsQuery` and pass it any options that fit your needs.
 * When your component renders, `useSolarSystemsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSolarSystemsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useSolarSystemsQuery(baseOptions?: Apollo.QueryHookOptions<SolarSystemsQuery, SolarSystemsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SolarSystemsQuery, SolarSystemsQueryVariables>(SolarSystemsDocument, options);
      }
export function useSolarSystemsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SolarSystemsQuery, SolarSystemsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SolarSystemsQuery, SolarSystemsQueryVariables>(SolarSystemsDocument, options);
        }
// @ts-ignore
export function useSolarSystemsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SolarSystemsQuery, SolarSystemsQueryVariables>): Apollo.UseSuspenseQueryResult<SolarSystemsQuery, SolarSystemsQueryVariables>;
export function useSolarSystemsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SolarSystemsQuery, SolarSystemsQueryVariables>): Apollo.UseSuspenseQueryResult<SolarSystemsQuery | undefined, SolarSystemsQueryVariables>;
export function useSolarSystemsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SolarSystemsQuery, SolarSystemsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SolarSystemsQuery, SolarSystemsQueryVariables>(SolarSystemsDocument, options);
        }
export type SolarSystemsQueryHookResult = ReturnType<typeof useSolarSystemsQuery>;
export type SolarSystemsLazyQueryHookResult = ReturnType<typeof useSolarSystemsLazyQuery>;
export type SolarSystemsSuspenseQueryHookResult = ReturnType<typeof useSolarSystemsSuspenseQuery>;
export type SolarSystemsQueryResult = Apollo.QueryResult<SolarSystemsQuery, SolarSystemsQueryVariables>;
export const SovereigntyDashboardDocument = gql`
    query SovereigntyDashboard {
  sovereigntyOverview {
    ownedSystems
    activeCampaigns
    trackedStructures
    trackedAlliances
    warKills
    iskDestroyed
  }
  allianceTerritoryRankings(limit: 25) {
    rank
    allianceId
    allianceName
    allianceTicker
    systemsControlled
    ihubCount
    campaignsAttacking
    campaignsDefending
  }
  mostAggressiveAlliances(limit: 10) {
    rank
    allianceId
    allianceName
    allianceTicker
    campaignsAttacking
  }
  mostDefensiveAlliances(limit: 10) {
    rank
    allianceId
    allianceName
    allianceTicker
    campaignsDefending
  }
  activeCampaignsByRegion(limit: 10) {
    regionId
    regionName
    campaignCount
  }
  sovereigntyActiveCampaigns(limit: 50) {
    campaignId
    eventType
    solarSystemId
    solarSystemName
    regionName
    defenderId
    defenderName
    defenderTicker
    defenderScore
    attackersScore
    startTime
    warKills
    iskDestroyed
    defenderIskLost
    attackerIskLost
    participants {
      allianceId
      allianceName
      allianceTicker
      score
    }
  }
  recentTerritoryChanges(limit: 25) {
    id
    solarSystemId
    solarSystemName
    previousOwnerId
    previousOwnerName
    newOwnerId
    newOwnerName
    changeType
    detectedAt
  }
}
    `;

/**
 * __useSovereigntyDashboardQuery__
 *
 * To run a query within a React component, call `useSovereigntyDashboardQuery` and pass it any options that fit your needs.
 * When your component renders, `useSovereigntyDashboardQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSovereigntyDashboardQuery({
 *   variables: {
 *   },
 * });
 */
export function useSovereigntyDashboardQuery(baseOptions?: Apollo.QueryHookOptions<SovereigntyDashboardQuery, SovereigntyDashboardQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SovereigntyDashboardQuery, SovereigntyDashboardQueryVariables>(SovereigntyDashboardDocument, options);
      }
export function useSovereigntyDashboardLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SovereigntyDashboardQuery, SovereigntyDashboardQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SovereigntyDashboardQuery, SovereigntyDashboardQueryVariables>(SovereigntyDashboardDocument, options);
        }
// @ts-ignore
export function useSovereigntyDashboardSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SovereigntyDashboardQuery, SovereigntyDashboardQueryVariables>): Apollo.UseSuspenseQueryResult<SovereigntyDashboardQuery, SovereigntyDashboardQueryVariables>;
export function useSovereigntyDashboardSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SovereigntyDashboardQuery, SovereigntyDashboardQueryVariables>): Apollo.UseSuspenseQueryResult<SovereigntyDashboardQuery | undefined, SovereigntyDashboardQueryVariables>;
export function useSovereigntyDashboardSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SovereigntyDashboardQuery, SovereigntyDashboardQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SovereigntyDashboardQuery, SovereigntyDashboardQueryVariables>(SovereigntyDashboardDocument, options);
        }
export type SovereigntyDashboardQueryHookResult = ReturnType<typeof useSovereigntyDashboardQuery>;
export type SovereigntyDashboardLazyQueryHookResult = ReturnType<typeof useSovereigntyDashboardLazyQuery>;
export type SovereigntyDashboardSuspenseQueryHookResult = ReturnType<typeof useSovereigntyDashboardSuspenseQuery>;
export type SovereigntyDashboardQueryResult = Apollo.QueryResult<SovereigntyDashboardQuery, SovereigntyDashboardQueryVariables>;
export const SovereigntyAlertDocument = gql`
    subscription SovereigntyAlert {
  sovereigntyAlert {
    type
    message
    solarSystemId
    solarSystemName
    regionName
    allianceId
    allianceName
    allianceTicker
    outcome
    changeType
    timestamp
  }
}
    `;

/**
 * __useSovereigntyAlertSubscription__
 *
 * To run a query within a React component, call `useSovereigntyAlertSubscription` and pass it any options that fit your needs.
 * When your component renders, `useSovereigntyAlertSubscription` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the subscription, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSovereigntyAlertSubscription({
 *   variables: {
 *   },
 * });
 */
export function useSovereigntyAlertSubscription(baseOptions?: Apollo.SubscriptionHookOptions<SovereigntyAlertSubscription, SovereigntyAlertSubscriptionVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useSubscription<SovereigntyAlertSubscription, SovereigntyAlertSubscriptionVariables>(SovereigntyAlertDocument, options);
      }
export type SovereigntyAlertSubscriptionHookResult = ReturnType<typeof useSovereigntyAlertSubscription>;
export type SovereigntyAlertSubscriptionResult = Apollo.SubscriptionResult<SovereigntyAlertSubscription>;
export const SovereigntyHistoryPageDocument = gql`
    query SovereigntyHistoryPage($limit: Int, $offset: Int) {
  sovereigntyOutcomeStats {
    defenderWon
    attackerWon
    abandoned
    totalResolved
  }
  topDefenders(limit: 10) {
    rank
    allianceId
    allianceName
    allianceTicker
    defensesWon
    defensesTotal
    defenseSuccessRate
  }
  sovereigntyCampaignHistory(limit: $limit, offset: $offset) {
    totalCount
    items {
      campaignId
      eventType
      solarSystemId
      solarSystemName
      regionName
      defenderId
      defenderName
      defenderTicker
      defenderScore
      attackersScore
      outcome
      durationHours
      endTime
      warKills
      iskDestroyed
      defenderIskLost
      attackerIskLost
    }
  }
}
    `;

/**
 * __useSovereigntyHistoryPageQuery__
 *
 * To run a query within a React component, call `useSovereigntyHistoryPageQuery` and pass it any options that fit your needs.
 * When your component renders, `useSovereigntyHistoryPageQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSovereigntyHistoryPageQuery({
 *   variables: {
 *      limit: // value for 'limit'
 *      offset: // value for 'offset'
 *   },
 * });
 */
export function useSovereigntyHistoryPageQuery(baseOptions?: Apollo.QueryHookOptions<SovereigntyHistoryPageQuery, SovereigntyHistoryPageQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SovereigntyHistoryPageQuery, SovereigntyHistoryPageQueryVariables>(SovereigntyHistoryPageDocument, options);
      }
export function useSovereigntyHistoryPageLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SovereigntyHistoryPageQuery, SovereigntyHistoryPageQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SovereigntyHistoryPageQuery, SovereigntyHistoryPageQueryVariables>(SovereigntyHistoryPageDocument, options);
        }
// @ts-ignore
export function useSovereigntyHistoryPageSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SovereigntyHistoryPageQuery, SovereigntyHistoryPageQueryVariables>): Apollo.UseSuspenseQueryResult<SovereigntyHistoryPageQuery, SovereigntyHistoryPageQueryVariables>;
export function useSovereigntyHistoryPageSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SovereigntyHistoryPageQuery, SovereigntyHistoryPageQueryVariables>): Apollo.UseSuspenseQueryResult<SovereigntyHistoryPageQuery | undefined, SovereigntyHistoryPageQueryVariables>;
export function useSovereigntyHistoryPageSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SovereigntyHistoryPageQuery, SovereigntyHistoryPageQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SovereigntyHistoryPageQuery, SovereigntyHistoryPageQueryVariables>(SovereigntyHistoryPageDocument, options);
        }
export type SovereigntyHistoryPageQueryHookResult = ReturnType<typeof useSovereigntyHistoryPageQuery>;
export type SovereigntyHistoryPageLazyQueryHookResult = ReturnType<typeof useSovereigntyHistoryPageLazyQuery>;
export type SovereigntyHistoryPageSuspenseQueryHookResult = ReturnType<typeof useSovereigntyHistoryPageSuspenseQuery>;
export type SovereigntyHistoryPageQueryResult = Apollo.QueryResult<SovereigntyHistoryPageQuery, SovereigntyHistoryPageQueryVariables>;
export const SovereigntyStructuresPageDocument = gql`
    query SovereigntyStructuresPage {
  sovereigntyUpcomingTimers(hoursAhead: 24, limit: 100) {
    structureId
    solarSystemId
    solarSystemName
    regionId
    regionName
    allianceId
    allianceName
    allianceTicker
    structureTypeId
    structureTypeName
    occupancyLevel
    vulnerableStartTime
    vulnerableEndTime
  }
  sovereigntyStructures(limit: 500) {
    structureId
    solarSystemId
    solarSystemName
    regionId
    regionName
    allianceId
    allianceName
    allianceTicker
    structureTypeId
    structureTypeName
    occupancyLevel
    vulnerableStartTime
    vulnerableEndTime
    lastSeen
  }
}
    `;

/**
 * __useSovereigntyStructuresPageQuery__
 *
 * To run a query within a React component, call `useSovereigntyStructuresPageQuery` and pass it any options that fit your needs.
 * When your component renders, `useSovereigntyStructuresPageQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSovereigntyStructuresPageQuery({
 *   variables: {
 *   },
 * });
 */
export function useSovereigntyStructuresPageQuery(baseOptions?: Apollo.QueryHookOptions<SovereigntyStructuresPageQuery, SovereigntyStructuresPageQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SovereigntyStructuresPageQuery, SovereigntyStructuresPageQueryVariables>(SovereigntyStructuresPageDocument, options);
      }
export function useSovereigntyStructuresPageLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SovereigntyStructuresPageQuery, SovereigntyStructuresPageQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SovereigntyStructuresPageQuery, SovereigntyStructuresPageQueryVariables>(SovereigntyStructuresPageDocument, options);
        }
// @ts-ignore
export function useSovereigntyStructuresPageSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SovereigntyStructuresPageQuery, SovereigntyStructuresPageQueryVariables>): Apollo.UseSuspenseQueryResult<SovereigntyStructuresPageQuery, SovereigntyStructuresPageQueryVariables>;
export function useSovereigntyStructuresPageSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SovereigntyStructuresPageQuery, SovereigntyStructuresPageQueryVariables>): Apollo.UseSuspenseQueryResult<SovereigntyStructuresPageQuery | undefined, SovereigntyStructuresPageQueryVariables>;
export function useSovereigntyStructuresPageSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SovereigntyStructuresPageQuery, SovereigntyStructuresPageQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SovereigntyStructuresPageQuery, SovereigntyStructuresPageQueryVariables>(SovereigntyStructuresPageDocument, options);
        }
export type SovereigntyStructuresPageQueryHookResult = ReturnType<typeof useSovereigntyStructuresPageQuery>;
export type SovereigntyStructuresPageLazyQueryHookResult = ReturnType<typeof useSovereigntyStructuresPageLazyQuery>;
export type SovereigntyStructuresPageSuspenseQueryHookResult = ReturnType<typeof useSovereigntyStructuresPageSuspenseQuery>;
export type SovereigntyStructuresPageQueryResult = Apollo.QueryResult<SovereigntyStructuresPageQuery, SovereigntyStructuresPageQueryVariables>;
export const SystemActivityHistoryDocument = gql`
    query SystemActivityHistory($filter: SystemActivityFilter!) {
  systemActivityHistory(filter: $filter) {
    id
    ship_kills
    pod_kills
    npc_kills
    timestamp
  }
}
    `;

/**
 * __useSystemActivityHistoryQuery__
 *
 * To run a query within a React component, call `useSystemActivityHistoryQuery` and pass it any options that fit your needs.
 * When your component renders, `useSystemActivityHistoryQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useSystemActivityHistoryQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useSystemActivityHistoryQuery(baseOptions: Apollo.QueryHookOptions<SystemActivityHistoryQuery, SystemActivityHistoryQueryVariables> & ({ variables: SystemActivityHistoryQueryVariables; skip?: boolean; } | { skip: boolean; }) ) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<SystemActivityHistoryQuery, SystemActivityHistoryQueryVariables>(SystemActivityHistoryDocument, options);
      }
export function useSystemActivityHistoryLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<SystemActivityHistoryQuery, SystemActivityHistoryQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<SystemActivityHistoryQuery, SystemActivityHistoryQueryVariables>(SystemActivityHistoryDocument, options);
        }
// @ts-ignore
export function useSystemActivityHistorySuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<SystemActivityHistoryQuery, SystemActivityHistoryQueryVariables>): Apollo.UseSuspenseQueryResult<SystemActivityHistoryQuery, SystemActivityHistoryQueryVariables>;
export function useSystemActivityHistorySuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SystemActivityHistoryQuery, SystemActivityHistoryQueryVariables>): Apollo.UseSuspenseQueryResult<SystemActivityHistoryQuery | undefined, SystemActivityHistoryQueryVariables>;
export function useSystemActivityHistorySuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<SystemActivityHistoryQuery, SystemActivityHistoryQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<SystemActivityHistoryQuery, SystemActivityHistoryQueryVariables>(SystemActivityHistoryDocument, options);
        }
export type SystemActivityHistoryQueryHookResult = ReturnType<typeof useSystemActivityHistoryQuery>;
export type SystemActivityHistoryLazyQueryHookResult = ReturnType<typeof useSystemActivityHistoryLazyQuery>;
export type SystemActivityHistorySuspenseQueryHookResult = ReturnType<typeof useSystemActivityHistorySuspenseQuery>;
export type SystemActivityHistoryQueryResult = Apollo.QueryResult<SystemActivityHistoryQuery, SystemActivityHistoryQueryVariables>;
export const TopAlliancesDocument = gql`
    query TopAlliances($filter: TopFilter) {
  topAlliances(filter: $filter) {
    rank
    killCount
    alliance {
      id
      name
    }
  }
}
    `;

/**
 * __useTopAlliancesQuery__
 *
 * To run a query within a React component, call `useTopAlliancesQuery` and pass it any options that fit your needs.
 * When your component renders, `useTopAlliancesQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useTopAlliancesQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useTopAlliancesQuery(baseOptions?: Apollo.QueryHookOptions<TopAlliancesQuery, TopAlliancesQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<TopAlliancesQuery, TopAlliancesQueryVariables>(TopAlliancesDocument, options);
      }
export function useTopAlliancesLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<TopAlliancesQuery, TopAlliancesQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<TopAlliancesQuery, TopAlliancesQueryVariables>(TopAlliancesDocument, options);
        }
// @ts-ignore
export function useTopAlliancesSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<TopAlliancesQuery, TopAlliancesQueryVariables>): Apollo.UseSuspenseQueryResult<TopAlliancesQuery, TopAlliancesQueryVariables>;
export function useTopAlliancesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TopAlliancesQuery, TopAlliancesQueryVariables>): Apollo.UseSuspenseQueryResult<TopAlliancesQuery | undefined, TopAlliancesQueryVariables>;
export function useTopAlliancesSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TopAlliancesQuery, TopAlliancesQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<TopAlliancesQuery, TopAlliancesQueryVariables>(TopAlliancesDocument, options);
        }
export type TopAlliancesQueryHookResult = ReturnType<typeof useTopAlliancesQuery>;
export type TopAlliancesLazyQueryHookResult = ReturnType<typeof useTopAlliancesLazyQuery>;
export type TopAlliancesSuspenseQueryHookResult = ReturnType<typeof useTopAlliancesSuspenseQuery>;
export type TopAlliancesQueryResult = Apollo.QueryResult<TopAlliancesQuery, TopAlliancesQueryVariables>;
export const TopAttackerShipsDocument = gql`
    query TopAttackerShips($filter: TopFilter) {
  topAttackerShips(filter: $filter) {
    rank
    killCount
    shipType {
      id
      name
      metaGroupId
      dogmaAttributes {
        attribute_id
        value
      }
    }
  }
}
    `;

/**
 * __useTopAttackerShipsQuery__
 *
 * To run a query within a React component, call `useTopAttackerShipsQuery` and pass it any options that fit your needs.
 * When your component renders, `useTopAttackerShipsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useTopAttackerShipsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useTopAttackerShipsQuery(baseOptions?: Apollo.QueryHookOptions<TopAttackerShipsQuery, TopAttackerShipsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<TopAttackerShipsQuery, TopAttackerShipsQueryVariables>(TopAttackerShipsDocument, options);
      }
export function useTopAttackerShipsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<TopAttackerShipsQuery, TopAttackerShipsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<TopAttackerShipsQuery, TopAttackerShipsQueryVariables>(TopAttackerShipsDocument, options);
        }
// @ts-ignore
export function useTopAttackerShipsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<TopAttackerShipsQuery, TopAttackerShipsQueryVariables>): Apollo.UseSuspenseQueryResult<TopAttackerShipsQuery, TopAttackerShipsQueryVariables>;
export function useTopAttackerShipsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TopAttackerShipsQuery, TopAttackerShipsQueryVariables>): Apollo.UseSuspenseQueryResult<TopAttackerShipsQuery | undefined, TopAttackerShipsQueryVariables>;
export function useTopAttackerShipsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TopAttackerShipsQuery, TopAttackerShipsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<TopAttackerShipsQuery, TopAttackerShipsQueryVariables>(TopAttackerShipsDocument, options);
        }
export type TopAttackerShipsQueryHookResult = ReturnType<typeof useTopAttackerShipsQuery>;
export type TopAttackerShipsLazyQueryHookResult = ReturnType<typeof useTopAttackerShipsLazyQuery>;
export type TopAttackerShipsSuspenseQueryHookResult = ReturnType<typeof useTopAttackerShipsSuspenseQuery>;
export type TopAttackerShipsQueryResult = Apollo.QueryResult<TopAttackerShipsQuery, TopAttackerShipsQueryVariables>;
export const TopCorporationsDocument = gql`
    query TopCorporations($filter: TopFilter) {
  topCorporations(filter: $filter) {
    rank
    killCount
    corporation {
      id
      name
    }
  }
}
    `;

/**
 * __useTopCorporationsQuery__
 *
 * To run a query within a React component, call `useTopCorporationsQuery` and pass it any options that fit your needs.
 * When your component renders, `useTopCorporationsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useTopCorporationsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useTopCorporationsQuery(baseOptions?: Apollo.QueryHookOptions<TopCorporationsQuery, TopCorporationsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<TopCorporationsQuery, TopCorporationsQueryVariables>(TopCorporationsDocument, options);
      }
export function useTopCorporationsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<TopCorporationsQuery, TopCorporationsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<TopCorporationsQuery, TopCorporationsQueryVariables>(TopCorporationsDocument, options);
        }
// @ts-ignore
export function useTopCorporationsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<TopCorporationsQuery, TopCorporationsQueryVariables>): Apollo.UseSuspenseQueryResult<TopCorporationsQuery, TopCorporationsQueryVariables>;
export function useTopCorporationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TopCorporationsQuery, TopCorporationsQueryVariables>): Apollo.UseSuspenseQueryResult<TopCorporationsQuery | undefined, TopCorporationsQueryVariables>;
export function useTopCorporationsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TopCorporationsQuery, TopCorporationsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<TopCorporationsQuery, TopCorporationsQueryVariables>(TopCorporationsDocument, options);
        }
export type TopCorporationsQueryHookResult = ReturnType<typeof useTopCorporationsQuery>;
export type TopCorporationsLazyQueryHookResult = ReturnType<typeof useTopCorporationsLazyQuery>;
export type TopCorporationsSuspenseQueryHookResult = ReturnType<typeof useTopCorporationsSuspenseQuery>;
export type TopCorporationsQueryResult = Apollo.QueryResult<TopCorporationsQuery, TopCorporationsQueryVariables>;
export const TopDestroyedShipsDocument = gql`
    query TopDestroyedShips($filter: TopFilter) {
  topDestroyedShips(filter: $filter) {
    rank
    killCount
    shipType {
      id
      name
      metaGroupId
      dogmaAttributes {
        attribute_id
        value
      }
    }
  }
}
    `;

/**
 * __useTopDestroyedShipsQuery__
 *
 * To run a query within a React component, call `useTopDestroyedShipsQuery` and pass it any options that fit your needs.
 * When your component renders, `useTopDestroyedShipsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useTopDestroyedShipsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useTopDestroyedShipsQuery(baseOptions?: Apollo.QueryHookOptions<TopDestroyedShipsQuery, TopDestroyedShipsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<TopDestroyedShipsQuery, TopDestroyedShipsQueryVariables>(TopDestroyedShipsDocument, options);
      }
export function useTopDestroyedShipsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<TopDestroyedShipsQuery, TopDestroyedShipsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<TopDestroyedShipsQuery, TopDestroyedShipsQueryVariables>(TopDestroyedShipsDocument, options);
        }
// @ts-ignore
export function useTopDestroyedShipsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<TopDestroyedShipsQuery, TopDestroyedShipsQueryVariables>): Apollo.UseSuspenseQueryResult<TopDestroyedShipsQuery, TopDestroyedShipsQueryVariables>;
export function useTopDestroyedShipsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TopDestroyedShipsQuery, TopDestroyedShipsQueryVariables>): Apollo.UseSuspenseQueryResult<TopDestroyedShipsQuery | undefined, TopDestroyedShipsQueryVariables>;
export function useTopDestroyedShipsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TopDestroyedShipsQuery, TopDestroyedShipsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<TopDestroyedShipsQuery, TopDestroyedShipsQueryVariables>(TopDestroyedShipsDocument, options);
        }
export type TopDestroyedShipsQueryHookResult = ReturnType<typeof useTopDestroyedShipsQuery>;
export type TopDestroyedShipsLazyQueryHookResult = ReturnType<typeof useTopDestroyedShipsLazyQuery>;
export type TopDestroyedShipsSuspenseQueryHookResult = ReturnType<typeof useTopDestroyedShipsSuspenseQuery>;
export type TopDestroyedShipsQueryResult = Apollo.QueryResult<TopDestroyedShipsQuery, TopDestroyedShipsQueryVariables>;
export const TopFactionsDocument = gql`
    query TopFactions($filter: TopFilter) {
  topFactions(filter: $filter) {
    rank
    killCount
    faction {
      id
      name
    }
  }
}
    `;

/**
 * __useTopFactionsQuery__
 *
 * To run a query within a React component, call `useTopFactionsQuery` and pass it any options that fit your needs.
 * When your component renders, `useTopFactionsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useTopFactionsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useTopFactionsQuery(baseOptions?: Apollo.QueryHookOptions<TopFactionsQuery, TopFactionsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<TopFactionsQuery, TopFactionsQueryVariables>(TopFactionsDocument, options);
      }
export function useTopFactionsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<TopFactionsQuery, TopFactionsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<TopFactionsQuery, TopFactionsQueryVariables>(TopFactionsDocument, options);
        }
// @ts-ignore
export function useTopFactionsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<TopFactionsQuery, TopFactionsQueryVariables>): Apollo.UseSuspenseQueryResult<TopFactionsQuery, TopFactionsQueryVariables>;
export function useTopFactionsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TopFactionsQuery, TopFactionsQueryVariables>): Apollo.UseSuspenseQueryResult<TopFactionsQuery | undefined, TopFactionsQueryVariables>;
export function useTopFactionsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TopFactionsQuery, TopFactionsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<TopFactionsQuery, TopFactionsQueryVariables>(TopFactionsDocument, options);
        }
export type TopFactionsQueryHookResult = ReturnType<typeof useTopFactionsQuery>;
export type TopFactionsLazyQueryHookResult = ReturnType<typeof useTopFactionsLazyQuery>;
export type TopFactionsSuspenseQueryHookResult = ReturnType<typeof useTopFactionsSuspenseQuery>;
export type TopFactionsQueryResult = Apollo.QueryResult<TopFactionsQuery, TopFactionsQueryVariables>;
export const TopPilotsDocument = gql`
    query TopPilots($filter: TopFilter) {
  topPilots(filter: $filter) {
    rank
    killCount
    character {
      id
      name
      securityStatus
      corporation {
        id
        name
        ticker
      }
      alliance {
        id
        name
        ticker
      }
    }
  }
}
    `;

/**
 * __useTopPilotsQuery__
 *
 * To run a query within a React component, call `useTopPilotsQuery` and pass it any options that fit your needs.
 * When your component renders, `useTopPilotsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useTopPilotsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useTopPilotsQuery(baseOptions?: Apollo.QueryHookOptions<TopPilotsQuery, TopPilotsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<TopPilotsQuery, TopPilotsQueryVariables>(TopPilotsDocument, options);
      }
export function useTopPilotsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<TopPilotsQuery, TopPilotsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<TopPilotsQuery, TopPilotsQueryVariables>(TopPilotsDocument, options);
        }
// @ts-ignore
export function useTopPilotsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<TopPilotsQuery, TopPilotsQueryVariables>): Apollo.UseSuspenseQueryResult<TopPilotsQuery, TopPilotsQueryVariables>;
export function useTopPilotsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TopPilotsQuery, TopPilotsQueryVariables>): Apollo.UseSuspenseQueryResult<TopPilotsQuery | undefined, TopPilotsQueryVariables>;
export function useTopPilotsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TopPilotsQuery, TopPilotsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<TopPilotsQuery, TopPilotsQueryVariables>(TopPilotsDocument, options);
        }
export type TopPilotsQueryHookResult = ReturnType<typeof useTopPilotsQuery>;
export type TopPilotsLazyQueryHookResult = ReturnType<typeof useTopPilotsLazyQuery>;
export type TopPilotsSuspenseQueryHookResult = ReturnType<typeof useTopPilotsSuspenseQuery>;
export type TopPilotsQueryResult = Apollo.QueryResult<TopPilotsQuery, TopPilotsQueryVariables>;
export const TopRegionsDocument = gql`
    query TopRegions($filter: TopFilter) {
  topRegions(filter: $filter) {
    rank
    killCount
    region {
      id
      name
    }
  }
}
    `;

/**
 * __useTopRegionsQuery__
 *
 * To run a query within a React component, call `useTopRegionsQuery` and pass it any options that fit your needs.
 * When your component renders, `useTopRegionsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useTopRegionsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useTopRegionsQuery(baseOptions?: Apollo.QueryHookOptions<TopRegionsQuery, TopRegionsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<TopRegionsQuery, TopRegionsQueryVariables>(TopRegionsDocument, options);
      }
export function useTopRegionsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<TopRegionsQuery, TopRegionsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<TopRegionsQuery, TopRegionsQueryVariables>(TopRegionsDocument, options);
        }
// @ts-ignore
export function useTopRegionsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<TopRegionsQuery, TopRegionsQueryVariables>): Apollo.UseSuspenseQueryResult<TopRegionsQuery, TopRegionsQueryVariables>;
export function useTopRegionsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TopRegionsQuery, TopRegionsQueryVariables>): Apollo.UseSuspenseQueryResult<TopRegionsQuery | undefined, TopRegionsQueryVariables>;
export function useTopRegionsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TopRegionsQuery, TopRegionsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<TopRegionsQuery, TopRegionsQueryVariables>(TopRegionsDocument, options);
        }
export type TopRegionsQueryHookResult = ReturnType<typeof useTopRegionsQuery>;
export type TopRegionsLazyQueryHookResult = ReturnType<typeof useTopRegionsLazyQuery>;
export type TopRegionsSuspenseQueryHookResult = ReturnType<typeof useTopRegionsSuspenseQuery>;
export type TopRegionsQueryResult = Apollo.QueryResult<TopRegionsQuery, TopRegionsQueryVariables>;
export const TopSystemsDocument = gql`
    query TopSystems($filter: TopFilter) {
  topSystems(filter: $filter) {
    rank
    killCount
    solarSystem {
      id
      name
      securityStatus
      constellation {
        region {
          name
        }
      }
    }
  }
}
    `;

/**
 * __useTopSystemsQuery__
 *
 * To run a query within a React component, call `useTopSystemsQuery` and pass it any options that fit your needs.
 * When your component renders, `useTopSystemsQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useTopSystemsQuery({
 *   variables: {
 *      filter: // value for 'filter'
 *   },
 * });
 */
export function useTopSystemsQuery(baseOptions?: Apollo.QueryHookOptions<TopSystemsQuery, TopSystemsQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<TopSystemsQuery, TopSystemsQueryVariables>(TopSystemsDocument, options);
      }
export function useTopSystemsLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<TopSystemsQuery, TopSystemsQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<TopSystemsQuery, TopSystemsQueryVariables>(TopSystemsDocument, options);
        }
// @ts-ignore
export function useTopSystemsSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<TopSystemsQuery, TopSystemsQueryVariables>): Apollo.UseSuspenseQueryResult<TopSystemsQuery, TopSystemsQueryVariables>;
export function useTopSystemsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TopSystemsQuery, TopSystemsQueryVariables>): Apollo.UseSuspenseQueryResult<TopSystemsQuery | undefined, TopSystemsQueryVariables>;
export function useTopSystemsSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<TopSystemsQuery, TopSystemsQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<TopSystemsQuery, TopSystemsQueryVariables>(TopSystemsDocument, options);
        }
export type TopSystemsQueryHookResult = ReturnType<typeof useTopSystemsQuery>;
export type TopSystemsLazyQueryHookResult = ReturnType<typeof useTopSystemsLazyQuery>;
export type TopSystemsSuspenseQueryHookResult = ReturnType<typeof useTopSystemsSuspenseQuery>;
export type TopSystemsQueryResult = Apollo.QueryResult<TopSystemsQuery, TopSystemsQueryVariables>;
export const MyTrackerDocument = gql`
    query MyTracker {
  myTracker {
    characters {
      automatic
      character {
        id
        name
      }
    }
    corporations {
      automatic
      corporation {
        id
        name
      }
    }
    alliances {
      automatic
      alliance {
        id
        name
      }
    }
  }
}
    `;

/**
 * __useMyTrackerQuery__
 *
 * To run a query within a React component, call `useMyTrackerQuery` and pass it any options that fit your needs.
 * When your component renders, `useMyTrackerQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useMyTrackerQuery({
 *   variables: {
 *   },
 * });
 */
export function useMyTrackerQuery(baseOptions?: Apollo.QueryHookOptions<MyTrackerQuery, MyTrackerQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<MyTrackerQuery, MyTrackerQueryVariables>(MyTrackerDocument, options);
      }
export function useMyTrackerLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<MyTrackerQuery, MyTrackerQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<MyTrackerQuery, MyTrackerQueryVariables>(MyTrackerDocument, options);
        }
// @ts-ignore
export function useMyTrackerSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<MyTrackerQuery, MyTrackerQueryVariables>): Apollo.UseSuspenseQueryResult<MyTrackerQuery, MyTrackerQueryVariables>;
export function useMyTrackerSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MyTrackerQuery, MyTrackerQueryVariables>): Apollo.UseSuspenseQueryResult<MyTrackerQuery | undefined, MyTrackerQueryVariables>;
export function useMyTrackerSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<MyTrackerQuery, MyTrackerQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<MyTrackerQuery, MyTrackerQueryVariables>(MyTrackerDocument, options);
        }
export type MyTrackerQueryHookResult = ReturnType<typeof useMyTrackerQuery>;
export type MyTrackerLazyQueryHookResult = ReturnType<typeof useMyTrackerLazyQuery>;
export type MyTrackerSuspenseQueryHookResult = ReturnType<typeof useMyTrackerSuspenseQuery>;
export type MyTrackerQueryResult = Apollo.QueryResult<MyTrackerQuery, MyTrackerQueryVariables>;
export const TrackDocument = gql`
    mutation Track($type: TrackedEntityType!, $id: Int!) {
  track(type: $type, id: $id)
}
    `;
export type TrackMutationFn = Apollo.MutationFunction<TrackMutation, TrackMutationVariables>;

/**
 * __useTrackMutation__
 *
 * To run a mutation, you first call `useTrackMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useTrackMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [trackMutation, { data, loading, error }] = useTrackMutation({
 *   variables: {
 *      type: // value for 'type'
 *      id: // value for 'id'
 *   },
 * });
 */
export function useTrackMutation(baseOptions?: Apollo.MutationHookOptions<TrackMutation, TrackMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<TrackMutation, TrackMutationVariables>(TrackDocument, options);
      }
export type TrackMutationHookResult = ReturnType<typeof useTrackMutation>;
export type TrackMutationResult = Apollo.MutationResult<TrackMutation>;
export type TrackMutationOptions = Apollo.BaseMutationOptions<TrackMutation, TrackMutationVariables>;
export const UntrackDocument = gql`
    mutation Untrack($type: TrackedEntityType!, $id: Int!) {
  untrack(type: $type, id: $id)
}
    `;
export type UntrackMutationFn = Apollo.MutationFunction<UntrackMutation, UntrackMutationVariables>;

/**
 * __useUntrackMutation__
 *
 * To run a mutation, you first call `useUntrackMutation` within a React component and pass it any options that fit your needs.
 * When your component renders, `useUntrackMutation` returns a tuple that includes:
 * - A mutate function that you can call at any time to execute the mutation
 * - An object with fields that represent the current status of the mutation's execution
 *
 * @param baseOptions options that will be passed into the mutation, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options-2;
 *
 * @example
 * const [untrackMutation, { data, loading, error }] = useUntrackMutation({
 *   variables: {
 *      type: // value for 'type'
 *      id: // value for 'id'
 *   },
 * });
 */
export function useUntrackMutation(baseOptions?: Apollo.MutationHookOptions<UntrackMutation, UntrackMutationVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useMutation<UntrackMutation, UntrackMutationVariables>(UntrackDocument, options);
      }
export type UntrackMutationHookResult = ReturnType<typeof useUntrackMutation>;
export type UntrackMutationResult = Apollo.MutationResult<UntrackMutation>;
export type UntrackMutationOptions = Apollo.BaseMutationOptions<UntrackMutation, UntrackMutationVariables>;
export const WorkerStatusSubscriptionDocument = gql`
    subscription WorkerStatusSubscription {
  workerStatusUpdates {
    timestamp
    healthy
    databaseSizeMB
    redis {
      connected
      memoryUsage
      totalKeys
      connectedClients
      totalCommandsProcessed
      commandsPerSecond
      uptimeInSeconds
    }
    queues {
      name
      messageCount
      consumerCount
      active
      health
      workerRunning
      workerPid
      workerName
    }
    standaloneWorkers {
      name
      running
      pid
      description
    }
  }
}
    `;

/**
 * __useWorkerStatusSubscriptionSubscription__
 *
 * To run a query within a React component, call `useWorkerStatusSubscriptionSubscription` and pass it any options that fit your needs.
 * When your component renders, `useWorkerStatusSubscriptionSubscription` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the subscription, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useWorkerStatusSubscriptionSubscription({
 *   variables: {
 *   },
 * });
 */
export function useWorkerStatusSubscriptionSubscription(baseOptions?: Apollo.SubscriptionHookOptions<WorkerStatusSubscriptionSubscription, WorkerStatusSubscriptionSubscriptionVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useSubscription<WorkerStatusSubscriptionSubscription, WorkerStatusSubscriptionSubscriptionVariables>(WorkerStatusSubscriptionDocument, options);
      }
export type WorkerStatusSubscriptionSubscriptionHookResult = ReturnType<typeof useWorkerStatusSubscriptionSubscription>;
export type WorkerStatusSubscriptionSubscriptionResult = Apollo.SubscriptionResult<WorkerStatusSubscriptionSubscription>;
export const WorkerStatusUpdatesDocument = gql`
    subscription WorkerStatusUpdates {
  workerStatusUpdates {
    timestamp
    healthy
    databaseSizeMB
    redis {
      memoryUsage
      totalKeys
      connectedClients
      uptimeInSeconds
    }
    queues {
      name
      messageCount
      consumerCount
      active
      health
    }
  }
}
    `;

/**
 * __useWorkerStatusUpdatesSubscription__
 *
 * To run a query within a React component, call `useWorkerStatusUpdatesSubscription` and pass it any options that fit your needs.
 * When your component renders, `useWorkerStatusUpdatesSubscription` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the subscription, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useWorkerStatusUpdatesSubscription({
 *   variables: {
 *   },
 * });
 */
export function useWorkerStatusUpdatesSubscription(baseOptions?: Apollo.SubscriptionHookOptions<WorkerStatusUpdatesSubscription, WorkerStatusUpdatesSubscriptionVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useSubscription<WorkerStatusUpdatesSubscription, WorkerStatusUpdatesSubscriptionVariables>(WorkerStatusUpdatesDocument, options);
      }
export type WorkerStatusUpdatesSubscriptionHookResult = ReturnType<typeof useWorkerStatusUpdatesSubscription>;
export type WorkerStatusUpdatesSubscriptionResult = Apollo.SubscriptionResult<WorkerStatusUpdatesSubscription>;
export const WorkerStatusDocument = gql`
    query WorkerStatus {
  workerStatus {
    timestamp
    healthy
    queues {
      name
      messageCount
      consumerCount
      active
      health
    }
  }
}
    `;

/**
 * __useWorkerStatusQuery__
 *
 * To run a query within a React component, call `useWorkerStatusQuery` and pass it any options that fit your needs.
 * When your component renders, `useWorkerStatusQuery` returns an object from Apollo Client that contains loading, error, and data properties
 * you can use to render your UI.
 *
 * @param baseOptions options that will be passed into the query, supported options are listed on: https://www.apollographql.com/docs/react/api/react-hooks/#options;
 *
 * @example
 * const { data, loading, error } = useWorkerStatusQuery({
 *   variables: {
 *   },
 * });
 */
export function useWorkerStatusQuery(baseOptions?: Apollo.QueryHookOptions<WorkerStatusQuery, WorkerStatusQueryVariables>) {
        const options = {...defaultOptions, ...baseOptions}
        return Apollo.useQuery<WorkerStatusQuery, WorkerStatusQueryVariables>(WorkerStatusDocument, options);
      }
export function useWorkerStatusLazyQuery(baseOptions?: Apollo.LazyQueryHookOptions<WorkerStatusQuery, WorkerStatusQueryVariables>) {
          const options = {...defaultOptions, ...baseOptions}
          return Apollo.useLazyQuery<WorkerStatusQuery, WorkerStatusQueryVariables>(WorkerStatusDocument, options);
        }
// @ts-ignore
export function useWorkerStatusSuspenseQuery(baseOptions?: Apollo.SuspenseQueryHookOptions<WorkerStatusQuery, WorkerStatusQueryVariables>): Apollo.UseSuspenseQueryResult<WorkerStatusQuery, WorkerStatusQueryVariables>;
export function useWorkerStatusSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<WorkerStatusQuery, WorkerStatusQueryVariables>): Apollo.UseSuspenseQueryResult<WorkerStatusQuery | undefined, WorkerStatusQueryVariables>;
export function useWorkerStatusSuspenseQuery(baseOptions?: Apollo.SkipToken | Apollo.SuspenseQueryHookOptions<WorkerStatusQuery, WorkerStatusQueryVariables>) {
          const options = baseOptions === Apollo.skipToken ? baseOptions : {...defaultOptions, ...baseOptions}
          return Apollo.useSuspenseQuery<WorkerStatusQuery, WorkerStatusQueryVariables>(WorkerStatusDocument, options);
        }
export type WorkerStatusQueryHookResult = ReturnType<typeof useWorkerStatusQuery>;
export type WorkerStatusLazyQueryHookResult = ReturnType<typeof useWorkerStatusLazyQuery>;
export type WorkerStatusSuspenseQueryHookResult = ReturnType<typeof useWorkerStatusSuspenseQuery>;
export type WorkerStatusQueryResult = Apollo.QueryResult<WorkerStatusQuery, WorkerStatusQueryVariables>;