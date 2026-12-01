# Capsule (Pod) Value Calculation

## Overview

A victim hull in a capsule group is valued at a flat **10,000 ISK**, as
zKillboard and EVE-KILL value it: a pod has no market price of its own, and
what a pod kill is worth lives in its implants, which are priced like any
other item. How the rest of a killmail is priced is in the
[prices guide](../guides/en/prices.md).

## The rule

The group decides, not type 670, so the Genolution pod counts as well
(`CAPSULE_GROUP_IDS`, group 29). One definition per language:

- Node: `hullUnitPrice` in [unit-price.ts](../../src/utils/unit-price.ts)
  (`CAPSULE_VALUE = 10000`), used by
  [calculate-killmail-values.ts](../../src/helpers/calculate-killmail-values.ts)
  and the killmail field resolvers in
  [fields.ts](../../src/resolvers/killmail/fields.ts).
- Rust: `CAPSULE_VALUE` in
  [killmail-value](../../../backend-rs/crates/killmail-value/src/lib.rs),
  used by every Rust worker that saves or recomputes a killmail.

The fixed price applies to the hull only. A capsule in the cargo, or a
dropped one, is an item and takes its kill-date price.

## Recomputing capsule killmails

```bash
# Every capsule killmail
yarn queue:backfill-values:rs -- --capsules-only

# At most 10,000 of them, newest first
yarn queue:backfill-values:rs -- --capsules-only --limit=10000

yarn worker:backfill-values:rs
```

The `--` is needed because a `:rs` script is `cargo run`; without it the flag
goes to cargo. The Node script takes it directly:
`yarn queue:backfill-values --capsules-only`. See
[backfill-values-guide.md](./backfill-values-guide.md).

## Example

| Item                  | Destroyed | Unit price     | Value              |
| --------------------- | --------- | -------------- | ------------------ |
| Capsule (hull)        | 1         | 10,000 ISK     | 10,000 ISK         |
| Mid-Grade Halo Alpha  | 1         | 5,000,000 ISK  | 5,000,000 ISK      |
| High-Grade Halo Alpha | 1         | 15,000,000 ISK | 15,000,000 ISK     |
| **Total**             |           |                | **20,010,000 ISK** |

- Empty pod: `destroyedValue = 10,000 ISK`.
- Dropped implants count in `droppedValue`, never in the hull's value.

## Checking

Capsule killmails still carrying the old 10 ISK hull:

```sql
SELECT km.killmail_id, km.total_value
FROM killmails km
JOIN victims v ON v.killmail_id = km.killmail_id
JOIN types t ON t.id = v.ship_type_id
WHERE t.group_id = 29 AND km.total_value < 10000;
```

Any row returned has not been recomputed since the rule changed: queue it
with `--capsules-only`.
