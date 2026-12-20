import type {
  BattleReportListItemResolvers,
  BattleReportListResolvers,
  BattleReportLossResolvers,
  BattleReportPilotResolvers,
  BattleReportPilotShipResolvers,
  BattleReportPreviewRangeResolvers,
  BattleReportRangeResolvers,
  BattleReportResolvers,
  BattleReportShipResolvers,
  BattleReportTeamUnitResolvers,
  BattleReportUnitShipResolvers,
  BattleReportUnitResolvers,
} from '@generated-types';
import { teamUnitRef } from '@services/battle-report/battle-report-list.service';
import {
  resolveTeams,
  syncBattleReportStats,
} from '@services/battle-report/battle-report.service';
import type { BattleRaw } from '@services/battle-report/types';

/*
 * A report's numbers are computed from killmails, not stored. Every field
 * that needs them asks the request's battleReportRaw loader, which computes
 * them once per report and request. Names stay IDs until here, then come from
 * the request's DataLoaders; rows carry Dates that GraphQL exposes as strings,
 * the same conversion intel/fields.ts does.
 */

type Loaders = {
  alliance: { load(id: number): Promise<any> };
  corporation: { load(id: number): Promise<any> };
  character: { load(id: number): Promise<any> };
};

const rawOf = (report: unknown, context: any): Promise<BattleRaw> =>
  context.loaders.battleReportRaw.load(report);

async function loadAlliance(loaders: Loaders, id: number | null) {
  if (id === null) return null;
  const alliance = await loaders.alliance.load(id);
  if (!alliance) return null;
  return { ...alliance, date_founded: alliance.date_founded.toISOString() };
}

async function loadCorporation(loaders: Loaders, id: number | null) {
  if (id === null) return null;
  const corporation = await loaders.corporation.load(id);
  if (!corporation) return null;
  return {
    ...corporation,
    date_founded: corporation.date_founded?.toISOString() || null,
  };
}

async function loadCharacter(loaders: Loaders, id: number | null) {
  if (id === null) return null;
  const character = await loaders.character.load(id);
  if (!character) return null;
  return { ...character, birthday: character.birthday?.toISOString() ?? null };
}

// The raw data records an attacker with an unknown hull as type 0, which no
// type row has: it is null, and never reaches the loader.
const shipTypeOf = (
  parent: { shipTypeId: number },
  _: unknown,
  context: any,
) =>
  parent.shipTypeId === 0 ? null : context.loaders.type.load(parent.shipTypeId);

const NO_KILLS = {
  killCount: 0,
  pilotCount: 0,
  iskLost: 0,
  firstKillAt: null,
  lastKillAt: null,
};

export const battleReportFields: BattleReportResolvers = {
  createdAt: (parent) => parent.createdAt.toISOString(),
  // The raw data holds one entry per saved range, in the same order.
  ranges: async (parent, _, context) => {
    const raw = await rawOf(parent, context);
    return parent.ranges.map((range, i) => ({
      ...range,
      stats: raw.ranges[i] ?? NO_KILLS,
    }));
  },
  summary: async (parent, _, context) => {
    const raw = await rawOf(parent, context);
    // Every page that shows a report asks for its summary: the moment to
    // bring the list's stored totals up to date with late killmails.
    await syncBattleReportStats(parent.id, parent.rangesHash, raw);
    return {
      killCount: raw.killCount,
      pilotCount: raw.pilots.length,
      iskLost: raw.units.reduce((sum, unit) => sum + unit.iskLost, 0),
      firstKillAt: raw.firstKillAt,
      lastKillAt: raw.lastKillAt,
    };
  },
  teams: async (parent, _, context) =>
    resolveTeams(parent.teams, await rawOf(parent, context)),
  canEdit: (parent, _, context) =>
    parent.creatorCharacterId !== null &&
    context.user?.characterId === parent.creatorCharacterId,
  creator: (parent, _, context) =>
    parent.creatorCharacterId === null
      ? null
      : context.loaders.userByCharacterId.load(parent.creatorCharacterId),
  units: async (parent, _, context) => (await rawOf(parent, context)).units,
  pilots: async (parent, _, context) => (await rawOf(parent, context)).pilots,
  ships: async (parent, _, context) => (await rawOf(parent, context)).ships,
  losses: async (parent, _, context) => (await rawOf(parent, context)).losses,
};

