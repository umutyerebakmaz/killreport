# Prices - usage guide

> Türkçe: [../tr/prices.md](../tr/prices.md)

How KillReport puts an ISK value on a killmail, which jobs keep the prices
current, and what to check when something looks wrong. The per-worker
details are in the runbooks this guide links to.

## Two price tables

|           | `market_prices`                                                                  | `market_history`                                       |
| --------- | -------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Answers   | "What is it worth now?"                                                          | "What was it worth on the kill day?"                   |
| Source    | Live Jita 4-4 orders from ESI                                                    | EVE Ref daily files, Jita (10000002) `average`         |
| Shape     | One row per type, overwritten on every run                                       | `(type_id, date, average)`, one row per needed day     |
| Filled by | `queue:prices:rs` + `worker:prices:rs`                                           | `queue:market-history:rs` + `worker:market-history:rs` |
| Used for  | Type page `jitaPrice`; a kill's interim value without history                    | A kill's settled value                                 |
| Runbook   | [worker-documentation.md](../../workers/worker-documentation.md#worker-pricests) | [market-history.md](../../workers/market-history.md)   |

`market_prices` is the volume-weighted mean of the best 5 % of Jita orders
on each side. `market_history` holds only the (day, type) pairs some
killmail needs, never whole files; a NULL `average` means "no Jita trade
that day".

## How a killmail is valued

Every type on a killmail is priced at its UTC kill day D by the SQL
function `kill_date_prices`. Rust (`killmail-value`), Node
(`calculate-killmail-values.ts`) and the killmail page
(`unit-prices.service.ts`) all call it, so they always agree.

1. **Settled price** — once all 31 days of [D-30, D] are loaded for the
   type: `min(last non-NULL average in the window, median of the window)`.
2. **No trade in the window** — the newest non-NULL average in
   [D-365, D-31]; if a fully loaded year has none, 0.
3. **Interim price** — while any of those days is missing, the first of
   these that has a value. The killmail is saved with
   `values_settled = false`.
   1. The rule of step 1 over the window days that are loaded.
   2. The newest non-NULL average in [D-365, D-31].
   3. Today's `market_prices.sell`. It comes last because one outlier
      sell order can distort it.
   4. 0.

Fixed prices that override the market:

| What                                      | Unit price |
| ----------------------------------------- | ---------- |
| Victim hull in a capsule group (group 29) | 10,000 ISK |
| Blueprint copy (`singleton = 2`)          | 0.01 ISK   |

A killmail becomes settled only when every one of its types is settled.

Items inside a container (or a ship in a hangar) count like any other
item, with their own destroyed and dropped quantities. See
[killmail-items.md](../../workers/killmail-items.md).

## When a day becomes available

EVE Ref publishes a day's file shortly after it ends and keeps rewriting it
for a few days while the history comes in (on 2026-12-01 the file for
2026-11-30 held 970 Jita rows; a finished day holds about 10,500). The
worker therefore never downloads a day newer than today - 3 (UTC):

| Kill day | First loaded | Kill can settle           |
| -------- | ------------ | ------------------------- |
| D        | D + 4        | the run on D + 4 or later |

Kills from the last four days are always unsettled. That is expected.

## Daily use

Start the two workers, then run the chain:

```bash
yarn worker:market-history:rs
yarn worker:backfill-values:rs
yarn prices:kill-date:rs
```

`prices:kill-date:rs` is `queue:market-history:rs && queue:backfill-values:rs --unsettled`.
The `&&` only orders the publishers: the backfill can be queued before the
new days are loaded, so a kill may settle one night later than it could.
The next run picks it up. On the server two systemd timers run the chain, at
07:00 and 08:00 UTC.

`market_prices` is refreshed separately by `queue:prices` (daily timer)
and `worker:prices`.

### Passing flags to a Rust script

A `:rs` script takes its flags directly, like a Node script:

```bash
yarn queue:backfill-values:rs --unsettled
```

The script already ends in `cargo run … -- <command>`, so a `--` of your own
reaches the job as an argument, and the job stops on it as an unknown flag.

## First load

On a fresh database, follow [market-history.md](../../workers/market-history.md#first-load).
Types that never trade in Jita (SKINs, faction modules, blueprints) walk back
one 30-day slice per run until they settle at 0, so the first load needs
about a dozen runs of `queue:market-history:rs`.

## Checks

Set the connection once (Git Bash):

```bash
U=$(grep -E '^DATABASE_URL=' backend/.env | cut -d= -f2- | tr -d '"' | sed 's/?.*//')
```

Days still needed, and how many types each:

```bash
psql "$U" -c "SELECT day, count(*) AS types FROM market_history_needs() GROUP BY 1 ORDER BY 1"
```

Only the last few days should be listed. Older days with one or two types
each are lookback slices for types that never trade; they shrink with every
run.

Unsettled killmails by day:

```bash
psql "$U" -c "SELECT killmail_time::date AS day, count(*) FROM killmails WHERE NOT values_settled GROUP BY 1 ORDER BY 1"
```

Expect the last four days. Anything older means a day is missing from
`market_history` or the chain has not run.

Loaded days and how many of their rows carry a price:

```bash
psql "$U" -c "SELECT date, count(*) AS rows, count(average) AS priced FROM market_history WHERE date >= current_date - 14 GROUP BY 1 ORDER BY 1"
```

`priced` is normally well over half of `rows`. A day where it is close to 0
was loaded from a partial file.

## Troubleshooting

**A recent day is missing.** Normal for the last four days, see
[When a day becomes available](#when-a-day-becomes-available). Compare with
the source:

```bash
curl -sI https://data.everef.net/market-history/2026/market-history-2026-11-30.csv.bz2 | grep -iE "content-length|last-modified"
```

A finished day is about 550-650 KB. A much smaller file is still being
filled.

**A day was loaded from a partial file** (few `priced` rows). Its NULL rows
stop `market_history_needs` from asking for the day again, so it never
repairs itself. Delete the day and mark its kills unsettled, in one
transaction; the next run reloads it:

```sql
BEGIN;
DELETE FROM market_history WHERE date = '2026-11-30';
UPDATE killmails SET values_settled = false
 WHERE killmail_time >= '2026-11-30' AND killmail_time < '2026-12-01';
COMMIT;
```

This deletes rows: run it only after checking the day really is partial.
It was needed once, on 2026-12-01, before the worker learnt to skip recent
days.

**Values are all 0.** `market_history` and `market_prices` are both empty: run `queue:prices:rs` and
`worker:prices:rs`, then the backfill.

**A killmail without a victim row** is never settled and is re-queued by
every `--unsettled` run. None existed as of 2026-12-01.

## See also

- [market-history.md](../../workers/market-history.md) — the market history worker
- [backfill-values-guide.md](../../workers/backfill-values-guide.md) — recomputing values
- [capsule-value-calculation.md](../../workers/capsule-value-calculation.md) — the capsule rule
- [kill-date prices spec](../../../../docs/superpowers/specs/2026-12-01-kill-date-prices-design.md)
