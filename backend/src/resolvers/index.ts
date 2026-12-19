import { Resolvers } from '@generated-types';
import {
  allianceFields,
  allianceMutations,
  allianceQueries,
  allianceStatsQueries,
} from './alliance';
import { analyticsQueries, analyticsSubscriptions } from './analytics';
import { attackerFields } from './attacker';
import { authMutations, authQueries } from './auth';
import { bloodlineFields, bloodlineQueries } from './bloodline';
import { cacheMutations, cacheQueries } from './cache';
import { categoryFields, categoryMutations, categoryQueries } from './category';
import {
  characterCorporationHistoryFields,
  characterCorporationHistoryQueries,
  characterFields,
  characterMutations,
  characterQueries,
  characterStatsQueries,
} from './character';
import {
  constellationFields,
  constellationMutations,
  constellationQueries,
} from './constellation';
import {
  corporationFields,
  corporationQueries,
  corporationStatsQueries,
} from './corporation';
import {
  dogmaAttributeMutations,
  dogmaAttributeQueries,
} from './dogma-attribute';
import { dogmaEffectMutations, dogmaEffectQueries } from './dogma-effect';
import { factionFields, factionQueries, factionStatsQueries } from './faction';
import {
  itemGroupFields,
  itemGroupMutations,
  itemGroupQueries,
} from './item-group';
import {
  fittingModuleFields,
  killmailFields,
  killmailItemFields,
  killmailMutations,
  killmailQueries,
  killmailSubscriptions,
  victimFields,
} from './killmail';
import {
  intelDscanFields,
  intelLocalGroupFields,
  intelMutations,
  intelPilotFields,
  intelQueries,
  intelShipFields,
  intelShipUseFields,
  intelTypeCountFields,
} from './intel';
import {
  battleReportFields,
  battleReportLossFields,
  battleReportMutations,
  battleReportPilotFields,
  battleReportPilotShipFields,
  battleReportQueries,
  battleReportPreviewRangeFields,
  battleReportRangeFields,
  battleReportShipFields,
  battleReportUnitFields,
  battleReportListFields,
  battleReportListItemFields,
  battleReportTeamUnitFields,
  battleReportUnitShipFields,
} from './battle-report';
import { leaderboardQueries } from './leaderboard';
import { raceQueries } from './race';
import { regionFields, regionMutations, regionQueries } from './region';
import {
  asteroidBeltFields,
  moonFields,
  planetFields,
  solarSystemFields,
  solarSystemQueries,
  stargateDestinationFields,
  stargateFields,
  starFields,
  stationFields,
} from './solar-system';
import { sovereigntyQueries, sovereigntySubscriptions } from './sovereignty';
import { systemActivityFields } from './system-activity/fields';
import { systemActivityQueries } from './system-activity/queries';
import {
  discordWebhookMutations,
  discordWebhookQueries,
} from './discord-webhook';
import { trackerMutations, trackerQueries } from './tracker';
import { typeFields, typeMutations, typeQueries } from './type';
import { universeMapQueries } from './universe-map';
import { userMutations, userQueries } from './user';
import { workerQueries, workerSubscriptions } from './worker';

export const resolvers: Resolvers = {
  Query: {
    ...authQueries,
    ...trackerQueries,
    ...discordWebhookQueries,
    ...userQueries,
    ...characterQueries,
    ...characterStatsQueries,
    ...characterCorporationHistoryQueries,
    ...killmailQueries,
    ...allianceQueries,
    ...allianceStatsQueries,
    ...corporationQueries,
    ...corporationStatsQueries,
    ...raceQueries,
    ...factionQueries,
    ...factionStatsQueries,
    ...bloodlineQueries,
    ...categoryQueries,
    ...itemGroupQueries,
    ...typeQueries,
    ...dogmaAttributeQueries,
    ...dogmaEffectQueries,
    ...constellationQueries,
    ...regionQueries,
    ...solarSystemQueries,
    ...sovereigntyQueries,
    ...systemActivityQueries,
    ...cacheQueries,
    ...workerQueries,
    ...analyticsQueries,
    ...leaderboardQueries,
    ...universeMapQueries,
    ...intelQueries,
    ...battleReportQueries,
  },
  Mutation: {
    ...authMutations,
    ...trackerMutations,
    ...discordWebhookMutations,
    ...userMutations,
    ...characterMutations,
    ...killmailMutations,
    ...allianceMutations,
    ...categoryMutations,
    ...itemGroupMutations,
    ...typeMutations,
    ...dogmaAttributeMutations,
    ...dogmaEffectMutations,
    ...constellationMutations,
    ...regionMutations,
    ...cacheMutations,
    ...intelMutations,
    ...battleReportMutations,
  },
  Subscription: {
    ...workerSubscriptions,
    ...killmailSubscriptions,
    ...analyticsSubscriptions,
    ...sovereigntySubscriptions,
  },
  Character: characterFields,
  CharacterCorporationHistory: characterCorporationHistoryFields,
  Alliance: allianceFields,
  Bloodline: bloodlineFields,
  Category: categoryFields,
  ItemGroup: itemGroupFields,
  Type: typeFields,
  Corporation: corporationFields,
  Faction: factionFields,
  Constellation: constellationFields,
  Region: regionFields,
  SolarSystem: solarSystemFields,
  Stargate: stargateFields,
  StargateDestination: stargateDestinationFields,
  Star: starFields,
  Planet: planetFields,
  Moon: moonFields,
  AsteroidBelt: asteroidBeltFields,
  Station: stationFields,
  SystemActivity: systemActivityFields,
  Killmail: killmailFields,
  Victim: victimFields,
  Attacker: attackerFields,
  KillmailItem: killmailItemFields,
  FittingModule: fittingModuleFields,
  IntelDscan: intelDscanFields,
  IntelShip: intelShipFields,
  IntelTypeCount: intelTypeCountFields,
  IntelShipUse: intelShipUseFields,
  IntelLocalGroup: intelLocalGroupFields,
  IntelPilot: intelPilotFields,
  BattleReport: battleReportFields,
  BattleReportPreviewRange: battleReportPreviewRangeFields,
  BattleReportRange: battleReportRangeFields,
  BattleReportUnit: battleReportUnitFields,
  BattleReportPilot: battleReportPilotFields,
  BattleReportPilotShip: battleReportPilotShipFields,
  BattleReportShip: battleReportShipFields,
  BattleReportLoss: battleReportLossFields,
  BattleReportList: battleReportListFields,
  BattleReportListItem: battleReportListItemFields,
  BattleReportTeamUnit: battleReportTeamUnitFields,
  BattleReportUnitShip: battleReportUnitShipFields,
};
