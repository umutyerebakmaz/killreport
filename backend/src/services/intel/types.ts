/**
 * Result shapes shared by the intel services. Names (types, corporations,
 * alliances, systems) are kept as IDs; GraphQL field resolvers load them
 * through DataLoaders.
 */

export type IntelPilotStatus = 'FOUND' | 'UNKNOWN';
export type IntelPilotFlag =
  | 'FC'
  | 'LINKS'
  | 'TITAN'
  | 'SUPER'
  | 'CAPITAL'
  | 'BLACK_OPS'
  | 'LOGISTICS'
  | 'CYNO'
  | 'AWOX'
  | 'GANKER';

export interface IntelFlagCount {
  flag: IntelPilotFlag;
  count: number;
}

export interface IntelTypeCount {
  typeId: number;
  count: number;
  onGrid: number;
  possiblePilots: string[];
}
export interface IntelShip {
  typeId: number;
  distanceMeters: number | null;
  possiblePilot: string | null;
}
export interface IntelShipGroup {
  groupId: number;
  groupName: string;
  count: number;
  types: IntelTypeCount[];
}
export interface IntelDscanResult {
  total: number;
  onGrid: number;
  offGrid: number;
  shipCount: number;
  capitalCount: number;
  structureCount: number;
  otherCount: number;
  unknownTypeCount: number;
  solarSystemId: number | null;
  capitals: IntelShip[];
  shipGroups: IntelShipGroup[];
  structures: IntelTypeCount[];
}
export interface IntelShipUse {
  typeId: number;
  count: number;
}
export interface IntelPilotResult {
  name: string;
  status: IntelPilotStatus;
  characterId: number | null;
  corporationId: number | null;
  allianceId: number | null;
  lastActivity: string | null; // ISO, UTC
  kills30d: number;
  losses30d: number;
  iskEfficiency30d: number | null; // 0..1, ISK yoksa null
  /** Absent from reports shared before these existed. */
  iskDestroyed30d?: number;
  iskLost30d?: number;
  soloRatio30d: number | null; // 0..1, kill yoksa null
  topShips: IntelShipUse[]; // en fazla 3
  flags: IntelPilotFlag[];
  /** Absent from reports shared before counts existed. */
  flagCounts?: IntelFlagCount[];
  dscanShipTypeIds: number[]; // D-scan ↔ Local eşleşmesi
}
export interface IntelLocalGroup {
  allianceId: number | null;
  corporationId: number | null;
  pilotCount: number;
  kills30d: number;
  /** Absent from reports shared before group losses existed. */
  losses30d?: number;
}
export interface IntelLocalResult {
  pilotCount: number;
  unknownCount: number;
  groups: IntelLocalGroup[];
  pilots: IntelPilotResult[];
}
export interface IntelResult {
  dscan: IntelDscanResult | null;
  local: IntelLocalResult | null;
  unrecognizedLines: number;
}
