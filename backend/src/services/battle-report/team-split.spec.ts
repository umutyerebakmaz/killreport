import { describe, expect, it } from 'vitest';
import { HostilityEdge, splitTeams } from './team-split';

const unit = (key: string, size: number) => ({ key, size });
const edge = (a: string, b: string, weight = 1): HostilityEdge => ({
  a,
  b,
  weight,
});

describe('splitTeams', () => {
  it('separates two alliances that shoot each other', () => {
    const teams = splitTeams(
      [unit('alliance:1', 10), unit('alliance:2', 8)],
      [edge('alliance:1', 'alliance:2', 5)],
    );

    expect(teams).toEqual({ a: ['alliance:1'], b: ['alliance:2'] });
  });

  it('puts allies who share targets together', () => {
    const teams = splitTeams(
      [unit('z', 10), unit('x', 5), unit('y', 4)],
      [edge('x', 'z'), edge('y', 'z')],
    );

    expect(teams).toEqual({ a: ['z'], b: ['x', 'y'] });
  });

  it('third party joins the side it fought less', () => {
    const teams = splitTeams(
      [unit('a1', 10), unit('b1', 9), unit('c', 5)],
      [edge('a1', 'b1', 8), edge('c', 'a1', 1), edge('c', 'b1', 5)],
    );

    expect(teams).toEqual({ a: ['a1', 'c'], b: ['b1'] });
  });

  it('ignores self edges', () => {
    const teams = splitTeams(
      [unit('x', 10), unit('y', 8)],
      [edge('x', 'x', 100), edge('y', 'y', 100), edge('x', 'y', 1)],
    );

    expect(teams).toEqual({ a: ['x'], b: ['y'] });
  });

  it('units without edges go to the smaller team', () => {
    const teams = splitTeams(
      [unit('u2', 2), unit('u5', 5), unit('u3', 3), unit('u4', 4)],
      [],
    );

    expect(teams).toEqual({ a: ['u2', 'u5'], b: ['u3', 'u4'] });
  });

  it('refinement fixes a greedy mistake', () => {
    // Greedy places p in A, q in B (no edge between them), then r in A
    // because it fought q more. p and r end up together although they fought.
    // Moving p to B leaves r alone against both.
    const teams = splitTeams(
      [unit('p', 10), unit('q', 9), unit('r', 8)],
      [edge('p', 'r', 1), edge('q', 'r', 2)],
    );

    expect(teams).toEqual({ a: ['r'], b: ['p', 'q'] });
  });

  it('keeps fixed units in place and only places new ones', () => {
    const teams = splitTeams(
      [unit('x', 10), unit('y', 9), unit('z', 3)],
      [edge('x', 'y', 9), edge('z', 'x', 4)],
      { a: ['x', 'y'], b: [] },
    );

    expect(teams).toEqual({ a: ['x', 'y'], b: ['z'] });
  });

  it('keeps a fixed key that is no longer among the units', () => {
    const teams = splitTeams([unit('new', 3)], [edge('new', 'gone', 2)], {
      a: ['gone'],
      b: ['other'],
    });

    expect(teams).toEqual({ a: ['gone'], b: ['new', 'other'] });
  });

  it('is deterministic', () => {
    const units = [
      unit('a', 5),
      unit('b', 5),
      unit('c', 5),
      unit('d', 3),
      unit('e', 3),
    ];
    const edges = [
      edge('a', 'b', 2),
      edge('b', 'c', 2),
      edge('c', 'd', 1),
      edge('d', 'e', 1),
      edge('e', 'a', 1),
    ];

    const first = splitTeams(units, edges);
    const shuffled = splitTeams(
      [units[3], units[0], units[4], units[2], units[1]],
      [edges[4], edges[2], edges[0], edges[3], edges[1]].map((e) => ({
        a: e.b,
        b: e.a,
        weight: e.weight,
      })),
    );

    expect(shuffled).toEqual(first);
  });
});
