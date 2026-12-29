import { Resolvers } from '@generated-types';
import {
  allianceFields,
  allianceQueries,
  allianceStatsQueries,
} from './alliance';
import { analyticsQueries, analyticsSubscriptions } from './analytics';
import { attackerFields } from './attacker';
import { authMutations, authQueries } from './auth';
import { bloodlineFields, bloodlineQueries } from './bloodline';
import { categoryFields, categoryQueries } from './category';
import {
  characterCorporationHistoryFields,
  characterCorporationHistoryQueries,
  characterFields,
  characterQueries,
  characterStatsQueries,
} from './character';
import { constellationFields, constellationQueries } from './constellation';
import {
  corporationFields,
  corporationQueries,
  corporationStatsQueries,
} from './corporation';
import { dogmaAttributeQueries } from './dogma-attribute';
import { dogmaEffectQueries } from './dogma-effect';
import { factionFields, factionQueries, factionStatsQueries } from './faction';
import { itemGroupFields, itemGroupQueries } from './item-group';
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
import { regionFields, regionQueries } from './region';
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
import { typeFields, typeQueries } from './type';
import { universeMapQueries } from './universe-map';
import { workerQueries, workerSubscriptions } from './worker';

export const resolvers: Resolvers = {
  Query: {
    ...authQueries,
    ...trackerQueries,
    ...discordWebhookQueries,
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
    ...killmailMutations,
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
