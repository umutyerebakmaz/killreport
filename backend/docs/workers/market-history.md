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

Until the days a kill needs are loaded, its price is today's
`market_prices.sell` and the killmail has `values_settled = false`.

The rule lives in two SQL functions, `kill_date_prices` and
`market_history_needs` (migrations `backend/prisma/migrations/2026113022*`).
They are called by the Rust `killmail-value` crate, the Node
`helpers/calculate-killmail-values.ts` and the killmail page service
`services/killmail/unit-prices.service.ts`, so all three agree.

## Data

`market_history(type_id, date, average)` holds only the (day, type) pairs
killmails need. A NULL `average` means "no Jita row that day". A day whose
file returns 404 and is older than today - 3 gets NULL rows.

## Pieces

| Script                                      | Role                                                                           |
| ------------------------------------------- | ------------------------------------------------------------------------------ |
| `yarn queue:market-history:rs`              | Publishes the days still needed to `everef_market_history_queue` (`YYYYMMDD`)  |
| `yarn worker:market-history:rs`             | Downloads a day's file and stores the needed rows                              |
| `yarn queue:backfill-values:rs --unsettled` | Queues killmails with `values_settled = false` (Node: `queue:backfill-values`) |
| `yarn worker:backfill-values:rs`            | Recomputes the values                                                          |

See also [backfill-values-guide.md](backfill-values-guide.md).

## First load

1. Start both workers, `worker:market-history:rs` and `worker:backfill-values:rs`.
2. Run `yarn queue:market-history:rs` repeatedly until it reports no days.
   Each run advances types with no market by one 30-day lookback slice, so
   pods and blueprint copies take about 12 runs to settle at 0. The first
   scan on live data found 2,951 days (2007-11-06 to 2026-11-29).
3. Run `yarn queue:backfill-values:rs` over all killmails, which applies the
   new rule and the capsule value.

## Daily

```bash
yarn prices:kill-date:rs
```

This is `queue:market-history:rs && queue:backfill-values:rs --unsettled`,
with both workers running. It is not scheduled yet: no systemd unit exists
for it, because every unit still runs the Node scripts.
