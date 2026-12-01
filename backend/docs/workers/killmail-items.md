# Killmail items: container contents

## Overview

ESI nests the contents of a container (or the fit of an assembled ship in a
hangar) in that item's own `items`, one level deep. Both killmail writers
store them in `killmail_items` with `parent_item_id` pointing at the
container's row, and count them in the killmail's value with their own
destroyed and dropped quantities. The killmail page lists them right under
their container. Design:
[container items spec](../../../docs/superpowers/specs/2026-12-01-killmail-container-items-design.md).

Killmails saved before this have their containers but not the contents.
`queue-killmail-items` and `worker-killmail-items` (Rust only) repair them
by fetching each one again from ESI.

## What can hold items

Checked against live data on 2026-12-01:

- a container: groups 12 Cargo Container, 340 Secure Cargo Container,
  448 Audit Log Secure Container, 649 Freight Container;
- an assembled ship (category 6) in the Ship Hangar (flag 90), the Fleet
  Hangar (155), a specialized ship hold (138-142) or the Frigate Escape Bay
  (179). Its contents carry real slot flags, so the fitting is built from
  top-level items only.

Loaded ammo is not nested: ESI sends it as a separate top-level item with
its weapon's flag.

## Repair

Start the worker, then queue:

```bash
yarn worker:killmail-items:rs
yarn queue:killmail-items:rs
```

| Script                          | Role                                                                                               |
| ------------------------------- | -------------------------------------------------------------------------------------------------- |
| `yarn queue:killmail-items:rs`  | Queues killmails with an item that can hold others and no content row (`esi_killmail_items_queue`) |
| `yarn worker:killmail-items:rs` | Fetches `/killmails/{id}/{hash}/` and rewrites the killmail's items and values in one transaction  |

The worker rewrites `killmail_items`, `killmails` values and
`killmail_filters.total_value`. Victim, attackers and the leaderboard
tables do not depend on items and are left alone. An ESI error (a 404 among
them) writes nothing and goes down the shared failure path.

About 4,400 killmails were candidates on 2026-12-01, 2,716 of them for a
ship in the Frigate Escape Bay.

## Notes

- **Empty containers come back.** A killmail whose containers were all
  empty has no content row after the repair either, so every run queues it
  again. They are few and the run is by hand.
- **Caches are not cleared.** Changed values appear once the Redis and
  response caches expire (at most a few hours), as with
  `worker-backfill-values`.
