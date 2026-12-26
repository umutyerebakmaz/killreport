# Workers Documentation

## Overview

KillReport uses a distributed worker system based on RabbitMQ. Each worker performs a specific task and runs as an independent process. This system is designed to manage ESI API rate limits and perform large data processing operations in parallel.

## Worker Types

### 1. Queue Scripts (Queueing Scripts)

Scripts responsible for adding jobs to the queue. They run once and close after adding jobs to the queue.

### 2. Worker Scripts (Worker Scripts)

Services that continuously listen to and process messages from the queue. They run continuously in the background.

## Worker Types

All workers operate with the **enrichment (automatic completion)** principle. They automatically fetch missing data from killmails or scheduled jobs from ESI and save to database.

### Info Workers (Entity Enrichment)

**Alliance Info Worker** - `worker-info-alliances.ts`:

- **Purpose**: Automatically populate missing alliance information from killmails- **Queue**: `esi_alliance_info_queue`
- **Usage**: `yarn worker:info:alliances`
- **Features**:
  - Processes 3 messages concurrently
  - Only adds new records (no updates)
  - Central header-driven rate limiter (up to `ESI_MAX_RPS`)
  - Service abstraction (`getAllianceInfo()`)

**Corporation Info Worker** - `worker-info-corporations.ts`:

- **Purpose**: Automatically populate missing corporation information from killmails
- **Queue**: `esi_corporation_info_queue`
- **Usage**: `yarn worker:info:corporations`
- **Features**:
  - Processes 5 messages concurrently
  - Only adds new records (no updates)
  - Central header-driven rate limiter (up to `ESI_MAX_RPS`)
  - Service abstraction (`getCorporationInfo()`)

---

## Queue Scripts

### `queue-alliances.ts`

**Purpose**: Fetches all alliance IDs from ESI and adds them to `esi_alliance_info_queue`.

**Usage**:

```bash
yarn queue:alliances
```

**How it works**:

1. Fetches all alliance IDs from ESI (`/alliances/` endpoint)
2. Adds each alliance ID to `esi_alliance_info_queue`
3. Processes in batches of 100

**Next Step**: Processed by `worker-info-alliances.ts`

---

### `queue-corporations.ts`

**Purpose**: Fetches all corporation IDs from ESI and adds them to queue.

**Usage**:

```bash
yarn queue:corporations
```

**Note**: See worker file for details.

---

### `queue-character-killmails.ts`

**Purpose**: Adds characters of users in database to `zkillboard_character_queue`.

**Usage**:

```bash
yarn queue:character
```

**How it works**:

1. Fetches all users from database
2. Prepares character information for each user
3. Adds to `zkillboard_character_queue`

**Queue**: `zkillboard_character_queue`

**Next Step**: Processed by `worker-zkillboard-sync.ts`

---

### `queue-zkillboard-sync.ts`

**Purpose**: Adds jobs to queue to synchronize killmails of a specific character.

**Usage**:

```bash
yarn queue:zkillboard
```

**Queue**: `zkillboard_character_queue`

---

### `queue-alliance-corporations.ts` ⭐ NEW

**Purpose**: Adds IDs of all alliances in database to `esi_alliance_corporations_queue`.

**Usage**:

```bash
yarn queue:alliance-corporations
```

**How it works**:

1. Fetches all alliance IDs from database
2. Adds each alliance ID to `esi_alliance_corporations_queue`

**Queue**: `esi_alliance_corporations_queue`

**Next Step**: Processed by `worker-alliance-corporations.ts`

**Rust counterpart**: `yarn queue:alliance-corporations:rs`
([`backend-rs/queues/queue-alliance-corporations`](../../../backend-rs/queues/queue-alliance-corporations)),
consumed by `yarn worker:alliance-corporations:rs`. The Rust queue reads the
alliance list from ESI (`/alliances`) instead of the database, so it needs no
populated `alliances` table. `yarn queue:alliance-chain:rs` runs
`queue:alliances:rs` and then `queue:alliance-corporations:rs`.

---

### `scan-killmail-entities.ts`

**Purpose**: Finds every entity (character, corporation, alliance, type) killmails name that the database does not have, and adds it to the respective queue.

**Usage**:

```bash
yarn scan:entities:rs   # Rust, the default
yarn scan:entities      # Node, same SQL
```

**How it works**:

1. One SQL anti-join per entity type over `victims`, `attackers` and
   `killmail_items`; nothing is loaded into memory
