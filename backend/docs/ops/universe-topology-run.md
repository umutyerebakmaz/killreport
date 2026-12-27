# Running the Universe Topology Ingest by Hand

Step-by-step runbook for filling `stars`, `planets`, `moons`, `asteroid_belts`,
`stargates` and `stations` from ESI.

Static universe data is scheduled by no systemd timer. It is run by
hand, once, and left alone — so this is the procedure. For how the chain works
and why, see [`../workers/universe-topology-chain.md`](../workers/universe-topology-chain.md).

Every command runs from `backend/`.

---

## Before you start

RabbitMQ and PostgreSQL must be up, and the API server should be running so you
can watch queue depth:

```bash
yarn dev:backend      # from the repo root, separate terminal
```

Check that nothing is already consuming — every `consumerCount` should be 0, or
you will have two workers racing on the same queue:

```graphql
{
  workerStatus {
    queues {
      name
      messageCount
      consumerCount
    }
  }
}
```

From a shell:

```bash
curl -s http://localhost:4000/graphql -H 'Content-Type: application/json' \
  -d '{"query":"{ workerStatus { queues { name messageCount consumerCount } } }"}'
```

If a stray worker is running:

```bash
pkill -f 'worker-(solar-systems|planets|stars|stations|stargates|asteroid-belts|moons)'
```

---

## Optional: start from a clean slate

Only when you want to re-ingest from scratch. **This deletes rows** — roughly
480,000 of them — and they come back only by finishing the full run below, which
takes hours.

`solar_systems` is deliberately NOT truncated. Other tables reference it, and the
root scan re-upserts every row anyway.

```bash
DB=$(grep -m1 '^DATABASE_URL' .env | cut -d= -f2- | tr -d '"' | tr -d "'")

psql "$DB" -c "TRUNCATE stars, planets, moons, asteroid_belts, stargates, stations;"
```

Then purge the queues. Skipping this is the classic mistake: messages published
against the old rows will try to write children of planets that no longer exist,
fail with `P2003` repeatedly, and eventually park in `killreport.parking`.

```bash
npx tsx -e "
import { getRabbitMQChannel } from './src/services/rabbitmq';
const QS = ['esi_solar_systems_queue','esi_stars_queue','esi_planets_queue',
            'esi_moons_queue','esi_asteroid_belts_queue','esi_stargates_queue',
            'esi_stations_queue'];
(async () => {
  const ch = await getRabbitMQChannel();
  for (const q of QS) {
    await ch.assertQueue(q, { durable: true, arguments: { 'x-max-priority': 10 } });
    const r = await ch.purgeQueue(q);
    console.log('purged', q, r.messageCount);
  }
  process.exit(0);
})();
"
```

**Do not add `killreport.parking` to that list.** It is shared by every
worker in the app, not just this chain, and it holds the diagnostic trail of
everything that has ever given up — purging it destroys other workers'
evidence along with this chain's. If a previous run already parked messages
from this chain (their `x-first-death-queue` header will name one of the six
queues above), read and clear those individually instead, the way
[`rabbitmq.md`](./rabbitmq.md) describes under "Inspecting the parking queue"
and "Replaying a parked message by hand" — a targeted delete of the messages
you've identified as stale, not a bulk purge of the whole queue.
`esi_topology_dlq`, the queue this list used to purge instead of parking, is
retired: nothing publishes to it anymore, so there is nothing there for a
fresh run to clean up (see `rabbitmq.md`, "Retired: `esi_topology_dlq`").

---

## The run, in order

The order is not a preference. `worker-planets` is what publishes the moon and
asteroid belt messages, so those two queues stay empty until it has run. And
finishing the system queue before the stargates means the
`destination_system_id` foreign key never fires.

