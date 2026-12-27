# Kill-date prices - market history

## Overview

A killmail is valued at the prices of its UTC kill day, not at today's
prices. The source is the EVE Ref daily files
`https://data.everef.net/market-history/{yyyy}/market-history-{yyyy-mm-dd}.csv.bz2`.
Only Jita (region 10000002) and only `average` are read; the files are
never saved to disk. Design:
[kill-date prices spec](../../../docs/superpowers/specs/2026-12-01-kill-date-prices-design.md).

## The price rule

For a type on kill day D:

- price = min(last `average` on or before D, median of the averages in [D-30, D]);
- if the whole 31-day window is NULL, the newest value in [D-365, D-31];
  if there is none, 0;
- a capsule hull is 10000 ISK and a blueprint copy 0.01.

Until the days a kill needs are loaded, the killmail has
`values_settled = false` and its price is the first of these that has a
value: the same min over the window days that are loaded, the newest value
in [D-365, D-31], today's `market_prices.sell`, 0.

The rule lives in two SQL functions, `kill_date_prices` and
`market_history_needs` (migrations `20261226201332_kill_date_prices_history_fallback` and
`2026113022*` under `backend/prisma/migrations/`).
They are called by the Rust `killmail-value` crate, the Node
`helpers/calculate-killmail-values.ts` and the killmail page service
`services/killmail/unit-prices.service.ts`, so all three agree.

## Data

`market_history(type_id, date, average)` holds only the (day, type) pairs
killmails need. A NULL `average` means "no Jita row that day". A day whose
file returns 404 and is older than today - 3 gets NULL rows.

A day newer than that is never downloaded, even when the file exists. EVE
Ref keeps rewriting the last days' files while their history comes in: on
2026-12-01 the file for 2026-11-30 held 970 Jita rows, a finished day about
10,500. Loading it would store NULL for every type not listed yet, and the
day would never be asked for again.

## Pieces

| Script                                      | Role                                                                           |
| ------------------------------------------- | ------------------------------------------------------------------------------ |
| `yarn queue:market-history:rs`              | Publishes the days still needed to `everef_market_history_queue` (`YYYYMMDD`)  |
| `yarn worker:market-history:rs`             | Downloads a day's file and stores the needed rows                              |
| `yarn queue:backfill-values:rs --unsettled` | Queues killmails with `values_settled = false` (Node: `queue:backfill-values`) |
| `yarn worker:backfill-values:rs`            | Recomputes the values                                                          |

See also [backfill-values-guide.md](backfill-values-guide.md) and the
[prices guide](../guides/en/prices.md) for daily use, checks and troubleshooting.

## First load

1. Start both workers, `worker:market-history:rs` and `worker:backfill-values:rs`.
2. Run `yarn queue:market-history:rs` repeatedly until only the last ~3 days
   remain: EVE Ref publishes a day's file a few days late, so on a live system
   the most recent 1–3 days are always pending.
   Each run advances types with no market by one 30-day lookback slice, so
   pods and blueprint copies take about 12 runs to settle at 0. The first
   scan on live data found 2,951 days (2007-11-06 to 2026-11-29), as of
   2026-12-01.
3. Run `yarn queue:backfill-values:rs` over all killmails, which applies the
   new rule and the capsule value.

## Daily

```bash
yarn prices:kill-date:rs
```

This is `queue:market-history:rs && queue:backfill-values:rs --unsettled`,
with both workers running. On the server systemd runs the two steps as
separate timers, `killreport-queue-market-history` at 07:00 UTC and
`killreport-queue-backfill-values-unsettled` at 08:00 UTC, and the worker as
`killreport-worker-market-history`; see [systemd.md](../ops/systemd.md).

## Notes

- **The daily `&&` only orders the publishers.** `prices:kill-date:rs` waits
  for `queue:market-history:rs` to publish, not for the worker to load the
  days, so the backfill queue fills before the new day is in
  `market_history`. A kill whose last needed day was just published stays
  unsettled that night and settles the next one. Harmless: unsettled kills
  are recomputed every night and the loop converges. The systemd timers
  leave an hour between the two.
- **Run the first load once, not in parallel.** The market-history worker
  runs at the shared prefetch (25 with the defaults), so a first load issues
  up to ~25 parallel ~620 KB downloads from data.everef.net, a community
  service, and as many concurrent `market_history_needs(day)` queries
  queued on its 10-connection pool. That is acceptable for one run; do not
  start several first loads side by side.
- **A killmail without a victim row is never settled.** Its value cannot be
  computed, so `queue:backfill-values:rs --unsettled` re-queues it every
  night. None exist as of 2026-12-01.