2. NPCs are kept: ESI resolves them and killmail pages show their names
3. Each missing ID goes to its entity type's queue, `source: killmail_scan`,
   priority 5, and the script waits for the broker to confirm every message

The Rust command chains four `killreport-rs` subcommands, `queue:killmail-characters:rs`,
`queue:killmail-corporations:rs`, `queue:killmail-alliances:rs` and
`queue:killmail-types:rs`.

**Queues**:

- `esi_character_info_queue`
- `esi_corporation_info_queue`
- `esi_alliance_info_queue`
- `esi_type_info_queue`

**Next Step**: Processed by respective enrichment workers

---

### `queue-prices.ts`

**Purpose**: Queues every type a killmail values, the victim's ship and every
item, for the Jita price worker.

**Usage**:

```bash
yarn queue:prices:rs   # Rust
yarn queue:prices      # Node, same SQL
```

**How it works**:

1. One SQL `UNION` over `killmail_items.item_type_id` and
   `victims.ship_type_id`, keeping only the types `types` has. A type not in
   `types` yet would fail the `market_prices` foreign key; it is priced on
   the run after `scan:entities` has added it
2. Each ID goes to the queue, `source: queue-prices`, no priority, and the
   script waits for the broker to confirm every message

**Queue**: `esi_type_price_queue`

**Schedule**: daily 06:00 UTC (`killreport-queue-prices.timer`, which still
runs the Node script)

---

## Worker Scripts

### `worker-info-alliances.ts`

**Purpose**: Fetches alliance IDs from ESI and saves to database.

**Usage**:

```bash
yarn worker:info:alliances
```

**Queue**: `esi_alliance_info_queue`

**Concurrency**: 3 (processes 3 alliances simultaneously)

**How it works**:

1. Gets alliance ID from queue
2. Skips if already exists in database
3. Fetches alliance information from ESI (`getAllianceInfo()`)
4. Saves to database with `upsert` (race condition prevention)

**ESI Endpoint**: `/alliances/{alliance_id}/`

**Rate Limit**: header-driven limiter via `esiClient`

---

### `worker-info-corporations.ts`

**Purpose**: Fetches corporation IDs from ESI and saves to database.

**Usage**:

```bash
yarn worker:info:corporations
```

**Queue**: `esi_corporation_info_queue`

**Concurrency**: 5 (processes 5 corporations simultaneously)

**How it works**:

1. Gets corporation ID from queue
2. Skips if already exists in database
3. Fetches corporation information from ESI (`getCorporationInfo()`)
4. Saves to database with `upsert`

**ESI Endpoint**: `/corporations/{corporation_id}/`

**Rate Limit**: header-driven limiter via `esiClient`

---

### `worker-info-characters.ts`

**Purpose**: Fetches character IDs from ESI and saves to database.

**Usage**:

```bash
yarn worker:info:characters
```

**Queue**: `esi_character_info_queue`

**Concurrency**: 10 (processes 10 characters simultaneously)

**How it works**:

1. Gets character ID from queue
2. Skips if already exists in database
3. Fetches character information from ESI (`getCharacterInfo()`)
4. Saves to database with `upsert`

**ESI Endpoint**: `/characters/{character_id}/`

**Rate Limit**: header-driven limiter via `esiClient`

---

### `worker-info-types.ts`

**Purpose**: Fetches type/item IDs from ESI and saves to database.

**Usage**:

```bash
yarn worker:info:types
```

**Queue**: `esi_type_info_queue`

**Concurrency**: 10 (processes 10 types simultaneously)

**How it works**:

1. Gets type ID from queue
2. Skips if already exists in database
3. Fetches type information from ESI (`getTypeInfo()`)
4. Saves to database with `upsert`

**ESI Endpoint**: `/universe/types/{type_id}/`

**Rate Limit**: header-driven limiter via `esiClient`

**Rust counterpart**: `yarn worker:info:types:rs` with `yarn queue:types:rs`
(`backend-rs/workers/worker-info-types`, `backend-rs/queues/queue-types`).
The Rust queue reads every page of `/universe/types/` and publishes only the
types missing from the database, so the Rust worker does not skip: it upserts
what it is given. The Node `queue:types` reads only the first page of
`/universe/groups/` and so misses every group past it.

---

### `worker-prices.ts`

**Purpose**: Fetches a type's market orders from ESI and saves its Jita 4-4
price to `market_prices`. A killmail is valued at its kill day's prices from
`market_history`; `sell` is only the interim price of a type with no loaded
history. See the [prices guide](../guides/en/prices.md).

