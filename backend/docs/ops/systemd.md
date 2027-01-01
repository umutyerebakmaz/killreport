# systemd — process management and scheduling

systemd is the only process manager on the droplet. It runs the GraphQL API,
the Next.js frontend, every long-running worker, and every scheduled job,
including the nightly database backup. PM2 was removed on 2026-11-16 and the
OS crontab stays empty. The design is in
[2026-11-16-systemd-process-management-design.md](../../../docs/superpowers/specs/2026-11-16-systemd-process-management-design.md).

The unit files live in the repository under
[`deploy/systemd/`](../../../deploy/systemd/), one file per process.
`backend/src/ops/systemd-units.guard.spec.ts` checks every file against the
inventory below. Change a value in both places, or the test fails.

## Layout and naming

| Kind                  | Files                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------ |
| Everything, as one    | `killreport.target`                                                                        |
| Long-running services | `killreport-backend.service`, `killreport-frontend.service`, `killreport-worker-*.service` |
| Three-instance worker | `killreport-worker-backfill-values@.service` (`@1`, `@2`, `@3`)                            |
| Scheduled jobs        | `killreport-<job>.service` (`Type=oneshot`) + `killreport-<job>.timer`                     |
| Run-by-hand job       | `killreport-queue-backfill-values.service`                                                 |
| Maintenance           | `killreport-backup-db.service` + `.timer`                                                  |

The API and the frontend run on Node through `yarn`. Every worker, queue and
job unit runs the Rust binary `killreport-rs`; see _The Rust binary_ below.

A unit name is `killreport-` plus the job's name. Every
service and timer except the backup is `PartOf=killreport.target`, so
stopping the target stops all of them. Stopping the application must not
stop the backup, which is why the backup is the exception.

## Install and update

Copy the files and reload. Run this after every `git pull` that touches
`deploy/systemd/`:

```bash
sudo cp /var/www/killreport/deploy/systemd/* /etc/systemd/system/ && sudo systemctl daemon-reload
```

The units are copied, not linked with `systemctl link`. A pull that is still
in progress cannot change the running system; a change takes effect only on
an explicit copy and reload. `cp` never removes a unit that was deleted from
the repository: disable it and delete it from `/etc/systemd/system/` by hand.

## Deploy an update

The checkout belongs to the `killreport` user. Run everything that writes to
it as that user: its shell is `nologin`, which `sudo -u` does not need. A
`git pull` or `yarn build` as yourself fails with `EACCES`, and one run with
plain `sudo` leaves root-owned files the services cannot write, such as the
frontend's `.next/cache`.

```bash
cd /var/www/killreport
sudo -u killreport git pull origin main
sudo -u killreport yarn install
cd backend && sudo -u killreport yarn prisma:migrate:deploy && cd ..
cd frontend && sudo -u killreport yarn build && cd ..
# only if the pull changed deploy/systemd/
sudo cp deploy/systemd/* /etc/systemd/system/ && sudo systemctl daemon-reload
sudo systemctl restart killreport.target
```

`git pull` does not update the workers: they run the binary in
`backend-rs/bin/`. When the pull changed `backend-rs/`, install the new binary
(_The Rust binary_ below) before the copy and the restart. A unit that names a
subcommand the installed binary does not have exits with code 2.

## Enable

Enabling `killreport.target` does not enable the units under it.
`WantedBy=killreport.target` only writes its symlink once the unit itself is
enabled, so every unit that has an `[Install]` section is listed by name. That
means the target, the long-running services, and the timers. The oneshot job
services are never enabled, because their timers start them.

