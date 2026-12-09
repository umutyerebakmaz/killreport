# Intel Report: pilot flags

A flag is a short badge on a Local pilot that says what the pilot is likely to
bring to a fight. Every flag is read from the pilot's own killmails, as victim
or attacker, inside a window ending at the moment of the analysis. Nothing is
inferred from names, corporations or third-party data.

The rules live in code in two places, and this page must change with them:

- the IDs and windows: [`constants.ts`](../../src/services/intel/constants.ts)
- the SQL that applies them: [`intel-pilot-stats.service.ts`](../../src/services/intel/intel-pilot-stats.service.ts)

Badge colours are in `FLAG_STYLE` in
[`IntelLocalPanel.tsx`](../../../frontend/src/components/Intel/IntelLocalPanel.tsx).

## The flags

| Flag        | Window  | Rule                                                                                                                                                                                                                                                  | Badge                    |
| ----------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `FC`        | 30 days | Flew a ship of group 1972, Flag Cruiser (the Monitor). The Monitor has no use but commanding a fleet, so it is the one strong FC signal a killmail carries.                                                                                           | Solid orange             |
| `LINKS`     | 30 days | Flew a ship of group 540 (Command Ship) or 1534 (Command Destroyer), the ships that run links (command bursts). An FC often flies one, but so does a links alt, so this is a separate, weaker flag than `FC`.                                         | Pink outline             |
| `CAPITAL`   | 30 days | Flew a ship of a capital group: Titan, Dreadnought, Carrier, Supercarrier, Capital Industrial Ship, Jump Freighter, Force Auxiliary, Lancer Dreadnought, Command Carrier.                                                                             | Orange                   |
| `BLACK_OPS` | 30 days | Flew a ship of group 898, Black Ops.                                                                                                                                                                                                                  | Black ground, faint edge |
| `LOGISTICS` | 30 days | Flew a ship of group 832 (Logistics), 1527 (Logistics Frigate) or 1538 (Force Auxiliary), or one of the T1 logistics hulls, which sit in the plain Frigate and Cruiser groups: Bantam, Inquisitor, Navitas, Burst, Osprey, Augoror, Scythe, Exequror. | EVE green                |
| `CYNO`      | 30 days | Lost a ship carrying a Cynosural Field Generator I, a Covert Cynosural Field Generator I or an Industrial Cynosural Field Generator.                                                                                                                  | Bright accent cyan       |

A pilot can carry several flags; FC adds to the others, never replaces them.
Badges show in alphabetical order. Hovering one shows how often it was seen:
ships of its kind flown, or for `CYNO` losses with a cyno. In the Threat
sort, flagged pilots come above unflagged ones.

The same badges show on a killmail page under the victim, from the
`characterFlags` query: the pilot as of today, not as of the kill. The
service caches them in Redis for five minutes.

## Known gaps

- `CYNO` counts a generator anywhere in the lost ship, cargo included, not only
  a fitted one.
- `CAPITAL` and `LOGISTICS` both fire for a Force Auxiliary pilot. That is
  deliberate: a FAX is both.
- A pilot seen only on killmails older than the window carries no flag, however
  often they flew the ship before.

## Adding a flag

1. Add the IDs and, if it differs from 30 days, the window to `constants.ts`.
2. Add one `BOOL_OR(...) AS is_<flag>` column to the `totals` CTE and push the
   flag in `toStats`, with a test in `intel-pilot-stats.service.spec.ts`.
3. Add the value to `IntelPilotFlag` in `schemas/Intel.graphql` and to the type
   in `services/intel/types.ts`, then run backend and frontend codegen.
4. Give it a colour in `FLAG_STYLE`, then add a row to the table above.
