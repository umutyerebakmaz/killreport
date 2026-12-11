import type { Teams } from './team-split';

export const MIN_TEAMS = 2;
export const MAX_TEAMS = 4;

const UNIT_KEY = /^(alliance|corporation|character):[1-9]\d*$/;

/**
 * Why a set of teams cannot be saved, or null when it can: two to four
 * teams, none empty, each unit key well formed and on one team only (see
 * docs/battle-report/rules.md). A key the report's data does not hold today
 * is allowed; reading keeps saved keys the same way.
 */
export function teamsProblem(teams: Teams): string | null {
  if (teams.length < MIN_TEAMS || teams.length > MAX_TEAMS)
    return `A report has ${MIN_TEAMS} to ${MAX_TEAMS} teams, not ${teams.length}`;
  const seen = new Set<string>();
  for (const [index, team] of teams.entries()) {
    if (team.length === 0)
      return `Team ${String.fromCharCode(65 + index)} is empty`;
    for (const key of team) {
      if (!UNIT_KEY.test(key)) return `Not a unit key: ${key}`;
      if (seen.has(key)) return `${key} is on more than one team`;
      seen.add(key);
    }
  }
  return null;
}
