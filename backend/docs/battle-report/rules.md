# Battle Report: units, NPCs and team split

A Battle Report is a set of time ranges in solar systems. Everything on it is
computed from the killmails inside those ranges, except the saved `teams`:
which units fought on side A and which on side B. This page records the rules
that decide what a unit is, which killmails and pilots count, and how the two
teams are found.

The rules live in code in two places, and this page must change with them:

- the split algorithm: [`team-split.ts`](../../src/services/battle-report/team-split.ts)
- the unit and NPC rules, applied where the units and hostility edges are
  built (the raw-data query in `src/services/battle-report/`)

All times are UTC.

## Units

A unit is the thing that is assigned to a team.

| Pilot's situation                                              | Unit key           |
| -------------------------------------------------------------- | ------------------ |
| In an alliance                                                 | `alliance:{id}`    |
| No alliance, in a player corporation                           | `corporation:{id}` |
| No alliance, in an NPC corporation (ID 1,000,000 to 1,999,999) | `character:{id}`   |

A pilot in an NPC corporation gets a unit of their own. Otherwise unrelated
pilots who share a starter corporation would be pooled into one unit and
forced onto the same team.

A pilot is listed once in the pilot list, under their latest affiliation in the
set. Losses, damage and ship rows use the affiliation recorded on each
killmail, so one pilot can contribute to different units across a report.

## NPCs and structures

A victim or attacker with no `character_id` is an NPC or a structure. The
corporation tells which:

| Case                                            | Rule                                                                                                                                                                                                     |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Victim, no character, NPC corporation (a rat)   | The kill is not part of the report.                                                                                                                                                                      |
| Victim, no character, player corporation        | The kill counts (structure, deployable, fighter). The loss is written to the structure owner's unit (the alliance's unit when the owning corporation has one). There is no victim row in the pilot list. |
| Attacker, no character, NPC corporation (a rat) | Ignored.                                                                                                                                                                                                 |
| Attacker, no character, player corporation      | Its damage counts toward its unit's damage. It is not counted as a pilot and is not in the pilot list.                                                                                                   |

Citadel fights are a large part of what people build a report for, which is why
a structure loss is kept.

## Team split

The split runs once, when the report is created, and its result is saved as
`teams`. Opening a report runs it again with the saved teams as `fixed`, to
place units that did not exist at creation time. The saved record never
changes.

**Hostility edges.** For every kill, one edge joins the victim's unit to each
attacker's unit. The weight is the number of kills. Edges inside one unit
(friendly fire, awox) are ignored.

**Placement.** Units are visited by total participation (`size`), largest
first, ties by key ascending. The first goes to A. For each later unit,
`h(T)` is the sum of its edge weights to the units already in team `T`, and
`d = h(A) - h(B)`:

- `d > 0`: it fought A more, so it goes to B.
- `d < 0`: it goes to A.
- `d = 0` (no edges to either team): A if A is empty, otherwise the team with
  the smaller total `size`; if the totals are equal, A.

**Refinement.** At most 10 rounds. In each round every unit that is not fixed
is checked in the same order. A unit moves to the other team only when its
hostility to its own team is strictly greater than its hostility to the other
team, which lowers the hostility inside teams. Ties never flip, so a round
with no move ends the loop. This repairs a unit that the greedy order placed
wrongly before the units that explain it had been seen.

**Fixed units.** Units in `fixed` start in their saved team and are never
moved in any round. Only the others are placed and refined. A fixed key that
is no longer among the units is kept in the output; dropping stale saved
units is the caller's job, not the algorithm's.

**Determinism.** The same units and edges give the same teams in any input
order: the placement order has a total order, edge weights are summed, and
both output lists are sorted by key.