```bash
cd /etc/systemd/system && sudo systemctl enable killreport.target killreport-backend.service killreport-frontend.service killreport-worker-redisq.service killreport-worker-alliances.service killreport-worker-corporations.service killreport-worker-alliance-corporations.service killreport-worker-types.service killreport-worker-zkillboard.service killreport-worker-user-killmails.service killreport-worker-corporation-killmails.service killreport-worker-killmail-detail.service killreport-worker-discord-webhook.service killreport-worker-characters.service killreport-worker-character-corporation-history.service killreport-worker-prices.service killreport-worker-market-history.service killreport-worker-backfill-values@1.service killreport-worker-backfill-values@2.service killreport-worker-backfill-values@3.service killreport-queue-characters.timer killreport-queue-character-corporations.timer killreport-queue-character-corporation-history.timer killreport-queue-alliances.timer killreport-queue-alliance-corporations.timer killreport-snapshot-alliances.timer killreport-update-alliance-counts.timer killreport-snapshot-corporations.timer killreport-worker-system-activity.timer killreport-worker-sov-campaigns.timer killreport-worker-sov-map.timer killreport-worker-sov-structures.timer killreport-worker-sov-snapshot.timer killreport-worker-sov-correlate.timer killreport-queue-prices.timer killreport-queue-market-history.timer killreport-queue-backfill-values-unsettled.timer killreport-queue-killmail-refs.timer killreport-backup-db.timer
```

No glob is used: the scheduled `killreport-worker-sov-*.service` and
`killreport-worker-system-activity.service` would match
`killreport-worker-*`. When you add a unit, add it to this line. The guard
spec fails if the line and the files disagree.

## Daily commands

```bash
sudo systemctl start killreport.target       # everything
sudo systemctl stop killreport.target        # everything except the backup timer
systemctl list-units 'killreport-*'          # what is running
systemctl list-timers 'killreport-*'         # next and last run of every job
systemctl --failed                           # anything that exited non-zero

journalctl -u killreport-worker-alliances -f # one unit's log, live
journalctl -u 'killreport-*' --since today   # every unit's log
systemd-cgtop                                # CPU and memory per unit

sudo systemctl restart killreport-backend
sudo systemctl start killreport-queue-alliances         # run a scheduled job now
sudo systemctl start killreport-queue-backfill-values   # the run-by-hand job
```

Logs are kept by journald. Set its disk cap once in
`/etc/systemd/journald.conf`, for example `SystemMaxUse=2G`, then run
`sudo systemctl restart systemd-journald`.

## Inventory

### Long-running

Every backend unit runs from `/var/www/killreport/backend`. The frontend runs
from `/var/www/killreport/frontend`. Both read their `.env` from the working
directory. All of them restart on exit after 5 s, with no limit on attempts
(`StartLimitIntervalSec=0`).

| Unit (`killreport-…`)                  | Command                                | `MemoryHigh` / `MemoryMax` |
| -------------------------------------- | -------------------------------------- | -------------------------- |
| `backend`                              | `yarn start`                           | 900M / 1G                  |
| `frontend`                             | `yarn start`                           | 900M / 1G                  |
| `worker-redisq`                        | `worker-redisq`                        | 460M / 512M                |
| `worker-alliances`                     | `worker-info-alliances`                | 460M / 512M                |
| `worker-corporations`                  | `worker-info-corporations`             | 460M / 512M                |
| `worker-alliance-corporations`         | `worker-alliance-corporations`         | 460M / 512M                |
| `worker-types`                         | `worker-info-types`                    | 460M / 512M                |
| `worker-zkillboard`                    | `worker-zkillboard`                    | 460M / 512M                |
| `worker-user-killmails`                | `worker-user-killmails`                | 460M / 512M                |
| `worker-corporation-killmails`         | `worker-corporation-killmails`         | 460M / 512M                |
| `worker-killmail-detail`               | `worker-killmail-detail`               | 460M / 512M                |
| `worker-discord-webhook`               | `worker-discord-webhook`               | 460M / 512M                |
| `worker-characters`                    | `worker-info-characters`               | 460M / 512M                |
| `worker-character-corporation-history` | `worker-character-corporation-history` | 460M / 512M                |
| `worker-prices`                        | `worker-prices`                        | 460M / 512M                |
| `worker-market-history`                | `worker-market-history`                | 460M / 512M                |
| `worker-backfill-values@{1,2,3}`       | `worker-backfill-values`               | 460M / 512M                |

