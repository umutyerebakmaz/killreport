//! `load_day` and `handle` against a mock EVE Ref and a real PostgreSQL.
//! `market_history_needs` is loaded from its migration files in the order
//! `prisma migrate deploy` applies them, as `queue-market-history` tests do.
//! `sqlx::test` creates a throwaway database per test from `DATABASE_URL`'s
//! server; the database `DATABASE_URL` names is never touched.
//!
//! "Today" is fixed at 2025-03-20; the kill is on the day under test, its
//! victim flies type 34 and it carries one type 35 item, so the day needs
//! exactly 34 and 35.

use std::io::Write as _;

use bzip2::write::BzEncoder;
use bzip2::Compression;
use chrono::{Days, NaiveDate};
use futures_util::future::BoxFuture;
use mq::EntityMessage;
use queue_market_history::day_id;
use runner::{Context, Outcome, Publisher, Worker};
use sqlx::PgPool;
use wiremock::matchers::{header, method, path};
use wiremock::{Mock, MockServer, ResponseTemplate};
use worker_market_history::everef::{self, USER_AGENT};
use worker_market_history::{load_day, Loaded, MarketHistoryWorker};

/// Every migration that defines the function, oldest first.
const FUNCTION: [&str; 2] = [
    include_str!(
        "../../../../backend/prisma/migrations/20261130222802_market_history_needs/migration.sql"
    ),
    include_str!(
        "../../../../backend/prisma/migrations/20261130223243_market_history_needs_day_filter/migration.sql"
    ),
];

const HEADER: &str =
    "average,date,highest,lowest,order_count,volume,http_last_modified,region_id,type_id";

struct Nobody;

impl Publisher for Nobody {
    fn publish<'a>(
        &'a self,
        _queue: &'a str,
        _messages: &'a [EntityMessage],
        _priority: Option<u8>,
    ) -> BoxFuture<'a, anyhow::Result<u64>> {
        panic!("the market history worker publishes nothing")
    }
    fn publish_killmails<'a>(
        &'a self,
        _queue: &'a str,
        _source: &'static str,
        _ids: &'a [i32],
    ) -> BoxFuture<'a, anyhow::Result<u64>> {
        panic!("this worker publishes no killmails")
    }
}

fn today() -> NaiveDate {
    NaiveDate::from_ymd_opt(2025, 3, 20).unwrap()
}

fn days_ago(n: u64) -> NaiveDate {
    today().checked_sub_days(Days::new(n)).unwrap()
}

fn worker(pool: PgPool, server: &MockServer) -> MarketHistoryWorker {
    MarketHistoryWorker {
        pool,
        http: everef::client(),
        base_url: server.uri(),
        today,
    }
}

/// A kill at noon on `day` whose victim flies 34 and drops one 35, with the
/// needs function loaded.
async fn kill_on(pool: &PgPool, day: NaiveDate) {
    for sql in FUNCTION {
        sqlx::raw_sql(sql).execute(pool).await.unwrap();
    }
    sqlx::query(
        "INSERT INTO killmails (killmail_id, killmail_hash, killmail_time, solar_system_id, updated_at)
         VALUES (1, 'hash', $1::date + time '12:00', 30000142, CURRENT_TIMESTAMP)",
    )
    .bind(day)
    .execute(pool)
    .await
    .unwrap();
    sqlx::query(
        "INSERT INTO victims (killmail_id, corporation_id, ship_type_id, damage_taken)
         VALUES (1, 98000001, 34, 100)",
    )
    .execute(pool)
    .await
    .unwrap();
    sqlx::query(
        "INSERT INTO killmail_items (id, killmail_id, item_type_id, flag, singleton)
         VALUES (1, 1, 35, 5, 0)",
    )
    .execute(pool)
    .await
    .unwrap();
}

/// The day's file: 34 in Jita at 4.5, 35 only outside Jita, 36 in Jita but
/// needed by nobody.
fn file() -> Vec<u8> {
    let csv = format!(
        "{HEADER}\n\
         4.5,2025-03-10,5,4,7,200,2025-03-11T11:00:00Z,10000002,34\n\
         8,2025-03-10,9,7,2,10,2025-03-11T11:00:00Z,10000043,35\n\
         7,2025-03-10,8,6,2,10,2025-03-11T11:00:00Z,10000002,36\n"
    );
    let mut encoder = BzEncoder::new(Vec::new(), Compression::default());
    encoder.write_all(csv.as_bytes()).unwrap();
    encoder.finish().unwrap()
}

async fn serve(server: &MockServer, day: NaiveDate, response: ResponseTemplate) {
    Mock::given(method("GET"))
        .and(path(everef::path(day)))
        .respond_with(response)
        .expect(1)
        .mount(server)
        .await;
}

async fn rows(pool: &PgPool) -> Vec<(i32, NaiveDate, Option<f64>)> {
    sqlx::query_as("SELECT type_id, date, average FROM market_history ORDER BY type_id, date")
        .fetch_all(pool)
        .await
        .unwrap()
}

