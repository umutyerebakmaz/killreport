# Intel Report: pilot flags

A flag is a short badge on a Local pilot that says what the pilot is likely to
bring to a fight. Every flag is read from the pilot's own killmails, as victim
or attacker, inside the last 90 days, ending at the moment of the analysis. The statistics
beside the badges (kills, losses, ISK, solo ratio, last activity, ships) cover
30 days. Nothing is
inferred from names, corporations or third-party data.

The rules live in code in two places, and this page must change with them:

- the IDs and windows: [`constants.ts`](../../src/services/intel/constants.ts)
- the SQL that applies them: [`intel-pilot-stats.service.ts`](../../src/services/intel/intel-pilot-stats.service.ts)

Badge colours are in `FLAG_STYLE` in
[`PilotFlagBadges.tsx`](../../../frontend/src/components/PilotFlagBadges/PilotFlagBadges.tsx).

## The flags

| Flag        | Window  | Rule                                                                                                                                                                                                                                                  | Badge                    |
| ----------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `FC`        | 90 days | Flew a ship of group 1972, Flag Cruiser (the Monitor). The Monitor has no use but commanding a fleet, so it is the one strong FC signal a killmail carries.                                                                                           | Solid orange             |
| `LINKS`     | 90 days | Flew a ship of group 540 (Command Ship) or 1534 (Command Destroyer), the ships that run links (command bursts). An FC often flies one, but so does a links alt, so this is a separate, weaker flag than `FC`.                                         | Pink outline             |
| `TITAN`     | 90 days | Flew a ship of group 30, Titan.                                                                                                                                                                                                                       | Solid red                |
| `SUPER`     | 90 days | Flew a ship of group 659, Supercarrier.                                                                                                                                                                                                               | Red outline              |
| `CAPITAL`   | 90 days | Flew a ship of a capital group other than the two above: Dreadnought, Carrier, Capital Industrial Ship, Jump Freighter, Force Auxiliary, Lancer Dreadnought, Command Carrier.                                                                         | Orange                   |
| `BLACK_OPS` | 90 days | Flew a ship of group 898, Black Ops.                                                                                                                                                                                                                  | Black ground, faint edge |
| `LOGISTICS` | 90 days | Flew a ship of group 832 (Logistics), 1527 (Logistics Frigate) or 1538 (Force Auxiliary), or one of the T1 logistics hulls, which sit in the plain Frigate and Cruiser groups: Bantam, Inquisitor, Navitas, Burst, Osprey, Augoror, Scythe, Exequror. | EVE green                |
| `CYNO`      | 90 days | Lost a ship carrying a Cynosural Field Generator I, a Covert Cynosural Field Generator I or an Industrial Cynosural Field Generator.                                                                                                                  | Bright accent cyan       |
| `AWOX`      | 90 days | Landed the final blow on the ship of another pilot of the same corporation. NPC corporations (ID below 2,000,000), capsules, shuttles and corvettes do not count, nor does anything that is not a ship (deployables, structures).                     | Yellow                   |
| `GANKER`    | 90 days | Lost a ship in highsec (security 0.45 or more) with CONCORD (corporation 1000125) among the attackers.                                                                                                                                                | Purple                   |

A pilot can carry several flags; FC adds to the others, never replaces them.
Badges show in alphabetical order. Hovering one shows how often it was seen:
ships of its kind flown, or for `CYNO` losses with a cyno, for `AWOX` such
kills and for `GANKER` such losses. In the Threat sort, flagged pilots come
above unflagged ones.

The same badges show on the character page's header and on a killmail page
under the victim, from the `characterFlags` query: the pilot as of today, not
as of the kill. The service caches them in Redis for five minutes.

## Known gaps

- `CYNO` counts a generator anywhere in the lost ship, cargo included, not only
  a fitted one.
- `AWOX` cannot know intent: a duel or a test inside the corporation counts.
- `GANKER` also marks a pilot who lost a ship to CONCORD by mistake; the count
  helps tell the two apart.
- A report shared before the window grew keeps its old, 30-day badges, though
  the hover line says 90 days. Shared reports live a week at most.
- `CAPITAL` and `LOGISTICS` both fire for a Force Auxiliary pilot. That is
  deliberate: a FAX is both.
- A pilot seen only on killmails older than the window carries no flag, however
  often they flew the ship before.

## Adding a flag

1. Add the IDs and, if it differs from 90 days, the window to `constants.ts`.
2. Add one `COUNT(*) FILTER (...) AS <flag>_count` column to the `totals` CTE, or
   a CTE of its own when the rule needs a join, and list the flag in `toStats`, with a test in `intel-pilot-stats.service.spec.ts`.
3. Add the value to `IntelPilotFlag` in `schemas/Intel.graphql` and to the type
   in `services/intel/types.ts`, then run backend and frontend codegen.
4. Give it a colour in `FLAG_STYLE` and a hint in `FLAG_HINT`, then add a row to the table above.