The backend also sets `LOG_LEVEL=debug`, `PORT=4000`, `USE_REDIS_PUBSUB=true` and
`REDIS_URL=redis://localhost:6379`. The frontend sets `PORT=3000`.

### Scheduled

Every time is UTC. Every timer is `Persistent=true`, so a run missed while the
droplet was down happens at the next boot. A timer never starts a job that is
still running. These jobs do not run at boot otherwise.

| Unit (`killreport-…`)                 | Command                               | `OnCalendar=`            |
| ------------------------------------- | ------------------------------------- | ------------------------ |
| `queue-characters`                    | `queue-characters`                    | `Mon *-*-* 16:10:00 UTC` |
| `queue-character-corporations`        | `queue-character-corporations`        | `Mon *-*-* 17:00:00 UTC` |
| `queue-character-corporation-history` | `queue-character-corporation-history` | `Mon *-*-* 03:00:00 UTC` |
| `queue-alliances`                     | `queue-alliances`                     | `*-*-* 22:00:00 UTC`     |
| `queue-alliance-corporations`         | `queue-alliance-corporations`         | `*-*-* 22:05:00 UTC`     |
| `snapshot-alliances`                  | `worker-alliance-snapshots`           | `*-*-* 01:00:00 UTC`     |
| `update-alliance-counts`              | `update-alliance-counts`              | `*-*-* 01:00:00 UTC`     |
| `snapshot-corporations`               | `worker-corporation-snapshots`        | `*-*-* 01:00:00 UTC`     |
| `worker-system-activity`              | `worker-system-activity`              | `*-*-* *:00:00 UTC`      |
| `worker-sov-campaigns`                | `worker-sovereignty-campaigns`        | `*-*-* *:00/5:00 UTC`    |
| `worker-sov-map`                      | `worker-sovereignty-map`              | `*-*-* *:00/30:00 UTC`   |
| `worker-sov-structures`               | `worker-sovereignty-structures`       | `*-*-* *:15,45:00 UTC`   |
| `worker-sov-snapshot`                 | `worker-sovereignty-snapshot`         | `*-*-* 01:00:00 UTC`     |
| `worker-sov-correlate`                | `worker-sovereignty-correlate`        | `*-*-* *:00/10:00 UTC`   |
| `queue-prices`                        | `queue-prices`                        | `*-*-* 06:00:00 UTC`     |
| `queue-market-history`                | `queue-market-history`                | `*-*-* 07:00:00 UTC`     |
| `queue-backfill-values-unsettled`     | `queue-backfill-values --unsettled`   | `*-*-* 08:00:00 UTC`     |
| `queue-killmail-refs`                 | `queue-killmail-refs`                 | `*-*-* *:00/5:00 UTC`    |
| `backup-db`                           | `bash scripts/backup-db.sh`           | `*-*-* 04:00:00 UTC`     |

The command is the `killreport-rs` subcommand, here and in the table above.
`worker-sov-campaigns` and `worker-sov-map` also set `USE_REDIS_PUBSUB=true`.
Check an expression before changing it with `systemd-analyze calendar '<expression>'`.

`queue-market-history` and `queue-backfill-values-unsettled` are the daily
[kill-date price](../workers/market-history.md) chain. The hour between them is
for `worker-market-history` to load the days; a kill whose day is late settles
the next night. The run-by-hand `queue-backfill-values` has no timer: it
recomputes every killmail.

One schedule lives outside systemd on purpose. The API server publishes the
user and corporation killmail syncs every 10 minutes from inside its own
process (`KillmailSyncCron` in
[`killmail-sync-cron.ts`](../../src/services/killmail-sync-cron.ts), started in
`server.ts`). Those two run whenever `killreport-backend` runs. Do not add
timers for them, or they run twice.