async fn load(pool: &PgPool, server: &MockServer, day: NaiveDate) -> Loaded {
    load_day(pool, &everef::client(), &server.uri(), day, today())
        .await
        .unwrap()
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "victims", "killmail_items", "market_history")
)]
async fn writes_average_and_null_for_needed_types(pool: PgPool) {
    let day = days_ago(10);
    kill_on(&pool, day).await;
    let server = MockServer::start().await;
    serve(
        &server,
        day,
        ResponseTemplate::new(200).set_body_bytes(file()),
    )
    .await;

    let processed = worker(pool.clone(), &server)
        .handle(day_id(day), &Context::new(&Nobody))
        .await
        .unwrap();

    assert_eq!(processed.outcome, Outcome::Saved { queued: 0 });
    assert_eq!(processed.detail, " 2025-03-10: 1 priced, 1 empty");
    assert_eq!(rows(&pool).await, [(34, day, Some(4.5)), (35, day, None)]);
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "victims", "killmail_items", "market_history")
)]
async fn ignores_types_nobody_needs(pool: PgPool) {
    let day = days_ago(10);
    kill_on(&pool, day).await;
    let server = MockServer::start().await;
    serve(
        &server,
        day,
        ResponseTemplate::new(200).set_body_bytes(file()),
    )
    .await;

    assert_eq!(
        load(&pool, &server, day).await,
        Loaded::Written {
            priced: 1,
            empty: 1
        }
    );
    assert!(rows(&pool).await.iter().all(|&(t, _, _)| t != 36));
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "victims", "killmail_items", "market_history")
)]
async fn recent_day_is_not_downloaded(pool: PgPool) {
    // A recent file can be a partial one: a 200 within the delay must not
    // turn into NULL rows for the types it does not list yet.
    let day = days_ago(2);
    kill_on(&pool, day).await;
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path(everef::path(day)))
        .respond_with(ResponseTemplate::new(200).set_body_bytes(file()))
        .expect(0)
        .mount(&server)
        .await;

    assert_eq!(load(&pool, &server, day).await, Loaded::NotYetPublished);
    let processed = worker(pool.clone(), &server)
        .handle(day_id(day), &Context::new(&Nobody))
        .await
        .unwrap();
    assert_eq!(processed.outcome, Outcome::Unchanged);
    assert!(rows(&pool).await.is_empty());
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "victims", "killmail_items", "market_history")
)]
async fn old_404_writes_nulls(pool: PgPool) {
    let day = days_ago(10);
    kill_on(&pool, day).await;
    let server = MockServer::start().await;
    serve(&server, day, ResponseTemplate::new(404)).await;

    assert_eq!(
        load(&pool, &server, day).await,
        Loaded::Missing { empty: 2 }
    );
    assert_eq!(rows(&pool).await, [(34, day, None), (35, day, None)]);
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "victims", "killmail_items", "market_history")
)]
async fn rerun_is_a_no_op(pool: PgPool) {
    let day = days_ago(10);
    kill_on(&pool, day).await;
    let server = MockServer::start().await;
    // Downloaded once: the second run finds nothing left to write.
    serve(
        &server,
        day,
        ResponseTemplate::new(200).set_body_bytes(file()),
    )
    .await;

    load(&pool, &server, day).await;
    let first = rows(&pool).await;
    assert_eq!(
        load(&pool, &server, day).await,
        Loaded::Written {
            priced: 0,
            empty: 0
        }
    );
    assert_eq!(rows(&pool).await, first);
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "victims", "killmail_items", "market_history")
)]
async fn sends_user_agent(pool: PgPool) {
    assert_eq!(
        USER_AGENT,
        "Killreport - github.com/umutyerebakmaz/killreport"
    );
    let day = days_ago(10);
    kill_on(&pool, day).await;
    let server = MockServer::start().await;
    // Without the header wiremock answers 404, which for an old day would
    // read as a missing file.
    Mock::given(method("GET"))
        .and(path(everef::path(day)))
        .and(header("user-agent", USER_AGENT))
        .respond_with(ResponseTemplate::new(200).set_body_bytes(file()))
        .expect(1)
        .mount(&server)
        .await;

    assert_eq!(
        load(&pool, &server, day).await,
        Loaded::Written {
            priced: 1,
            empty: 1
        }
    );
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "victims", "killmail_items", "market_history")
)]
async fn boundary_three_days_ago_is_not_yet_published(pool: PgPool) {
    let day = days_ago(3);
    kill_on(&pool, day).await;
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path(everef::path(day)))
        .respond_with(ResponseTemplate::new(200).set_body_bytes(file()))
        .expect(0)
        .mount(&server)
        .await;

    assert_eq!(load(&pool, &server, day).await, Loaded::NotYetPublished);
    assert!(rows(&pool).await.is_empty());
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "victims", "killmail_items", "market_history")
)]
async fn boundary_four_days_ago_is_downloaded(pool: PgPool) {
    let day = days_ago(4);
    kill_on(&pool, day).await;
    let server = MockServer::start().await;
    serve(
        &server,
        day,
        ResponseTemplate::new(200).set_body_bytes(file()),
    )
    .await;

    assert_eq!(
        load(&pool, &server, day).await,
        Loaded::Written {
            priced: 1,
            empty: 1
        }
    );
}

#[sqlx::test(
    migrations = false,
    fixtures("killmails", "victims", "killmail_items", "market_history")
)]
async fn boundary_404_four_days_ago_is_missing(pool: PgPool) {
    let day = days_ago(4);
    kill_on(&pool, day).await;
    let server = MockServer::start().await;
    serve(&server, day, ResponseTemplate::new(404)).await;

    assert_eq!(
        load(&pool, &server, day).await,
        Loaded::Missing { empty: 2 }
    );
    assert_eq!(rows(&pool).await, [(34, day, None), (35, day, None)]);
}