```bash
# 1. Root scan. Publishes 8,490 plain-integer messages. Seconds.
yarn queue:solar-systems

# 2. Writes solar_systems, publishes stars / stargates / stations / planets.
#    Let this one FINISH before moving on. ~3 minutes.
yarn worker:solar-systems

# 3. The chain node. Writes planets, publishes moons and asteroid belts.
yarn worker:planets

# 4. The leaves, in any order.
yarn worker:stars
yarn worker:stations
yarn worker:asteroid-belts
yarn worker:moons

# 5. Last, so every destination system row already exists.
yarn worker:stargates
```

Every command also exists in Rust: add `:rs` (`yarn worker:solar-systems:rs`).
The order is the same and the two can be mixed. A Rust worker does **not** end by
itself. `📊 final` means five quiet seconds, not an empty queue: an ESI brake or a
message waiting out its 30-second retry prints it too. Stop the worker with
Ctrl+C once the line is there **and** `workerStatus` shows its queue at 0; if the
line counts errors, give the retries a minute first. Stopping early loses
nothing: start the same worker again.
Re-running the chain over complete data is cheap on the database, because rows
that did not change are not written.

Each Node worker ends by itself. When its queue has been quiet for five seconds _and_
nothing is still in flight, it prints `🎉 ALL TASKS COMPLETED` with the processed
and error counts, then exits — status 1 if the run had errors, 0 otherwise. Both
conditions matter: with a prefetch above 1 the queue empties while messages are
still being processed, and exiting on the queue alone would requeue them with
their rows unwritten.

Started against a queue that is already empty it prints `Nothing to do` and exits
the same way, so re-running a finished step costs seconds instead of a Ctrl+C.

### Going faster

Running the same worker in two terminals doubles throughput — both consume the
same queue, and every write is an `upsert` keyed on the primary key, so there is
nothing to collide over.

**Do not go past two.** The limiter caps each _process_ at `ESI_MAX_RPS`
requests per second — 50 by default — and ESI publishes no single ceiling to
add them up against. Each process brakes on its own when ESI pushes back, so more
processes only mean more braking; two is the tested number.

That applies across workers too: two workers of any kind at once, not two of each.

The other way to go faster is to give one worker more of the budget rather than
adding a second process. Only when nothing else is running:

```bash
ESI_MAX_RPS=120 yarn worker:moons
```

`ESI_PREFETCH` (default 25) is the other half: how many messages a worker holds
unacked at once. That is concurrency, not a rate — the limiter still sets the
request rate — but set too low it starves the limiter and becomes the real ceiling.
The effective value is never below half the configured rate.

### Rough timings

Measured on a full run (2026-09-01), one worker unless noted:

| Step                                         | Calls   | Time    |
| -------------------------------------------- | ------- | ------- |
| `worker-solar-systems`                       | 8,490   | 3 min   |
| `worker-planets` (×2)                        | 68,407  | 14 min  |
| `worker-stars` + `worker-stations`           | 13,299  | 3 min   |
| `worker-stargates` + `worker-asteroid-belts` | 54,906  | 11 min  |
| `worker-moons` (×2)                          | 344,457 | ~60 min |

The whole universe is about 490,000 ESI calls.

---

## Watching it

Queue depth, any time:

```bash
curl -s http://localhost:4000/graphql -H 'Content-Type: application/json' \
  -d '{"query":"{ workerStatus { queues { name messageCount } } }"}'
```

Row counts:

```bash
psql "$DB" -c "SELECT
  (SELECT COUNT(*) FROM solar_systems)  AS solar_systems,
  (SELECT COUNT(*) FROM stars)          AS stars,
  (SELECT COUNT(*) FROM planets)        AS planets,
  (SELECT COUNT(*) FROM stargates)      AS stargates,
  (SELECT COUNT(*) FROM stations)       AS stations,
  (SELECT COUNT(*) FROM asteroid_belts) AS belts,
  (SELECT COUNT(*) FROM moons)          AS moons;"
```

### What "done" means

Not "the system queue is empty". Moon and belt rows are born one hop later, so
the ingest is finished only when **all six celestial queues are empty at once**.

