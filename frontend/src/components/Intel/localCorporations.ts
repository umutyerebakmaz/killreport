export interface LocalCorporation {
  id: number;
  name: string;
  count: number;
}

interface PilotOrganisation {
  corporation?: { id: number; name: string } | null;
  alliance?: { id: number } | null;
}

/**
 * Local's alliance groups carry only a pilot count; the corporations inside
 * each one come from the pilots themselves, largest first, the way the
 * killmail's "Involved Alliances and Corps" list nests them.
 */
export function corporationsByAlliance(
  pilots: PilotOrganisation[],
): Map<number, LocalCorporation[]> {
  const counts = new Map<number, Map<number, LocalCorporation>>();
  for (const { corporation, alliance } of pilots) {
    if (!corporation || !alliance) continue;
    const corps = counts.get(alliance.id) ?? new Map();
    const corp = corps.get(corporation.id) ?? { ...corporation, count: 0 };
    corp.count += 1;
    corps.set(corporation.id, corp);
    counts.set(alliance.id, corps);
  }
  return new Map(
    [...counts].map(([allianceId, corps]) => [
      allianceId,
      [...corps.values()].sort((a, b) => b.count - a.count),
    ]),
  );
}