Static universe and reference data (`queue:regions`, `queue:types`,
`queue:dogma-*` and their workers) has no unit. It is run by hand, once.

## Memory and shutdown

- **Memory.** `MemoryMax` is the hard cgroup cap: a process that reaches it is
  OOM-killed, and `Restart=always` brings it back. Unacked messages return to
  RabbitMQ, so nothing is lost. `MemoryHigh`, about 90% of the cap, makes the
  kernel throttle and reclaim first. The scheduled jobs have no cap.
- **Shutdown.** Rust units stop on systemd's default, SIGTERM. The workers
  finish the messages in hand first
  ([`shutdown.rs`](../../../backend-rs/crates/runner/src/shutdown.rs)). The
  scheduled jobs do not handle the signal and end at once, so they set
  `SuccessExitStatus=SIGTERM`: systemd does not count that as a clean stop for
  a oneshot by itself. The two
  yarn units, the API and the frontend, stop with `KillSignal=SIGINT`. Yarn
  reports a child killed by SIGINT as exit code 130, so both set
  `SuccessExitStatus=130`; otherwise a clean `systemctl stop` would leave them
  listed by `systemctl --failed`. Every unit gets `TimeoutStopSec=30` to finish
  in-flight messages before SIGKILL.

## The Rust binary

Every queue and worker crate is a subcommand of one binary, `killreport-rs`:
the unit for `worker-redisq` runs `killreport-rs worker-redisq`. One binary is
not one process; each unit still starts a process of its own. CI builds it
as a static `x86_64-unknown-linux-musl` binary. The job is
`Backend (Rust, Linux binaries)`
in [`ci.yml`](../../../.github/workflows/ci.yml). Each push to `main` keeps the
result for 30 days as the artifact `killreport-rs-linux-x86_64`: one
`killreport-rs-linux-x86_64.tar.gz` holding `bin/`, `SHA256SUMS` and `COMMIT`.
The server has no Rust toolchain and needs none.

### Installing the binary

1. Download the artifact of the last successful `main` run. Run this from the
   repo root on your own machine:

   ```bash
   yarn rs:download
   ```

   The file lands in the repo root, which ignores it. `gh run download` does not
   overwrite files, so delete the previous `.tar.gz` first.

2. Copy it to the server:

   ```bash
   scp killreport-rs-linux-x86_64.tar.gz <server>:
   ```

3. Unpack it in a directory of its own, verify the checksums and install, on
   the server. The `&&` chain stops before the install when a checksum fails:

   ```bash
   tmp=$(mktemp -d) && tar xzf ~/killreport-rs-linux-x86_64.tar.gz -C "$tmp" \
     && (cd "$tmp/bin" && sha256sum -c ../SHA256SUMS) \
     && sudo install -o killreport -g killreport -m 0755 -t /var/www/killreport/backend-rs/bin/ "$tmp"/bin/* \
     && sudo install -o killreport -g killreport -m 0644 -t /var/www/killreport/backend-rs/bin/ "$tmp/COMMIT"
   ```

   Use `install`, never `scp` straight into `bin/`. `install` removes the old
   file and writes a new one, so a running worker keeps the binary it started
   with; overwriting the file in place fails with `Text file busy`. A timer
   that fires in the instant between the two fails once and runs at its next
   time. `bin/COMMIT` names the commit the binary was built from.

4. A continuous worker picks up the new binary on
   `sudo systemctl restart <unit>`. A timer job picks it up on its next run.

Compare `bin/COMMIT` with `git rev-parse HEAD` in the checkout.
`yarn rs:download` takes the last run that finished, so right after a merge it
can still be the previous commit's binary.

### Settings

