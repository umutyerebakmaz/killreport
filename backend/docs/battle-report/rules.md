# Battle Report: units, NPCs and team split

A Battle Report is a set of time ranges in solar systems. Everything on it is
computed from the killmails inside those ranges, except the saved `teams`:
which units fought on which side, two to four teams (A, B, C, D). This page
records the rules that decide what a unit is, which killmails and pilots count,
and how the teams are found.

The rules live in code in two places, and this page must change with them:

- the split algorithm: [`team-split.ts`](../../src/services/battle-report/team-split.ts)
- the unit and NPC rules, applied where the units and hostility edges are
  built (the raw-data query in `src/services/battle-report/`)

All times are UTC.

## Time ranges

A killmail is in a range when `start <= killmail_time < end`. The form picks
minutes and includes the end minute whole: an end of 22:53 is sent as
`22:53:59.999Z`, so a kill at 22:53:43 is in the report. Reports saved before
2026-12-22 keep their `22:53:00` end until their ranges are saved again.

Ranges are listed in the order they were added; overlapping ranges in one
system merge into the place of the first of them. Reports saved before
2026-12-22 were stored ordered by system ID, and stay so.
The 24-hour limit leaves room for the whole end minute.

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

The split makes two teams. Its result is saved as `teams`: a list of teams,
each a list of unit keys, index 0 being team A. It runs when a report is
created, Create new BR included, and the report's creator can then rearrange
the saved teams, two to four of them. Update saves the creator's teams with
the new ranges: units the new ranges bring are placed, units no longer in the
fight drop out, and the split runs anew only when fewer than two teams would
be left. Opening a report runs the split with the saved teams as `fixed`, with
as many teams as were saved, to place units that did not exist when they were
saved. Reading never changes the saved record.

**Hostility edges.** For every kill, one edge joins the victim's unit to each
attacker's unit. The weight is the number of kills. Edges inside one unit
(friendly fire, awox) are ignored.

**Placement.** Units are visited by total participation (`size`), largest
first, ties by key ascending. For each unit, `h(T)` is the sum of its edge
weights to the units already in team `T`. The unit goes to the team with
the smallest `h`: the one it fought least. Among teams with the same
smallest `h`, it goes to the one with the smaller total `size` (an empty
team's is 0); if those are equal too, to the one with the lower index.

With two teams this is the rule the split always had: a unit that fought A
more goes to B and the other way round, and a unit with no edges to either
goes to A when A is empty, otherwise to the smaller team, A on a tie.

**Refinement.** At most 10 rounds. In each round every unit that is not fixed
is checked in the same order. A unit moves only when another team's hostility
is strictly smaller than its own team's; it moves to the team with the
smallest hostility, the lower index on a tie. This lowers the hostility
inside teams. Ties never move a unit, so a round with no move ends the loop.
This repairs a unit that the greedy order placed wrongly before the units
that explain it had been seen.

**Fixed units.** Units in `fixed` start in their saved team and are never
moved in any round. Only the others are placed and refined. A fixed key that
is no longer among the units is kept in the output, and an empty fixed team
stays in place; dropping stale saved units is the caller's job, not the
algorithm's.

**Determinism.** The same units and edges give the same teams in any input
order: the placement order has a total order, edge weights are summed, and
every output team is sorted by key.
