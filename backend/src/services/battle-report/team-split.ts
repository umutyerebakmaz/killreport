/** Teams as unit keys; index 0 is team A, 1 team B, and so on. */
export type Teams = string[][];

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
/** Teams the automatic split makes when no saved teams are given. */
const DEFAULT_TEAM_COUNT = 2;

const byKey = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);

/**
 * Splits units into teams from who shot whom. Pure and deterministic: the
 * result does not depend on the order of `units` or `edges`. Without `fixed`
 * it makes two teams; with it, as many teams as `fixed` has, and units in
 * `fixed` stay where they are while only the others are placed and refined.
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

  const teams: Set<string>[] = fixed
    ? fixed.map((team) => new Set(team))
    : Array.from({ length: DEFAULT_TEAM_COUNT }, () => new Set<string>());
  const pinned = new Set(teams.flatMap((team) => [...team]));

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
  /** The team the unit fought least; ties by smaller size, then lower index. */
  const leastHostile = (key: string, bySize: boolean) => {
    let best = 0;
    let bestHostility = hostility(key, teams[0]);
    let bestSize = bySize ? sizeTotal(teams[0]) : 0;
    for (let i = 1; i < teams.length; i++) {
      const h = hostility(key, teams[i]);
      const size = bySize ? sizeTotal(teams[i]) : 0;
      if (h < bestHostility || (h === bestHostility && size < bestSize)) {
        best = i;
        bestHostility = h;
        bestSize = size;
      }
    }
    return best;
  };

  const order = [...new Set(units.map((u) => u.key))]
    .filter((key) => !pinned.has(key))
    .sort((x, y) => sizeOf(y) - sizeOf(x) || byKey(x, y));

  for (const key of order) teams[leastHostile(key, true)].add(key);

  for (let round = 0; round < MAX_REFINEMENT_ROUNDS; round++) {
    let moved = false;
    for (const key of order) {
      const own = teams.findIndex((team) => team.has(key));
      const best = leastHostile(key, false);
      if (hostility(key, teams[best]) < hostility(key, teams[own])) {
        teams[own].delete(key);
        teams[best].add(key);
        moved = true;
      }
    }
    if (!moved) break;
  }

  return teams.map((team) => [...team].sort(byKey));
}