`WorkingDirectory` is `/var/www/killreport/backend`, because the binary reads
`.env` from there. Rust reads neither `NODE_ENV` nor `LOG_LEVEL`. Its log level
is `RUST_LOG`, which defaults to `info`. `NO_COLOR` keeps colour escapes out of
the journal.

Rust parses `.env` more strictly than Node. Put a value in single quotes when it
holds a space, a `$` or a `\`; both read `'like $this'` as it stands. A value
that holds a `'` goes in double quotes. Otherwise Rust
replaces `$name` with that variable, usually with nothing, and says so nowhere.
A line it cannot parse, such as an unquoted value with a space, stops the
reading: that line and every setting after it are missing, and the log says
`.env has a line that cannot be parsed`. Name each key once: when a key is
repeated Rust takes the first value and Node the last.

`killreport-rs doctor-topology` is a read-only check that `.env`, PostgreSQL and
RabbitMQ work. It exits 0 even when RabbitMQ does not answer, so read its
parking line too: `could not be read` means the broker is down or
`RABBITMQ_URL` is wrong. Run it as the service user:

```bash
cd /var/www/killreport/backend && sudo -u killreport ../backend-rs/bin/killreport-rs doctor-topology
```

### Putting a unit back on Node

The Node scripts are still in the repository, with the same queues and
messages, so one unit can go back while the others stay. For
`killreport-worker-alliances`:

```diff
-Environment=NO_COLOR=1
+Environment=NODE_ENV=production
+Environment=LOG_LEVEL=debug
-ExecStart=/var/www/killreport/backend-rs/bin/killreport-rs worker-info-alliances
+ExecStart=/usr/bin/yarn worker:info:alliances
+KillSignal=SIGINT
+SuccessExitStatus=130
```

Copy the unit, run `sudo systemctl daemon-reload` and
`sudo systemctl restart killreport-worker-alliances`. To keep it that way,
change `backend/src/ops/systemd-units.guard.spec.ts` too: the unit's inventory
entry, and the test that only the API and the frontend run yarn.
`worker-market-history` and `queue-market-history` have no Node version.

## Server setup (once)

1. Create the service user: `sudo useradd --system --create-home --shell /usr/sbin/nologin killreport`,
   then `sudo chown -R killreport: /var/www/killreport`. Backups are written to
   `/home/killreport/backups/killreport_db_backups`.
2. Check the clock with `timedatectl`. The timers name UTC explicitly, so the
   system time zone does not change when they fire, but logs read more easily
   in UTC.
3. Set `SystemMaxUse=` in `/etc/systemd/journald.conf` (see _Daily commands_).
4. Create the directory the Rust binary goes to:
   `sudo mkdir -p /var/www/killreport/backend-rs/bin && sudo chown killreport: /var/www/killreport/backend-rs/bin`.
5. Prepare the checkout, as the `killreport` user (`sudo -u killreport …`):
   create `backend/.env` from `backend/.env.example`, and set the
   `NEXT_PUBLIC_*` URLs in the frontend's env file (`frontend/.env.example`).
   Then run `yarn install` in the repo root, `yarn prisma:migrate:deploy` in
   `backend/` and `yarn build` in `frontend/`.
6. Install the binary (_Installing the binary_ above) and run
   `doctor-topology` (_Settings_ above). Do this before starting anything:
   without the binary every Rust unit fails with `203/EXEC`.
7. Install, enable and start: run the _Install and update_ line and the
   _Enable_ line, then `sudo systemctl start killreport.target`.
8. Verify. `systemctl list-units 'killreport-*'` shows every long-running unit
   `active (running)`. `systemctl list-timers 'killreport-*'` shows 19 timers.
   `query { workerStatus { queues { name consumerCount } } }` shows a consumer on
   every queue that has a worker unit, three on
   `backfill_killmail_values_queue`. The static data queues and
   `esi_killmail_items_queue` have no unit, so they show none.

Do not install PM2. Do not add crontab entries: a job is scheduled by exactly
one timer.
