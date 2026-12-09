import prisma from '@services/prisma';
import type { DscanLine } from '@utils/intel-parser';
import {
  CAPITAL_GROUP_IDS,
  CELESTIAL_CATEGORY_IDS,
  SHIP_CATEGORY_ID,
  STRUCTURE_CATEGORY_IDS,
} from './constants';
import type {
  IntelDscanResult,
  IntelShip,
  IntelShipGroup,
  IntelTypeCount,
} from './types';

interface TypeRow {
  type_id: number;
  group_id: number;
  group_name: string;
  category_id: number;
}

interface CelestialRow {
  name: string;
  solar_system_id: number;
}

/** Off-grid ships (no distance) sort after every on-grid one. */
const byDistance = (a: IntelShip, b: IntelShip) =>
  (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity);

class TypeCounter {
  private readonly counts = new Map<number, IntelTypeCount>();

  add(typeId: number, onGrid: boolean, pilot: string | null) {
    let entry = this.counts.get(typeId);
    if (!entry) {
      entry = { typeId, count: 0, onGrid: 0, possiblePilots: [] };
      this.counts.set(typeId, entry);
    }
    entry.count++;
    if (onGrid) entry.onGrid++;
    if (pilot !== null && !entry.possiblePilots.includes(pilot)) {
      entry.possiblePilots.push(pilot);
    }
  }

  sorted(): IntelTypeCount[] {
    return [...this.counts.values()].sort(
      (a, b) => b.count - a.count || a.typeId - b.typeId,
    );
  }
}

async function loadTypes(typeIds: number[]): Promise<Map<number, TypeRow>> {
  const rows = await prisma.$queryRaw<TypeRow[]>`
    SELECT t.id AS type_id, g.id AS group_id, g.name AS group_name, g.category_id
    FROM types t
    JOIN item_groups g ON g.id = t.group_id
    WHERE t.id = ANY(${typeIds}::int[])
  `;
  return new Map(rows.map((row) => [row.type_id, row]));
}

/**
 * Celestial names (`Jita IV`) are unique enough to vote for a system. A
 * stargate name repeats across systems, so every match is one vote and the
 * system with the most wins; a tie goes to the lower ID.
 */
async function detectSystem(names: string[]): Promise<number | null> {
  if (names.length === 0) return null;
  const distinct = [...new Set(names)];
  const rows = await prisma.$queryRaw<CelestialRow[]>`
    SELECT name, solar_system_id FROM planets WHERE name = ANY(${distinct}::text[])
    UNION ALL
    SELECT name, solar_system_id FROM stars WHERE name = ANY(${distinct}::text[])
    UNION ALL
    SELECT name, solar_system_id FROM stations WHERE name = ANY(${distinct}::text[])
    UNION ALL
    SELECT name, solar_system_id FROM stargates WHERE name = ANY(${distinct}::text[])
  `;

  const systemsByName = new Map<string, number[]>();
  for (const row of rows) {
    systemsByName.set(row.name, [
      ...(systemsByName.get(row.name) ?? []),
      row.solar_system_id,
    ]);
  }

  const votes = new Map<number, number>();
  for (const name of names) {
    for (const systemId of systemsByName.get(name) ?? []) {
      votes.set(systemId, (votes.get(systemId) ?? 0) + 1);
    }
  }

  let best: number | null = null;
  for (const [systemId, count] of votes) {
    const bestCount = best === null ? 0 : votes.get(best)!;
    if (count > bestCount || (count === bestCount && systemId < best!)) {
      best = systemId;
    }
  }
  return best;
}

/**
 * Counts a D-scan against `types` and `item_groups`. Celestials are left out
 * of every count and used only to find the system. `pilots` is
 * `matchShipPilots`'s result, one entry per line.
 */
export async function analyzeDscan(
  lines: DscanLine[],
  pilots: (string | null)[],
): Promise<IntelDscanResult> {
  const types =
    lines.length === 0
      ? new Map<number, TypeRow>()
      : await loadTypes([...new Set(lines.map((l) => l.typeId))]);

  let onGrid = 0;
  let offGrid = 0;
  let otherCount = 0;
  let unknownTypeCount = 0;
  let structureCount = 0;
  const capitals: IntelShip[] = [];
  const groups = new Map<
    number,
    { groupName: string; count: number; types: TypeCounter }
  >();
  const structures = new TypeCounter();
  const celestialNames: string[] = [];

  lines.forEach((line, i) => {
    const type = types.get(line.typeId);
    if (!type) {
      unknownTypeCount++;
      return;
    }
    if (CELESTIAL_CATEGORY_IDS.includes(type.category_id)) {
      if (line.name !== null) celestialNames.push(line.name);
      return;
    }

    const isOnGrid = line.distanceMeters !== null;
    if (isOnGrid) onGrid++;
    else offGrid++;
    const pilot = pilots[i] ?? null;

    if (type.category_id === SHIP_CATEGORY_ID) {
      let group = groups.get(type.group_id);
      if (!group) {
        group = {
          groupName: type.group_name,
          count: 0,
          types: new TypeCounter(),
        };
        groups.set(type.group_id, group);
      }
      group.count++;
      group.types.add(line.typeId, isOnGrid, pilot);
      if (CAPITAL_GROUP_IDS.includes(type.group_id)) {
        capitals.push({
          typeId: line.typeId,
          distanceMeters: line.distanceMeters,
          possiblePilot: pilot,
        });
      }
    } else if (STRUCTURE_CATEGORY_IDS.includes(type.category_id)) {
      structureCount++;
      structures.add(line.typeId, isOnGrid, pilot);
    } else {
      otherCount++;
    }
  });

  const shipGroups: IntelShipGroup[] = [...groups.entries()]
    .map(([groupId, group]) => ({
      groupId,
      groupName: group.groupName,
      count: group.count,
      types: group.types.sorted(),
    }))
    .sort(
      (a, b) => b.count - a.count || a.groupName.localeCompare(b.groupName),
    );

  return {
    total: onGrid + offGrid,
    onGrid,
    offGrid,
    shipCount: shipGroups.reduce((sum, group) => sum + group.count, 0),
    capitalCount: capitals.length,
    structureCount,
    otherCount,
    unknownTypeCount,
    solarSystemId: await detectSystem(celestialNames),
    capitals: capitals.sort(byDistance),
    shipGroups,
    structures: structures.sorted(),
  };
}
