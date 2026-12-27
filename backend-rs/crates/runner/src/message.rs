//! The queue message every info queue publisher sends.

use serde::Deserialize;

/// `{ "entityId": 99000001, "queuedAt": "...", "source": "queue-alliances" }`,
/// as any info-queue publisher sends it.
/// The ID is read as `entityId`, or under the name a queue gives it:
/// `killmailId` (`backfill_killmail_values_queue`), `userId` (the two
/// killmail sync queues). `fullSync` is read when present, false otherwise;
/// only the killmail sync workers look at it. `killmailHash` and `announce`
/// are read the same way, for the detail worker. Other fields are ignored rather
/// than refused, so a publisher that adds one does not break a worker.
#[derive(Debug, Deserialize, PartialEq, Eq)]
pub struct EntityQueueMessage {
    #[serde(rename = "entityId", alias = "killmailId", alias = "userId")]
    pub entity_id: i32,
    #[serde(default, rename = "fullSync")]
    pub full_sync: bool,
    /// The detail queue's hash (`esi_killmail_detail_queue`), absent on
    /// every other queue.
    #[serde(default, rename = "killmailHash")]
    pub killmail_hash: Option<String>,
    /// The detail queue's announce policy; false when absent.
    #[serde(default)]
    pub announce: bool,
}

impl EntityQueueMessage {
    /// A body that does not parse is a defect in the message: it goes down
    /// the shared failure path like any other, retried and then parked
    /// (spec, "Hata yolu").
    pub fn parse(body: &[u8]) -> Result<Self, serde_json::Error> {
        serde_json::from_slice(body)
    }

    /// The three universe root scans queue a bare integer (`30000142`), not
    /// JSON with an `entityId`.
    pub fn parse_plain_id(body: &[u8]) -> Result<Self, serde_json::Error> {
        serde_json::from_slice(body).map(Self::from_id)
    }

    /// A message that carries an ID and nothing else.
    pub fn from_id(entity_id: i32) -> Self {
        Self {
            entity_id,
            full_sync: false,
            killmail_hash: None,
            announce: false,
        }
    }
}
