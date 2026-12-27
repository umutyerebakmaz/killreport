//! What the nine universe worker crates' tests share. Not a test of this
//! crate: each worker includes it with `#[path]`, next to the fixture it
//! shares the same way (`fixtures/universe.sql`).
#![allow(dead_code)]

use std::sync::Mutex;

use esi::{EsiClient, RateLimiter};
use futures_util::future::BoxFuture;
use mq::EntityMessage;
use runner::{Context, Outcome, Publisher, PublisherLost, Worker};
use serde_json::Value;
use sqlx::PgPool;
use wiremock::matchers::{method, path};
use wiremock::{Mock, MockServer, ResponseTemplate};

/// A mock ESI that answers one path.
pub struct Esi {
    server: MockServer,
}

impl Esi {
    pub async fn answers(esi_path: &str, response: ResponseTemplate) -> Self {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path(esi_path))
            .respond_with(response)
            .mount(&server)
            .await;
        Self { server }
    }

    pub async fn finds(esi_path: &str, body: &Value) -> Self {
        Self::answers(esi_path, ResponseTemplate::new(200).set_body_json(body)).await
    }

    pub async fn fails(esi_path: &str, status: u16) -> Self {
        Self::answers(esi_path, ResponseTemplate::new(status)).await
    }

    pub fn client(&self) -> EsiClient {
        EsiClient::with_base_url(RateLimiter::new(50), self.server.uri())
    }

    pub async fn requests(&self) -> usize {
        self.server.received_requests().await.unwrap().len()
    }
}

/// Records every raw body per queue, or loses its channel on one queue.
#[derive(Default)]
pub struct Recorder {
    pub lost_on: Option<&'static str>,
    sent: Mutex<Vec<(String, Value)>>,
}

impl Recorder {
    pub fn losing(queue: &'static str) -> Self {
        Self {
            lost_on: Some(queue),
            ..Self::default()
        }
    }

    /// What went to `queue`, without the envelope's timestamp.
    pub fn sent(&self, queue: &str) -> Vec<Value> {
        let mut bodies: Vec<Value> = self
            .sent
            .lock()
            .unwrap()
            .iter()
            .filter(|(to, _)| to == queue)
            .map(|(_, body)| body.clone())
            .collect();
        for body in &mut bodies {
            body.as_object_mut().unwrap().remove("queuedAt").unwrap();
        }
        bodies
    }

    pub fn count(&self) -> usize {
        self.sent.lock().unwrap().len()
    }
}

impl Publisher for Recorder {
    fn publish<'a>(
        &'a self,
        _queue: &'a str,
        _messages: &'a [EntityMessage],
        _priority: Option<u8>,
    ) -> BoxFuture<'a, anyhow::Result<u64>> {
        panic!("the universe workers send no entity messages")
    }

    fn publish_killmails<'a>(
        &'a self,
        _queue: &'a str,
        _source: &'static str,
        _ids: &'a [i32],
    ) -> BoxFuture<'a, anyhow::Result<u64>> {
        panic!("the universe workers send no killmails")
    }

    fn publish_bodies<'a>(
        &'a self,
        queue: &'a str,
        bodies: &'a [Vec<u8>],
    ) -> BoxFuture<'a, anyhow::Result<u64>> {
        Box::pin(async move {
            if self.lost_on == Some(queue) {
                return Err(PublisherLost.into());
            }
            let mut sent = self.sent.lock().unwrap();
            for body in bodies {
                sent.push((queue.to_owned(), serde_json::from_slice(body)?));
            }
            Ok(bodies.len() as u64)
        })
    }
}

/// One delivery the way `runner::process_one` hands it over.
pub async fn deliver<W: Worker>(
    worker: &W,
    body: &Value,
    publisher: &Recorder,
) -> anyhow::Result<Outcome> {
    let body = body.to_string().into_bytes();
    let message = W::parse_message(&body)?;
    let processed = worker
        .handle_body(&body, &message, &Context::new(publisher))
        .await?;
    Ok(processed.outcome)
}

/// The Forge, Kimotoro, Jita and Perimeter: the parents a celestial needs.
pub async fn seed_systems(pool: &PgPool) {
    sqlx::raw_sql(
        "INSERT INTO regions (region_id, name) VALUES (10000002, 'The Forge');
         INSERT INTO constellations (constellation_id, name, region_id)
         VALUES (20000020, 'Kimotoro', 10000002);
         INSERT INTO solar_systems (system_id, name, constellation_id)
         VALUES (30000142, 'Jita', 20000020), (30000140, 'Maurasi', 20000020);",
    )
    .execute(pool)
    .await
    .unwrap();
}

/// [`seed_systems`] and Jita IV, for its moons and belts.
pub async fn seed_planet(pool: &PgPool) {
    seed_systems(pool).await;
    sqlx::raw_sql(
        "INSERT INTO planets (planet_id, name, solar_system_id, orbit_index)
         VALUES (40009082, 'Jita IV', 30000142, 4);",
    )
    .execute(pool)
    .await
    .unwrap();
}

/// Every row of `table` as JSON.
pub async fn rows(pool: &PgPool, table: &str) -> Vec<Value> {
    let rows: Vec<String> = sqlx::query_scalar(&format!(
        "SELECT to_jsonb(t)::text FROM {table} t ORDER BY 1"
    ))
    .fetch_all(pool)
    .await
    .unwrap();
    rows.iter()
        .map(|row| serde_json::from_str(row).unwrap())
        .collect()
}

pub async fn execute(pool: &PgPool, sql: &str) {
    sqlx::raw_sql(sql).execute(pool).await.unwrap();
}
