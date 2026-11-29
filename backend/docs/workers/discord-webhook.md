# Discord webhook delivery

Posts a freshly saved killmail to every Discord webhook whose watched
character, corporation or alliance took part in it.

## Flow

1. `saveKillmail` ([`killmail-writer.ts`](../../src/services/killmail-writer.ts))
   stores a killmail. Inside its `publish` block, right after `NEW_KILLMAIL`,
   it publishes `{ killmailId }` to `discord_webhook_queue`. A killmail that
   was already stored (existence check or `P2002`) returns earlier and
   publishes nothing, and a backfill (`publish: false`) stays silent.
2. [`worker-discord-webhook.ts`](../../src/workers/worker-discord-webhook.ts)
   consumes the queue (`PREFETCH_COUNT = 5`) and calls `deliverKillmail`
   ([`discord-delivery.ts`](../../src/services/discord-webhook/discord-delivery.ts)).
3. `deliverKillmail` loads the killmail, victim and attackers, finds the
   enabled webhooks that match any party, plans one delivery per distinct URL,
   builds the embed and posts it through
   [`discord-client.ts`](../../src/services/discord-webhook/discord-client.ts).
4. A successful post sets `discord:sent:{killmailId}:{urlHash}` in Redis
   (`SET key 1 EX 86400 NX`, Redis 6.0 has no `GETDEL`), so a retried message
   never posts twice to the same webhook.

Run it with `yarn worker:discord-webhook`. It is a continuously running worker
and has no `cron_restart`.

## The Rust worker

`yarn worker:discord-webhook:rs` runs
[`backend-rs/workers/worker-discord-webhook`](../../../backend-rs/workers/worker-discord-webhook/),
the Rust counterpart. It reads the same queue and message, matches webhooks by
the same rules and posts the same card: the fixtures in its `tests/fixtures/embed/`
are the Node `buildKillmailEmbed` output and the tests require an exact match.
It uses the same `discord:sent:*` keys, so the Node and Rust workers can run
side by side without either posting a card the other already sent.

Two differences:

- **Prefetch** follows the runner's shared rule,
  `max(ESI_PREFETCH, ceil(ESI_MAX_RPS / 2))` (25 with the defaults), not the
  Node worker's fixed 5.
- **Long names cut in the middle of an emoji** end in U+FFFD where Node keeps
  half a surrogate pair, which a Rust `String` cannot hold.

Discord is not ESI, so the Rust worker has its own HTTP client and does not
go through `esiClient` or the shared limiter. With no limiter to pace it, the
client serializes posts per webhook URL, 429 waits included: during a big
fight, 25 messages for one tracked alliance post to its webhook one after
another instead of racing each other into Discord's per-webhook rate limit.
Different webhooks still post in parallel. It sends a
`DiscordBot (<repo url>, <version>)` User-Agent, as Discord asks.

## A failed sent marker

When the post succeeds but writing the Redis marker fails, both workers log
the failure and treat the delivery as done. Throwing would retry the message
and post the card to the channel a second time. When reading the marker fails
_before_ a post, the message does go down the retry path: nothing has been
sent yet, so a retry is safe.

## The two age rules

A killmail is delivered to a webhook only if both hold:

- `killmail_time >= active_since` of the webhook, so a new webhook never
  replays history;
- `killmail_time >= now - 60 minutes`, so a backlog or a long outage never
  floods a channel with old kills.

## Outcome mapping

| Discord outcome | Meaning                             | What happens                                          |
| --------------- | ----------------------------------- | ----------------------------------------------------- |
| `ok`            | Posted                              | Redis sent marker set                                 |
| `disable`       | The webhook is gone or unauthorised | Every row with that URL gets `disabled_at`            |
| `drop`          | Discord refused this payload        | Logged as an error, not retried                       |
| `transient`     | 5xx, timeout or rate-limit budget   | Counted, then `DiscordDeliveryError` after the others |

`DiscordDeliveryError` goes to `handleWorkerError`, so the message retries
through the shared wait queue and parks after five attempts. Deliveries that
already succeeded are skipped on the retry by the Redis marker.

## Never log the URL

The webhook URL is a credential. It never appears in a GraphQL response, a log
line, an error message, a queue message or a Redis key. Logs name webhooks by
database id, and the Redis key carries a hash of the URL.

## Related

- [systemd reference](../ops/systemd.md)
- [Worker documentation](worker-documentation.md)