**Usage**:

```bash
yarn worker:prices:rs   # Rust (backend-rs/workers/worker-prices)
yarn worker:prices      # Node, same rules
```

**Queue**: `esi_type_price_queue`

**Concurrency**: `max(ESI_PREFETCH, ceil(ESI_MAX_RPS / 2))`, like the info
workers

**How it works**:

1. Reads every page of `/markets/10000002/orders/?type_id={id}` (The Forge)
2. Keeps only the orders at Jita 4-4 (`location_id = 60003760`)
3. `sell` is the volume-weighted mean of the cheapest sell orders that make
   up 5 % of Jita's sell volume; `buy` the same over the dearest buy orders.
   A single small order far off the market cannot set the price
4. `average = (buy + sell) / 2`, `volume` = the sum of `volume_remain` over
   every Jita order
5. Upserts the row. ESI and database errors go to the shared failure path
   and are retried, not logged and acked

**No Jita orders**: the row is left as it was, so a type keeps its last
known price (logged as `- [n] {id} (no Jita orders)`, counted as `unchanged`
in the Rust summary). A type that has **only buy orders** at Jita gets
`sell = 0`, and killmails holding it are valued at 0 ISK for that item.

---

### `worker-zkillboard-sync.ts`

**Purpose**: Fetches killmails of users/characters from zKillboard and saves to database.

**Usage**:

```bash
yarn worker:zkillboard
```

**Queue**: `zkillboard_character_queue`

**Concurrency**: 2 (due to rate limit)

**How it works**:

1. Gets user/character information from queue
2. Fetches killmail IDs from zKillboard (200/page, max 100 pages)
3. Gets details from ESI for each killmail
4. Saves to database (together with victim, attackers, items)
5. Uses 10 second zKillboard delay, rate limiter for ESI

**ESI Endpoint**: `/killmails/{killmail_id}/{hash}/`

**zKillboard Endpoint**: `/api/kills/characterID/{character_id}/`

**Rate Limits**:

- zKillboard: 10 seconds for same endpoint
- ESI: header-driven limiter via `esiClient`

---

### `worker-alliance-snapshots.ts`

**Purpose**: Records each alliance's member and corporation count for the
current UTC day into `alliance_snapshots`, one row per alliance per day. See
[alliance-snapshots.md](./alliance-snapshots.md).

**Usage**:

```bash
yarn snapshot:alliances
```

**Rust counterparts**: `yarn snapshot:alliances:rs`,
`yarn snapshot:corporations:rs` and `yarn update:alliance-counts:rs`
([`backend-rs/workers/`](../../../backend-rs/workers)). Each runs the same
single SQL statement as its Node script: the snapshots
`INSERT ... SELECT ... ON CONFLICT DO NOTHING`, the counts one `UPDATE` over
every alliance. `update:alliance-counts` is the only writer of
`alliances.member_count` and `corporation_count`.

---

### `worker-alliance-corporations.ts` ⭐ NEW

**Purpose**: Fetches corporation IDs belonging to alliances from ESI and adds them to `esi_esi_corporation_info_queue`.

**Usage**:

```bash
yarn worker:alliance-corporations
```

**Queue**: `esi_alliance_corporations_queue`

**Concurrency**: 5 (processes 5 alliances simultaneously)

**How it works**:

1. Gets alliance ID from queue
2. Fetches alliance's corporation IDs from ESI (`/alliances/{alliance_id}/corporations/`)
3. Adds each corporation ID to `esi_corporation_info_queue`
4. Thus `worker-info-corporations.ts` processes these IDs

**ESI Endpoint**: `/alliances/{alliance_id}/corporations/`

**Rate Limit**: header-driven limiter via `esiClient`

**Next Step**: Processed by `worker-info-corporations.ts`

**Rust counterpart**: `yarn worker:alliance-corporations:rs`
([`backend-rs/workers/worker-alliance-corporations`](../../../backend-rs/workers/worker-alliance-corporations)).
Same queues, messages and log lines; it publishes through a confirm-mode
channel and, if that channel is lost, leaves the message unsettled so the
broker redelivers it after the worker reconnects.

---

## Other Scripts

### `sync-character-killmails.ts`

**Purpose**: Directly synchronizes killmails for a specific character (without using queue).

**Usage**:

```bash
yarn sync:character <characterId> [maxPages]
```

**Example**:

```bash
yarn sync:character 365974960 50     # 50 pages (10,000 killmails)
yarn sync:character 365974960 999    # ALL history
```

