export interface Teams {
  a: string[];
  b: string[];
}

export interface HostilityEdge {
  a: string;
  b: string;
  weight: number;
}

export interface SplitUnit {
  key: string;
  size: number;
}

const MAX_REFINEMENT_ROUNDS = 10;

const byKey = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);

/**
 * Splits units into two teams from who shot whom. Pure and deterministic:
 * the result does not depend on the order of `units` or `edges`. Units in
 * `fixed` stay where they are; only the others are placed and refined.
 */
export function splitTeams(
  units: SplitUnit[],
  edges: HostilityEdge[],
  fixed?: Teams,
): Teams {
  const adjacency = new Map<string, Map<string, number>>();
  const addWeight = (from: string, to: string, weight: number) => {
    const row = adjacency.get(from) ?? new Map<string, number>();
    row.set(to, (row.get(to) ?? 0) + weight);
    adjacency.set(from, row);
  };
  for (const { a, b, weight } of edges) {
    if (a === b) continue;
    addWeight(a, b, weight);
    addWeight(b, a, weight);
  }

  const sizes = new Map(units.map((u) => [u.key, u.size]));
  const sizeOf = (key: string) => sizes.get(key) ?? 0;

  const teamA = new Set(fixed?.a ?? []);
  const teamB = new Set(fixed?.b ?? []);
  const pinned = new Set([...teamA, ...teamB]);

  const hostility = (key: string, team: Set<string>) => {
    const row = adjacency.get(key);
    if (!row) return 0;
    let total = 0;
    for (const member of team) {
      if (member !== key) total += row.get(member) ?? 0;
    }
    return total;
  };
  const sizeTotal = (team: Set<string>) => {
    let total = 0;
    for (const key of team) total += sizeOf(key);
    return total;
  };

  const order = [...new Set(units.map((u) => u.key))]
    .filter((key) => !pinned.has(key))
    .sort((x, y) => sizeOf(y) - sizeOf(x) || byKey(x, y));

  for (const key of order) {
    const d = hostility(key, teamA) - hostility(key, teamB);
    let toA: boolean;
    if (d > 0) toA = false;
    else if (d < 0) toA = true;
    else toA = teamA.size === 0 || sizeTotal(teamA) <= sizeTotal(teamB);
    (toA ? teamA : teamB).add(key);
  }

  for (let round = 0; round < MAX_REFINEMENT_ROUNDS; round++) {
    let moved = false;
    for (const key of order) {
      const [own, other] = teamA.has(key) ? [teamA, teamB] : [teamB, teamA];
      if (hostility(key, own) > hostility(key, other)) {
        own.delete(key);
        other.add(key);
        moved = true;
      }
    }
    if (!moved) break;
  }

  return { a: [...teamA].sort(byKey), b: [...teamB].sort(byKey) };
}