export const battleReportRangeFields: BattleReportRangeResolvers = {
  solarSystem: (parent, _, context) =>
    context.loaders.solarSystem.load(parent.systemId),
  start: (parent) => parent.start.toISOString(),
  end: (parent) => parent.end.toISOString(),
  killCount: (parent) => parent.stats.killCount,
  pilotCount: (parent) => parent.stats.pilotCount,
  iskLost: (parent) => parent.stats.iskLost,
  firstKillAt: (parent) => parent.stats.firstKillAt,
  lastKillAt: (parent) => parent.stats.lastKillAt,
};

/** A row of the form before saving; past the kill limit only the count. */
export const battleReportPreviewRangeFields: BattleReportPreviewRangeResolvers =
  {
    solarSystem: (parent, _, context) =>
      context.loaders.solarSystem.load(parent.systemId),
    start: (parent) => parent.start.toISOString(),
    end: (parent) => parent.end.toISOString(),
    killCount: (parent) => parent.killCount,
    pilotCount: (parent) => parent.stats?.pilotCount ?? null,
    iskLost: (parent) => parent.stats?.iskLost ?? null,
    firstKillAt: (parent) => parent.stats?.firstKillAt ?? null,
    lastKillAt: (parent) => parent.stats?.lastKillAt ?? null,
  };

export const battleReportUnitFields: BattleReportUnitResolvers = {
  alliance: (parent, _, context) =>
    loadAlliance(context.loaders, parent.allianceId),
  corporation: (parent, _, context) =>
    loadCorporation(context.loaders, parent.corporationId),
  character: (parent, _, context) =>
    loadCharacter(context.loaders, parent.characterId),
};

export const battleReportPilotFields: BattleReportPilotResolvers = {
  character: (parent, _, context) =>
    loadCharacter(context.loaders, parent.characterId),
  corporation: (parent, _, context) =>
    loadCorporation(context.loaders, parent.corporationId),
  alliance: (parent, _, context) =>
    loadAlliance(context.loaders, parent.allianceId),
};

export const battleReportPilotShipFields: BattleReportPilotShipResolvers = {
  shipType: shipTypeOf,
};

export const battleReportShipFields: BattleReportShipResolvers = {
  shipType: shipTypeOf,
};

export const battleReportLossFields: BattleReportLossResolvers = {
  character: (parent, _, context) =>
    loadCharacter(context.loaders, parent.characterId),
  corporation: (parent, _, context) =>
    loadCorporation(context.loaders, parent.corporationId),
  alliance: (parent, _, context) =>
    loadAlliance(context.loaders, parent.allianceId),
  shipType: async (parent, _, context) =>
    (await context.loaders.type.load(parent.shipTypeId)) ?? null,
  solarSystem: (parent, _, context) =>
    context.loaders.solarSystem.load(parent.systemId),
  // Raw data cached before the field existed lacks it until its TTL ends.
  attackerUnitKeys: (parent) => parent.attackerUnitKeys ?? [],
};

export const battleReportListFields: BattleReportListResolvers = {
  pageInfo: (parent) => ({
    currentPage: parent.currentPage,
    totalPages: parent.totalPages,
    totalCount: parent.totalCount,
    hasNextPage: parent.currentPage < parent.totalPages,
    hasPreviousPage: parent.currentPage > 1,
  }),
};

export const battleReportListItemFields: BattleReportListItemResolvers = {
  createdAt: (parent) => parent.createdAt.toISOString(),
  start: (parent) =>
    new Date(
      Math.min(...parent.ranges.map((r) => r.start.getTime())),
    ).toISOString(),
  end: (parent) =>
    new Date(
      Math.max(...parent.ranges.map((r) => r.end.getTime())),
    ).toISOString(),
  solarSystems: (parent, _, context) =>
    Promise.all(
      [...new Set(parent.ranges.map((r) => r.systemId))].map((id) =>
        context.loaders.solarSystem.load(id),
      ),
    ),
  teams: (parent) =>
    parent.teams.map((team) =>
      team.map((key) => teamUnitRef(key, parent.unitShips?.[key])),
    ),
};

export const battleReportUnitShipFields: BattleReportUnitShipResolvers = {
  shipType: shipTypeOf,
};

export const battleReportTeamUnitFields: BattleReportTeamUnitResolvers = {
  alliance: (parent, _, context) =>
    loadAlliance(context.loaders, parent.allianceId),
  corporation: (parent, _, context) =>
    loadCorporation(context.loaders, parent.corporationId),
  character: (parent, _, context) =>
    loadCharacter(context.loaders, parent.characterId),
};