**How it works**:

1. Fetches killmail IDs from zKillboard
2. Gets details from ESI for each killmail
3. Saves directly to database
4. Shows progress

**Note**: Useful for small tasks. Worker system should be preferred for large tasks.

---

## Workflows

### 1. Killmail Enrichment Workflow

**Purpose**: Complete missing entity information from killmails

```mermaid
flowchart TB
    Scan["<code>yarn scan:entities:rs</code><br/><i>scans killmails for gaps</i>"]

    Scan --> QChar["character_enrichment_queue"]
    Scan --> QCorp["corporation_enrichment_queue"]

    QChar --> WChar["<code>worker:info:characters</code>"]
    QCorp --> WCorp["<code>worker:info:corporations</code>"]

    WChar & WCorp --> DB[("PostgreSQL<br/><i>characters · corporations<br/>alliances · types</i>")]
```

**Steps**:

1. `yarn scan:entities:rs` - Detect missing entities in killmails
2. `yarn worker:info:characters` - Fetch character information
3. `yarn worker:info:corporations` - Fetch corporation information
4. `yarn worker:info:alliances` - Fetch alliance information
5. `yarn worker:info:types` - Fetch type information

---

### 2. User Killmail Sync Workflow

**Purpose**: Synchronize users' killmails

```mermaid
flowchart TB
    Q["<code>yarn queue:character</code><br/><i>adds users to the queue</i>"]
    --> Queue["killmail_sync_queue"]
    --> W["<code>worker:zkillboard</code><br/><i>fetches from zKillboard</i>"]
    --> DB[("PostgreSQL<br/><i>killmails</i>")]
```

**Steps**:

1. `yarn queue:character` - Add users to queue
2. `yarn worker:zkillboard` - Fetch and save killmails

---

### 3. Alliance Corporation Enrichment Workflow ⭐ NEW

**Purpose**: Add all corporations belonging to alliances to database

```mermaid
flowchart TB
    Q1["<code>yarn queue:alliance-corporations</code><br/><i>adds alliances from the DB</i>"]
    --> Queue1["alliance_corporation_queue"]
    --> W1["<code>worker:alliance-corporations</code><br/><i>fetches each alliance's corp IDs from ESI</i>"]
    --> Queue2["corporation_enrichment_queue"]
    --> W2["<code>worker:info:corporations</code><br/><i>fetches corporation info from ESI</i>"]
    --> DB[("PostgreSQL<br/><i>corporations</i>")]
```

**Steps**:

1. `yarn queue:alliance-corporations` - Add alliance IDs to queue
2. `yarn worker:alliance-corporations` - Get corp IDs for each alliance and add to queue
3. `yarn worker:info:corporations` - Fetch and save corporation information

---

## Rate Limiting

### ESI Rate Limiter

**File**: `src/services/rate-limiter.ts`

**Settings**:

- Upper bound: `ESI_MAX_RPS` (default 50). ESI publishes no single req/sec ceiling; the limiter finds the real rate from response headers (route-group token buckets and the error limit)
- A 420/429 brakes the process; the worker requeues at once and the limiter holds requests back

**Usage**: Every ESI request goes through `esiClient.get`, which takes a limiter slot automatically

```typescript
const response = await esiClient.get<Type>(`/latest/universe/types/${id}/`);
```

### zKillboard Rate Limiting

**Rule**: 10 second wait for same endpoint

**Implementation**: Manual delay in `zkillboard.ts` service

---

## RabbitMQ Queue System

### Queue Properties

