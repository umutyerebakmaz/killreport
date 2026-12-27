//! The reusable half of a worker: what happens to one message.
//!
//! A worker implements [`Worker`] (its constants and `handle`); the runner
//! parses the body, counts, logs and settles. It never branches on queue name
//! or worker type, and the failure path is only `mq::handle_worker_error`.

use std::future::Future;

mod message;
mod prefetch;
mod process;
mod publisher;
mod run;
mod shutdown;
mod totals;

pub use message::EntityQueueMessage;
pub use process::{process_one, Settled};
pub use publisher::{Context, Publisher, PublisherLost};
pub use run::{args, init, run, Resources};
pub use totals::Totals;

/// What one message came to.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Outcome {
    /// An info worker inserted a new row.
    Created,
    /// An info worker updated an existing row.
    Updated,
    /// A fan-out worker published this many messages; 0 is allowed.
    Queued(u64),
    /// A worker wrote the database and also published this many messages.
    /// Unlike `Queued(0)`, publishing nothing is the normal case, not a
    /// warning.
    Saved { queued: u64 },
    /// The worker looked and left the row as it was, e.g. a type with no
    /// Jita orders keeps its last price. Counted apart, never a warning.
    Unchanged,
    /// A worker wrote its row and published what hangs under it: both are
    /// counted, and the line says what happened to the row.
    Chained { row: Row, queued: u64 },
}

/// What an upsert did to the one row it names.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Row {
    Created,
    Updated,
    /// Every value was already there, so nothing was written.
    Unchanged,
}

impl Row {
    /// Reads `INSERT … ON CONFLICT DO UPDATE … WHERE … IS DISTINCT FROM …
    /// RETURNING (xmax = 0)`: `xmax` is 0 only for a row the statement
    /// inserted, and no row comes back when the `WHERE` skipped the update.
    pub fn from_upsert(inserted: Option<bool>) -> Self {
        match inserted {
            Some(true) => Self::Created,
            Some(false) => Self::Updated,
            None => Self::Unchanged,
        }
    }
}

impl From<Row> for Outcome {
    fn from(row: Row) -> Self {
        match row {
            Row::Created => Self::Created,
            Row::Updated => Self::Updated,
            Row::Unchanged => Self::Unchanged,
        }
    }
}

/// What one successful `handle` reports back.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Processed {
    pub outcome: Outcome,
    /// The worker's own part of the success line, after the counter.
    pub detail: String,
}

/// One worker: a queue, and what to do with one entity ID from it.
pub trait Worker: Send + Sync + 'static {
    const QUEUE_NAME: &'static str;
    /// The queues a worker publishes to, declared at connect and logged at
    /// startup. Empty for a worker that only writes the database.
    const OUTPUT_QUEUES: &'static [&'static str] = &[];
    const CONSUMER_TAG: &'static str;
    /// Logged once at startup.
    const STARTED: &'static str;
    /// The plural in "waiting for ...".
    const WAITING_FOR: &'static str;
    /// The singular in the failure context ("alliance 99000001").
    const ENTITY: &'static str;

    /// Handle one entity: fetch it from ESI, then save it or publish what it
    /// leads to through `ctx`. Errors go down the shared failure path,
    /// except [`PublisherLost`], which leaves the message for redelivery.
    fn handle(
        &self,
        id: i32,
        ctx: &Context<'_>,
    ) -> impl Future<Output = anyhow::Result<Processed>> + Send;

    /// Read the queue body into a message. The default is
    /// [`EntityQueueMessage::parse`]; a worker whose queue carries its own
    /// shape (the zKillboard history queue's `characterId`) overrides this.
    /// A body that does not parse goes down the shared failure path.
    fn parse_message(body: &[u8]) -> Result<EntityQueueMessage, serde_json::Error> {
        EntityQueueMessage::parse(body)
    }

    /// Handle a whole message. The default hands [`Worker::handle`] its ID;
    /// a worker that needs another field of the message (the killmail syncs
    /// read `fullSync`) overrides this instead.
    fn handle_message(
        &self,
        message: &EntityQueueMessage,
        ctx: &Context<'_>,
    ) -> impl Future<Output = anyhow::Result<Processed>> + Send {
        self.handle(message.entity_id, ctx)
    }

    /// Handle a message whose body carries fields [`EntityQueueMessage`] does
    /// not, such as the parent IDs of a topology message. `message` is what
    /// [`Worker::parse_message`] made of the same `body`; the default ignores
    /// the body.
    fn handle_body(
        &self,
        _body: &[u8],
        message: &EntityQueueMessage,
        ctx: &Context<'_>,
    ) -> impl Future<Output = anyhow::Result<Processed>> + Send {
        self.handle_message(message, ctx)
    }

    /// The drained-queue summary line.
    /// The unchanged count appears only when there is one, so a worker that
    /// never reports [`Outcome::Unchanged`] keeps its line as it was.
    fn summary(totals: &Totals) -> String {
        let unchanged = match totals.unchanged() {
            0 => String::new(),
            n => format!(", {n} unchanged"),
        };
        format!(
            "📊 final: {} processed ({} created, {} updated{unchanged}, {} errors)",
            totals.processed(),
            totals.created(),
            totals.updated(),
            totals.errors()
        )
    }
}

/// `  ✅ [n]<detail> (created|updated)` for an info worker; for a fan-out
/// worker `  ✅ [n]<detail>`, or `  ⚠️  [n]<detail>` when nothing was queued;
/// for a worker that saves, `  ✅ [n]<detail>` whatever it queued; for one
/// that left the row alone, `  - [n]<detail>`.
pub fn success_line(n: u64, processed: &Processed) -> String {
    let detail = &processed.detail;
    let outcome = match processed.outcome {
        Outcome::Chained { row, .. } => row.into(),
        ref other => other.clone(),
    };
    match outcome {
        Outcome::Created => format!("  ✅ [{n}]{detail} (created)"),
        Outcome::Updated => format!("  ✅ [{n}]{detail} (updated)"),
        Outcome::Queued(0) => format!("  ⚠️  [{n}]{detail}"),
        Outcome::Queued(_) | Outcome::Saved { .. } | Outcome::Chained { .. } => {
            format!("  ✅ [{n}]{detail}")
        }
        Outcome::Unchanged => format!("  - [{n}]{detail}"),
    }
}

/// The worker's own queue, then its output queues if it has any.
pub fn queues_to_declare<W: Worker>() -> Vec<&'static str> {
    std::iter::once(W::QUEUE_NAME)
        .chain(W::OUTPUT_QUEUES.iter().copied())
        .collect()
}
