# Character Killmail Sync - Quick Reference

```bash
# Queue one or more characters
yarn queue:character:rs <id1> <id2> <id3>

# Or every logged-in user's character
yarn queue:zkillboard:rs

# The worker imports them
yarn worker:zkillboard:rs
```

The worker compares zKillboard's monthly statistics with the database and walks
only the months that are missing something, so running it again is cheap. It
saves the killmails straight from zKillboard's pages and makes no ESI request.
zKillboard allows one request every 10 seconds, which sets the pace for a pilot
with a long history.

It also queues the characters, corporations, alliances and types those killmails
name but the database does not have. Run the `worker:info:*:rs` workers to fetch
them.

## A Single Killmail

```bash
yarn fetch:killmail:rs <killmailId> <killmailHash>
```

The hash is on the killmail's zKillboard page, in its ESI link.

## Troubleshooting

| Problem               | Solution                                                |
| --------------------- | ------------------------------------------------------- |
| No killmails found    | Verify the character ID at zkillboard.com               |
| Worker not processing | Check RabbitMQ: `sudo systemctl status rabbitmq-server` |

See [character-killmail-worker.md](./character-killmail-worker.md) for the older
documentation.
