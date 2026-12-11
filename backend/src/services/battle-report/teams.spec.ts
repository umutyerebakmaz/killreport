import { describe, expect, it } from 'vitest';
import { teamsProblem } from './teams';

describe('teamsProblem', () => {
  it('accepts two to four teams of valid unit keys', () => {
    expect(teamsProblem([['alliance:1'], ['corporation:2']])).toBeNull();
    expect(
      teamsProblem([
        ['alliance:1'],
        ['alliance:2'],
        ['character:3'],
        ['corporation:4'],
      ]),
    ).toBeNull();
  });

  it('rejects fewer than two or more than four teams', () => {
    expect(teamsProblem([['alliance:1']])).toMatch(/2 to 4 teams/);
    expect(
      teamsProblem([
        ['alliance:1'],
        ['alliance:2'],
        ['alliance:3'],
        ['alliance:4'],
        ['alliance:5'],
      ]),
    ).toMatch(/2 to 4 teams/);
  });

  it('rejects an empty team', () => {
    expect(teamsProblem([['alliance:1'], []])).toMatch(/empty/);
  });

  it('rejects a unit on more than one team', () => {
    expect(teamsProblem([['alliance:1'], ['alliance:1']])).toMatch(
      /more than one team/,
    );
  });

  it('rejects a malformed unit key', () => {
    expect(teamsProblem([['foo:1'], ['alliance:2']])).toMatch(/unit key/);
    expect(teamsProblem([['alliance:abc'], ['alliance:2']])).toMatch(
      /unit key/,
    );
    expect(teamsProblem([['alliance:0'], ['alliance:2']])).toMatch(/unit key/);
  });
});