- **Durable**: true (messages don't get lost after RabbitMQ restart)
- **Priority**: 0-10 priority system
- **Prefetch**: Different for each worker (concurrency control)

### Message Format

```typescript
interface EntityQueueMessage {
  entityId: number; // Entity ID to process
  queuedAt: string; // Queue time (ISO string)
  source: string; // Message source (e.g., "killmail_scan")
}
```

### Queue Names

| Queue Name                        | Purpose                       |
| --------------------------------- | ----------------------------- |
| `esi_alliance_info_queue`         | Fetch alliance information    |
| `esi_corporation_info_queue`      | Fetch corporation information |
| `esi_character_info_queue`        | Fetch character information   |
| `esi_type_info_queue`             | Fetch type information        |
| `zkillboard_character_queue`      | zKillboard killmail fetching  |
| `esi_alliance_corporations_queue` | Fetch alliance corp IDs       |

---

## Concurrency Settings

| Worker                  | Prefetch | Description                  |
| ----------------------- | -------- | ---------------------------- |
| enrichment-alliances    | 3        | Safe for ESI rate limit      |
| enrichment-corporations | 5        | Medium level concurrency     |
| enrichment-characters   | 10       | High concurrency             |
| enrichment-types        | 10       | High concurrency             |
| zkillboard-sync         | 2        | Due to zKillboard rate limit |
| alliance-corporations   | 5        | Safe for ESI rate limit      |

---

## Monitoring

### Worker Status

Worker status can be queried via GraphQL:

```graphql
query {
  workerStatus {
    queueName
    messageCount
    consumerCount
  }
}
```

### Logs

Each worker provides detailed log output:

- Startup information (queue name, prefetch)
- Processing progress (processed/added/skipped/errors)
- Completion summary
- Error details

---

## Best Practices

### 1. Start Workers in Order

For enrichment operations:

```bash
# 1. Scan entities and add to queue
yarn scan:entities:rs

# 2. Start workers (separate terminals)
yarn worker:info:alliances
yarn worker:info:corporations
yarn worker:info:characters
yarn worker:info:types
```

### 2. Alliance Corporation Enrichment

```bash
# 1. Add alliances to queue
yarn queue:alliance-corporations

# 2. Start workers (separate terminals)
yarn worker:alliance-corporations
yarn worker:info:corporations
```

### 3. In Case of Error

- If worker gets error, it nacks and requeues message
- Messages don't get lost because RabbitMQ messages are durable
- You can continue by restarting worker

### 4. Performance Monitoring

- Adjust concurrency values as needed
- If you get ESI rate limit error, decrease prefetch value
- Adjust database connection pool size according to worker count

---

## New Worker Template

```typescript
/**
 * [Worker Name] Worker
 * [Description]
 */

import { config } from '@config/config';
import prisma from '@services/prisma';
import { getRabbitMQChannel } from '@services/rabbitmq';

const QUEUE_NAME = 'your_queue_name';
const PREFETCH_COUNT = 5; // Concurrency

interface EntityQueueMessage {
  entityId: number;
  queuedAt: string;
  source: string;
}

async function yourWorker() {
  console.log('🚀 Your Worker Started');
  console.log(`📦 Queue: ${QUEUE_NAME}`);
  console.log(`⚡ Prefetch: ${PREFETCH_COUNT} concurrent\n`);

  try {
    const channel = await getRabbitMQChannel();

    await channel.assertQueue(QUEUE_NAME, {
      durable: true,
      arguments: { 'x-max-priority': 10 },
    });

    channel.prefetch(PREFETCH_COUNT);

    console.log('✅ Connected to RabbitMQ');
    console.log('⏳ Waiting for messages...\n');

    let totalProcessed = 0;
    let totalErrors = 0;

    channel.consume(
      QUEUE_NAME,
      async (msg) => {
        if (!msg) return;

        const message: EntityQueueMessage = JSON.parse(msg.content.toString());
        const entityId = message.entityId;

        try {
          // Processing logic goes here

          channel.ack(msg);
          totalProcessed++;
          console.log(`  ✅ [${totalProcessed}] Processed ${entityId}`);
        } catch (error) {
          totalErrors++;
          console.error(`  ❌ [${totalProcessed}] Error:`, error);
          channel.nack(msg, false, true); // Requeue
        }
      },
      { noAck: false },
    );
  } catch (error) {
    console.error('💥 Worker failed to start:', error);
    process.exit(1);
  }
}

yourWorker();
```

---

## Troubleshooting

### Worker Not Starting

- Check if RabbitMQ is running: `docker ps`
- Is RABBITMQ_URL correct in .env file?
- Is port 5672 open?

### ESI Rate Limit Error

- Decrease prefetch value
- Don't run multiple worker instances
- Check `ESI_MAX_RPS` and the limiter logs

### Database Connection Error

- Is PostgreSQL running?
- Is DATABASE_URL correct?
- Is connection pool size sufficient?

### Messages Not Being Processed

- Check if worker is running
- Check if messages exist in queue: GraphQL `workerStatus` query
- Is consumer count > 0?

---

## Future Improvements

1. **Dead Letter Queue**: Separate queue for failed messages
2. **Retry Strategy**: Automatic retry with exponential backoff
3. **Worker Health Checks**: Prometheus metrics
4. **Dynamic Scaling**: Automatic worker scaling based on queue length
5. **Dashboard**: RabbitMQ Management UI integration
