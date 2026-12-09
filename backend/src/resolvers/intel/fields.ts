import {
  IntelDscanResolvers,
  IntelLocalGroupResolvers,
  IntelPilotResolvers,
  IntelShipResolvers,
  IntelShipUseResolvers,
  IntelTypeCountResolvers,
} from '@generated-types';

/*
 * The intel services keep every name as an ID; these load them through the
 * request's DataLoaders. Corporation and alliance rows carry a Date that the
 * GraphQL types expose as a string, the same conversion character/fields.ts
 * does.
 */

type Loaders = {
  corporation: { load(id: number): Promise<any> };
  alliance: { load(id: number): Promise<any> };
};

async function loadCorporation(loaders: Loaders, id: number | null) {
  if (id === null) return null;
  const corporation = await loaders.corporation.load(id);
  if (!corporation) return null;
  return {
    ...corporation,
    date_founded: corporation.date_founded?.toISOString() || null,
  };
}

async function loadAlliance(loaders: Loaders, id: number | null) {
  if (id === null) return null;
  const alliance = await loaders.alliance.load(id);
  if (!alliance) return null;
  return { ...alliance, date_founded: alliance.date_founded.toISOString() };
}

const typeOf = (parent: { typeId: number }, _: unknown, context: any) =>
  context.loaders.type.load(parent.typeId);

export const intelDscanFields: IntelDscanResolvers = {
  solarSystem: (parent, _, context) =>
    parent.solarSystemId === null
      ? null
      : context.loaders.solarSystem.load(parent.solarSystemId),
};

export const intelShipFields: IntelShipResolvers = { type: typeOf };
export const intelTypeCountFields: IntelTypeCountResolvers = { type: typeOf };
export const intelShipUseFields: IntelShipUseResolvers = { type: typeOf };

export const intelLocalGroupFields: IntelLocalGroupResolvers = {
  alliance: (parent, _, context) =>
    loadAlliance(context.loaders, parent.allianceId),
  corporation: (parent, _, context) =>
    loadCorporation(context.loaders, parent.corporationId),
};

export const intelPilotFields: IntelPilotResolvers = {
  character: (parent, _, context) =>
    parent.characterId === null
      ? null
      : context.loaders.character.load(parent.characterId),
  corporation: (parent, _, context) =>
    loadCorporation(context.loaders, parent.corporationId),
  alliance: (parent, _, context) =>
    loadAlliance(context.loaders, parent.allianceId),
  // IntelShipUse.type is non-null: a hull the entity scan has not fetched yet
  // would otherwise null every pilot and with them the whole Local half. The
  // type loader caches, so IntelShipUse.type reads the same rows again free.
  topShips: async (parent, _, context) => {
    const types = await Promise.all(
      parent.topShips.map((ship) => context.loaders.type.load(ship.typeId)),
    );
    return parent.topShips.filter((_ship, i) => types[i] != null);
  },
  // Reports shared before flag counts existed have none stored.
  flagCounts: (parent) => parent.flagCounts ?? [],
  // A type Killreport does not know has no page to show; leave it out.
  dscanShips: async (parent, _, context) =>
    (
      await Promise.all(
        parent.dscanShipTypeIds.map((id) => context.loaders.type.load(id)),
      )
    ).filter((type) => type != null),
};