### Expected totals

From the 2026-09-01 full run, re-verified against the live database on
2026-09-02 — every count below was still exact. Two independent ingests produced
these numbers, so a materially different count means something went wrong:

| Table            | Rows                               |
| ---------------- | ---------------------------------- |
| `solar_systems`  | 8,490                              |
| `stars`          | 8,089                              |
| `planets`        | 68,407                             |
| `stargates`      | 13,978 (all destinations resolved) |
| `stations`       | 5,210                              |
| `asteroid_belts` | 40,928                             |
| `moons`          | 344,457                            |

Sovereign nullsec regions legitimately have **zero** stations — Fade and Deklein
are both 0 while The Forge has 350. NPC stations do not exist in conquerable
space, and ESI's `stations` array does not include player structures. That is not
a gap in the ingest.

---

## Finishing up

```bash
yarn doctor:topology:rs
```

It reports orphaned cross-pipeline references, the `name IS NULL` count per table
with the repair command for each, and the depth of the shared parking queue
(`killreport.parking`) — shared with every other worker in the app, not
topology-only.

A clean report has every count at zero, except `stations.owner_corporation_id`,
which was 2,535 on 2026-09-02: those are station owners the **corporation**
pipeline has not fetched. That is a separate job, not a topology fault.

If the root scan added systems, re-run the schematic layout import afterwards —
new rows have no 2D position and stay off `/map`'s default layout until it does:
see [`sde-map-2d.md`](./sde-map-2d.md).

---

## When something goes wrong

**Rows left with `name IS NULL`.** ESI failed for those IDs. The repair scripts
find them and republish:

```bash
yarn queue:stars   |  yarn queue:planets   |  yarn queue:moons
yarn queue:asteroid-belts  |  yarn queue:stargates  |  yarn queue:stations
```

Each reads `WHERE name IS NULL` out of the database and publishes the same JSON
contract its worker consumes, so run the matching worker afterwards. A re-run
queues only what is still missing.

**Messages in `killreport.parking`.** Something failed `MAX_ATTEMPTS` (5)
times. Its depth is in the `doctor:topology` output, but that queue is shared
by every worker in the app — a nonzero depth does not by itself mean this
chain failed. Each message's `x-first-death-queue` header names its origin
queue, so check that before assuming it is one of the six celestial queues —
not `x-death[0].queue`: `x-death` lists hops most-recently-updated first, and
for a parked message that head entry is always the `killreport.wait` hop, not
the origin. Inspect before re-running the scan: see
[`rabbitmq.md`](./rabbitmq.md), "Inspecting the parking queue", for reading a
message's body and its `x-death` header (via the management UI) without
consuming it or disturbing messages that belong to a different worker's
investigation. `esi_topology_dlq`, which this chain dead-lettered to before
this queue existed, is retired and no longer receives anything — see
`rabbitmq.md`, "Retired: `esi_topology_dlq`".

**`attempt n/5 failed` in the logs, with a Prisma `P2003` error attached.** A
child arrived before its parent. Expected only if you ran `worker-stargates`
alongside `worker-solar-systems`. It resolves itself on retry; finish the
system queue first to avoid it. (The shared failure path no longer logs a
foreign-key-specific message like the old "parent row not written yet" text —
every non-404, non-error-limited failure logs the same generic
`attempt n/MAX_ATTEMPTS failed`, with the underlying error, including its
Prisma code, attached as the second log argument.)

**HTTP 420 (or 429).** ESI error limiting (420) or a generic rate limit (429).
The worker requeues at once without sleeping; the limiter's brake does the waiting. If it keeps happening,
you have too many workers running — drop to two.

**`406 PRECONDITION_FAILED` on startup.** A queue was declared without
`arguments: { 'x-max-priority': 10 }`. Every declaration in the repo passes it and
`ensureAllQueuesExist()` creates them all that way, so this means a new
declaration is missing it.
