//! `Worker::parse_message`: a worker may read its own queue message, and the
//! default stays `EntityQueueMessage::parse`.

use std::future::Future;
use std::sync::Mutex;

use futures_util::future::BoxFuture;
use lapin::types::FieldTable;
use mq::{EntityMessage, Settle};
use runner::{
    process_one, Context, EntityQueueMessage, Outcome, Processed, Publisher, Totals, Worker,
};

#[derive(Debug, Clone, PartialEq)]
enum Call {
    Ack,
    Nack { requeue: bool },
    Park,
}

struct Fake {
    body: Vec<u8>,
    calls: Mutex<Vec<Call>>,
}

impl Fake {
    fn new(body: &[u8]) -> Self {
        Self {
            body: body.to_vec(),
            calls: Mutex::new(Vec::new()),
        }
    }
    fn calls(&self) -> Vec<Call> {
        self.calls.lock().unwrap().clone()
    }
    fn record(&self, call: Call) {
        self.calls.lock().unwrap().push(call);
    }
}

impl Settle for Fake {
    fn headers(&self) -> Option<&FieldTable> {
        None
    }
    fn body(&self) -> &[u8] {
        &self.body
    }
    fn ack(&self) -> impl Future<Output = Result<(), lapin::Error>> + Send {
        self.record(Call::Ack);
        async { Ok(()) }
    }
    fn nack(&self, requeue: bool) -> impl Future<Output = Result<(), lapin::Error>> + Send {
        self.record(Call::Nack { requeue });
        async { Ok(()) }
    }
    fn park(&self) -> impl Future<Output = Result<(), lapin::Error>> + Send {
        self.record(Call::Park);
        async { Ok(()) }
    }
}

struct NoPublish;

impl Publisher for NoPublish {
    fn publish<'a>(
        &'a self,
        _queue: &'a str,
        _messages: &'a [EntityMessage],
        _priority: Option<u8>,
    ) -> BoxFuture<'a, anyhow::Result<u64>> {
        panic!("these workers publish nothing")
    }
    fn publish_killmails<'a>(
        &'a self,
        _queue: &'a str,
        _source: &'static str,
        _ids: &'a [i32],
    ) -> BoxFuture<'a, anyhow::Result<u64>> {
        panic!("these workers publish nothing")
    }
}

macro_rules! worker_consts {
    () => {
        const QUEUE_NAME: &'static str = "esi_fake_queue";
        const CONSUMER_TAG: &'static str = "fake";
        const STARTED: &'static str = "fake worker started";
        const WAITING_FOR: &'static str = "fakes";
        const ENTITY: &'static str = "fake";
    };
}

fn done() -> anyhow::Result<Processed> {
    Ok(Processed {
        outcome: Outcome::Updated,
        detail: " ok".into(),
    })
}

/// Reads `characterId` instead of `entityId`.
#[derive(Default)]
struct Custom {
    seen: Mutex<Vec<i32>>,
}

impl Worker for Custom {
    worker_consts!();

    fn parse_message(body: &[u8]) -> Result<EntityQueueMessage, serde_json::Error> {
        #[derive(serde::Deserialize)]
        struct Own {
            #[serde(rename = "characterId")]
            character_id: i32,
        }
        let own: Own = serde_json::from_slice(body)?;
        Ok(EntityQueueMessage {
            entity_id: own.character_id,
            full_sync: false,
            killmail_hash: None,
            announce: false,
        })
    }

    fn handle(
        &self,
        id: i32,
        _ctx: &Context<'_>,
    ) -> impl Future<Output = anyhow::Result<Processed>> + Send {
        self.seen.lock().unwrap().push(id);
        async { done() }
    }
}

/// Keeps the default `parse_message`.
#[derive(Default)]
struct Default_ {
    seen: Mutex<Vec<i32>>,
}

impl Worker for Default_ {
    worker_consts!();

    fn handle(
        &self,
        id: i32,
        _ctx: &Context<'_>,
    ) -> impl Future<Output = anyhow::Result<Processed>> + Send {
        self.seen.lock().unwrap().push(id);
        async { done() }
    }
}

#[tokio::test]
async fn custom_parse_message_is_used() {
    let (worker, settle, totals) = (
        Custom::default(),
        Fake::new(br#"{"characterId":7}"#),
        Totals::new(),
    );
    process_one(&worker, &settle, &totals, &Context::new(&NoPublish)).await;
    assert_eq!(*worker.seen.lock().unwrap(), vec![7]);
    assert_eq!(settle.calls(), vec![Call::Ack]);
}

#[tokio::test]
async fn default_parse_message_unchanged() {
    let (worker, settle, totals) = (
        Default_::default(),
        Fake::new(br#"{"entityId":5}"#),
        Totals::new(),
    );
    process_one(&worker, &settle, &totals, &Context::new(&NoPublish)).await;
    assert_eq!(*worker.seen.lock().unwrap(), vec![5]);
    assert_eq!(settle.calls(), vec![Call::Ack]);

    let (worker, settle, totals) = (
        Default_::default(),
        Fake::new(br#"{"userId":null}"#),
        Totals::new(),
    );
    process_one(&worker, &settle, &totals, &Context::new(&NoPublish)).await;
    assert!(worker.seen.lock().unwrap().is_empty());
    assert_eq!(settle.calls(), vec![Call::Nack { requeue: false }]);
    assert_eq!(totals.errors(), 1);
}

/// Reads a field `EntityQueueMessage` does not carry out of the raw body.
#[derive(Default)]
struct RawBody {
    seen: Mutex<Vec<(i32, Vec<u8>)>>,
}

impl Worker for RawBody {
    worker_consts!();

    async fn handle(&self, _id: i32, _ctx: &Context<'_>) -> anyhow::Result<Processed> {
        panic!("handle_body is the way in")
    }

    async fn handle_body(
        &self,
        body: &[u8],
        message: &EntityQueueMessage,
        _ctx: &Context<'_>,
    ) -> anyhow::Result<Processed> {
        self.seen
            .lock()
            .unwrap()
            .push((message.entity_id, body.to_vec()));
        done()
    }
}

#[tokio::test]
async fn handle_body_gets_the_raw_body() {
    let body = br#"{"entityId":5,"solarSystemId":9}"#;
    let (worker, settle, totals) = (RawBody::default(), Fake::new(body), Totals::new());
    process_one(&worker, &settle, &totals, &Context::new(&NoPublish)).await;
    assert_eq!(*worker.seen.lock().unwrap(), vec![(5, body.to_vec())]);
    assert_eq!(settle.calls(), vec![Call::Ack]);
}

#[tokio::test]
async fn a_publisher_without_raw_bodies_refuses_them() {
    let bodies = [b"1".to_vec()];
    assert!(NoPublish.publish_bodies("q", &bodies).await.is_err());
}
