# dekit - local development guide

> Türkçe: [../tr/dekit.md](../tr/dekit.md)

[dekit](https://dekit.run) is the process manager that starts and stops the
API, the frontend and the workers from one place on a development machine. The
tasks are defined in [`dekit.yaml`](../../../../dekit.yaml) at the repository
root. It is for local development only; on the server
[systemd](../../ops/systemd.md) manages the processes.

## Prerequisite: dekit must be installed

The commands in this guide and `dekit.yaml` do nothing without dekit.
`yarn install` does not install it; it is installed separately, once per
machine. Check whether it is there:

```bash
dekit --version
```

If it prints a version, it is installed. If not, install it in PowerShell:

```powershell
irm https://dekit.run/install.ps1 | iex
```

This puts `dekit.exe` in `~\.local\bin` and adds that directory to PATH. Open a
new terminal afterwards: the ones already open do not see the change.

Run `dekit up` from **Git Bash**. `yarn dev` uses `sh` and `grep`, and tasks
take the environment of the terminal dekit was started from. dekit does not
start PostgreSQL, Redis or RabbitMQ; they must already be running.

## Every day

```bash
dekit up       # start of the day
dekit ls       # what is running?
dekit attach   # terminal UI, live logs
dekit down     # end of the day
```

`dekit up` starts the tasks in the background; they keep running after the
terminal closes. It starts `app/backend`, `app/frontend`, `worker/redisq` and
the four info workers (`characters`, `corporations`, `alliances`, `types`).

## Task groups

A name that starts with `+` is a tag and starts everything in the group.

| Command                     | When                              | What it does                                                                     |
| --------------------------- | --------------------------------- | -------------------------------------------------------------------------------- |
| `dekit start +daily`        | Once a day                        | Fills the alliance, corporation, price and price history queues, sovereignty map |
| `dekit start +daily-close`  | Once the `+daily` queues drained  | Alliance counts, snapshots, unsettled killmail values                            |
| `dekit start +weekly`       | Once a week                       | Every character and corporation history (heavy)                                  |
| `dekit start +weekly-close` | Once the `+weekly` queues drained | Missing corporations that characters point at                                    |
| `dekit start +sync`         | While working on that feature     | User and corporation killmails                                                   |
| `dekit start +sov`          | While working on that feature     | Sovereignty map, campaigns, structures                                           |

dekit has no scheduler: a job runs once each time it is started.

`worker/zkillboard`, `worker/discord-webhook` and `jobs/system-activity` belong
to no group. Start them by name when needed: `dekit start worker/zkillboard`.

## Daily update

1. `dekit start +daily`
2. Wait for the queues to drain. On the API's `/graphql` page:

   ```graphql
   query {
     workerStatus {
       queues {
         name
         messageCount
         consumerCount
       }
     }
   }
   ```

   `messageCount` must be 0 for `esi_alliance_corporations_queue`,
   `esi_corporation_info_queue` and `everef_market_history_queue`. Messages
   being processed are not counted, so also check that the worker logs have
   gone quiet.

3. `dekit start +daily-close`

Run too early, `+daily-close` records old counts in the snapshots. Alliance and
corporation snapshots belong to the **UTC day**, one per day, and a missed day
cannot be filled in later.

## Managing one task

```bash
dekit restart app/backend        # restart
dekit stop worker/redisq         # stop
dekit start worker/redisq        # start
dekit logs worker/redisq -f      # follow the log (Ctrl+C to leave)
dekit logs app/backend -n 200    # last 200 lines
dekit why app/backend            # why it is or is not running
```

Quote names that contain `*`: `dekit stop 'worker/*'`.

## Keys in `dekit attach`

| Key           | Action                                             |
| ------------- | -------------------------------------------------- |
| `j` / `k`     | Next / previous task                               |
| `h` / `l`     | Collapse / expand a group                          |
| `s`, `x`, `r` | Start, stop, restart                               |
| `z`           | Zoom the log                                       |
| `?`           | All keys                                           |
| `Ctrl+A`, `d` | Leave the UI, **everything keeps running**         |
| `q`           | Quit menu: `d` leaves it running, `q` stops it all |
| `Q`           | Stop everything without asking                     |

## Rebuilding the Rust code

The workers run the built `killreport-rs.exe`, so a change to the Rust code
needs a rebuild. Windows does not let a running exe be overwritten; stop the
workers first:

```bash
dekit stop 'worker/*'
dekit start rust/build
dekit logs rust/build -f    # wait for it to finish, then Ctrl+C
dekit up                    # brings the autostart tasks back
```

Start any other worker you had started by hand again.

## After changing `dekit.yaml`

dekit reads the file only on its first start; `down` and `up` are not enough:

```bash
dekit reload          # show what would change
dekit reload --yes    # apply it
```

A running task takes its new definition on `dekit restart <task>`.

## Troubleshooting

| Symptom                                                       | Fix                                                                               |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `dekit: command not found`                                    | Open a new terminal, or type `~/.local/bin/dekit`                                 |
| `app/*` exits at once, the log says `sh` or `grep` is missing | `dekit down`, then `dekit up` from Git Bash                                       |
| A worker is in `backoff`                                      | `dekit logs <task>`; usually PostgreSQL, Redis or RabbitMQ is down                |
| `os error 5` (access denied) while building                   | A worker still runs: `dekit stop 'worker/*'`, and close any started outside dekit |
| Killmails are processed twice                                 | A second `worker-redisq` runs outside dekit; close it                             |
| A queue fills but does not shrink                             | With `consumerCount` 0, that queue's worker is not running                        |

For a worker, `ready` means the process has started, not that its work is going
well. Check the log for that.

## Updating dekit

```bash
dekit update
dekit down
dekit up
```
