//! `import_character` against a fake zKillboard (wiremock), a real
//! PostgreSQL (`sqlx::test`) and, when `REDIS_URL` is set, a real Redis.
//! Every test uses its own character ID, so the Redis keys never collide
//! with another test or a real run; only `zkillboard:*` keys of those IDs
//! are touched.

use std::sync::atomic::{AtomicI32, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use chrono::{NaiveDate, NaiveDateTime};
use futures_util::future::BoxFuture;
use mq::{EntityMessage, HttpStatusError};
use redis::aio::ConnectionManager;
use runner::{Context, Publisher};
use serde_json::{json, Value};
use sqlx::PgPool;
use wiremock::matchers::{method, path, path_regex};
use wiremock::{Mock, MockServer, ResponseTemplate};
use worker_zkillboard::import::{import_character, Imported, ZkillboardWorker, HARD_CEILING};
use worker_zkillboard::message;
use worker_zkillboard::page::save_page;
use worker_zkillboard::{Spacer, ZkillClient};

type Call = (String, Vec<i32>, Option<u8>);

/// Records (queue, entity ids, priority) of every entity publish.
#[derive(Default)]
struct Recorder {
    calls: Mutex<Vec<Call>>,
}

impl Recorder {
    fn calls(&self) -> Vec<Call> {
        self.calls.lock().unwrap().clone()
    }
}

impl Publisher for Recorder {
    fn publish<'a>(
        &'a self,
        queue: &'a str,
        messages: &'a [EntityMessage],
        priority: Option<u8>,
    ) -> BoxFuture<'a, anyhow::Result<u64>> {
        Box::pin(async move {
            self.calls.lock().unwrap().push((
                queue.to_owned(),
                messages.iter().map(|m| m.entity_id).collect(),
                priority,
            ));
            Ok(messages.len() as u64)
        })
    }

    fn publish_killmails<'a>(
        &'a self,
        queue: &'a str,
        _source: &'static str,
        _ids: &'a [i32],
    ) -> BoxFuture<'a, anyhow::Result<u64>> {
        panic!("the import announces nothing, got a killmail publish to {queue}")
    }
}

/// A character ID no other test in this run, and likely no other run, uses.
fn unique_id() -> i32 {
    static NEXT: AtomicI32 = AtomicI32::new(0);
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .subsec_nanos();
    let base = 1_900_000_000 + (nanos % 10_000_000) as i32 * 10;
    base + NEXT.fetch_add(1, Ordering::SeqCst)
}

async fn redis() -> Option<ConnectionManager> {
    let url = std::env::var("REDIS_URL").ok().filter(|u| !u.is_empty())?;
    let client = redis::Client::open(url).unwrap();
    Some(ConnectionManager::new(client).await.unwrap())
}

async fn get(conn: &ConnectionManager, key: &str) -> Option<String> {
    redis::cmd("GET")
        .arg(key)
        .query_async(&mut conn.clone())
        .await
        .unwrap()
}

async fn set(conn: &ConnectionManager, key: &str, value: &str) {
    let _: () = redis::cmd("SET")
        .arg(key)
        .arg(value)
        .arg("EX")
        .arg(60)
        .query_async(&mut conn.clone())
        .await
        .unwrap();
}

/// Removes this character's keys, and only those.
async fn clean(conn: &ConnectionManager, character_id: i32, months: &[&str]) {
    let mut keys = vec![
        format!("zkillboard:import:{character_id}"),
        format!("zkillboard:resume:{character_id}"),
    ];
    keys.extend(
        months
            .iter()
            .map(|m| format!("zkillboard:walked:{character_id}:{m}")),
    );
    let _: i64 = redis::cmd("DEL")
        .arg(&keys)
        .query_async(&mut conn.clone())
        .await
        .unwrap();
}

fn worker(
    pool: PgPool,
    server: &MockServer,
    redis: Option<ConnectionManager>,
    budget: Duration,
) -> ZkillboardWorker {
    spaced_worker(
        pool,
        server,
        redis,
        budget,
        Spacer::new(None, Duration::from_millis(1)),
    )
}

fn spaced_worker(
    pool: PgPool,
    server: &MockServer,
    redis: Option<ConnectionManager>,
    budget: Duration,
    spacer: Spacer,
) -> ZkillboardWorker {
    ZkillboardWorker {
        pool,
        client: ZkillClient::new(&server.uri(), spacer),
        redis,
        budget,
        ceiling: HARD_CEILING,
    }
}

async fn ttl(conn: &ConnectionManager, key: &str) -> i64 {
    redis::cmd("TTL")
        .arg(key)
        .query_async(&mut conn.clone())
        .await
        .unwrap()
}

const BUDGET: Duration = Duration::from_secs(600);

fn month(year: i32, month: u32, destroyed: i64, lost: i64) -> (String, Value) {
    (
        format!("{year}{month:02}"),
        json!({"year": year, "month": month, "shipsDestroyed": destroyed, "shipsLost": lost}),
    )
}

async fn mount_stats(server: &MockServer, character_id: i32, months: &[(String, Value)]) {
    let months: serde_json::Map<String, Value> = months.iter().cloned().collect();
    let body = if months.is_empty() {
        json!({})
    } else {
        json!({ "months": months })
    };
    Mock::given(method("GET"))
        .and(path(format!("/stats/characterID/{character_id}/")))
        .respond_with(ResponseTemplate::new(200).set_body_json(body))
        .mount(server)
        .await;
}

async fn mount_page(server: &MockServer, url_path: String, body: Value) {
    Mock::given(method("GET"))
        .and(path(url_path))
        .respond_with(ResponseTemplate::new(200).set_body_json(body))
        .mount(server)
        .await;
}

/// 200 elements the page saver counts as invalid: a full page that writes
/// nothing, so a 100-page walk stays fast.
fn full_page() -> Value {
    Value::Array(vec![json!({}); 200])
}

/// The paths zKillboard was asked for, stats excluded, in order.
async fn page_requests(server: &MockServer) -> Vec<String> {
    server
        .received_requests()
        .await
        .unwrap()
        .into_iter()
        .map(|r| r.url.path().to_owned())
        .filter(|p| !p.starts_with("/stats/"))
        .collect()
}

fn now() -> NaiveDateTime {
    NaiveDate::from_ymd_opt(2026, 11, 29)
        .unwrap()
        .and_hms_opt(10, 0, 0)
        .unwrap()
}

/// One kill by `character_id` in October 2026, already in the database.
async fn seed_october_kill(pool: &PgPool, character_id: i32) {
    sqlx::query(
        "INSERT INTO types (id, name, group_id, updated_at) VALUES (587, 'Rifter', 25, now())",
    )
    .execute(pool)
    .await
    .unwrap();
    let element = json!({
        "killmail_id": 1,
        "killmail_time": "2026-10-15T12:00:00Z",
        "solar_system_id": 30000142,
        "victim": {
            "character_id": 2001,
            "corporation_id": 98000002,
            "damage_taken": 200,
            "ship_type_id": 587,
            "items": []
        },
        "attackers": [{
            "character_id": character_id,
            "corporation_id": 98000001,
            "damage_done": 200,
            "final_blow": true,
            "security_status": 0.5,
            "ship_type_id": 587
        }],
        "zkb": { "hash": "hash1" }
    });
    save_page(pool, &Recorder::default(), &[element], now())
        .await
        .unwrap();
}

/// `kill_date_prices`, which the writer prices every type with, loaded from
/// its migration file.
async fn load_kill_date_prices(pool: &PgPool) {
    sqlx::raw_sql(include_str!(
        "../../../../backend/prisma/migrations/20261226201332_kill_date_prices_history_fallback/migration.sql"
    ))
    .execute(pool)
    .await
    .unwrap();
}

macro_rules! import_test {
    ($name:ident, |$p:ident| $body:block) => {
        #[sqlx::test(
            migrations = false,
            fixtures(
                "killmails",
                "victims",
                "attackers",
                "killmail_items",
                "killmail_filters",
                "character_kill_stats",
                "corporation_kill_stats",
                "alliance_kill_stats",
                "regions",
                "constellations",
                "solar_systems",
                "types",
                "item_groups",
                "categories",
                "market_prices",
                "market_history",
                "characters",
                "corporations",
                "alliances",
                "killmail_refs"
            )
        )]
        async fn $name($p: PgPool) {
            load_kill_date_prices(&$p).await;
            $body
        }
    };
}

import_test!(walks_only_missing_months_newest_first, |pool| {
    let id = unique_id();
    seed_october_kill(&pool, id).await;
    let server = MockServer::start().await;
    mount_stats(
        &server,
        id,
        &[
            month(2026, 9, 2, 0),
            month(2026, 10, 1, 0),
            month(2026, 11, 3, 1),
        ],
    )
    .await;
    for m in [9, 11] {
        mount_page(
            &server,
            format!("/characterID/{id}/year/2026/month/{m}/page/1/"),
            json!([]),
        )
        .await;
    }
    let redis = redis().await;
    let w = worker(pool, &server, redis.clone(), BUDGET);
    let recorder = Recorder::default();

    let imported = import_character(&w, id, &Context::new(&recorder), Instant::now())
        .await
        .unwrap();

    let Imported::Done { months, short, .. } = imported else {
        panic!("expected Done, got {imported:?}");
    };
    assert_eq!(months, 2);
    // Empty pages saved nothing, so both months are still short.
    assert_eq!(short, vec![(2026, 11), (2026, 9)]);
    assert_eq!(
        page_requests(&server).await,
        vec![
            format!("/characterID/{id}/year/2026/month/11/page/1/"),
            format!("/characterID/{id}/year/2026/month/9/page/1/"),
        ]
    );
    assert!(recorder.calls().is_empty());
    if let Some(conn) = redis {
        assert!(get(&conn, &format!("zkillboard:walked:{id}:202611"))
            .await
            .is_some());
        assert!(get(&conn, &format!("zkillboard:walked:{id}:202609"))
            .await
            .is_some());
        assert!(get(&conn, &format!("zkillboard:walked:{id}:202610"))
            .await
            .is_none());
        assert!(
            get(&conn, &format!("zkillboard:import:{id}"))
                .await
                .is_none(),
            "the lock is released"
        );
        clean(&conn, id, &["202609", "202611"]).await;
    }
});

import_test!(stops_on_empty_page_after_full_one, |pool| {
    let id = unique_id();
    let server = MockServer::start().await;
    mount_stats(&server, id, &[month(2026, 11, 300, 0)]).await;
    let base = format!("/characterID/{id}/year/2026/month/11/page");
    mount_page(&server, format!("{base}/1/"), full_page()).await;
    mount_page(&server, format!("{base}/2/"), json!([])).await;
    mount_page(&server, format!("{base}/3/"), full_page()).await;
    let w = worker(pool, &server, None, BUDGET);
    let recorder = Recorder::default();

    let imported = import_character(&w, id, &Context::new(&recorder), Instant::now())
        .await
        .unwrap();

    let Imported::Done { months, tally, .. } = imported else {
        panic!("expected Done, got {imported:?}");
    };
    assert_eq!(months, 1);
    assert_eq!(tally.invalid, 200);
    assert_eq!(
        page_requests(&server).await,
        vec![format!("{base}/1/"), format!("{base}/2/")]
    );
});

import_test!(full_hundred_pages_split_by_kills_and_losses, |pool| {
    let id = unique_id();
    let server = MockServer::start().await;
    mount_stats(&server, id, &[month(2026, 11, 30_000, 10)]).await;
    Mock::given(method("GET"))
        .and(path_regex(format!(
            r"^/characterID/{id}/year/2026/month/11/page/\d+/$"
        )))
        .respond_with(ResponseTemplate::new(200).set_body_json(full_page()))
        .mount(&server)
        .await;
    for slice in ["kills", "losses"] {
        mount_page(
            &server,
            format!("/characterID/{id}/{slice}/year/2026/month/11/page/1/"),
            json!([]),
        )
        .await;
    }
    let w = worker(pool, &server, None, BUDGET);
    let recorder = Recorder::default();

    let imported = import_character(&w, id, &Context::new(&recorder), Instant::now())
        .await
        .unwrap();

    assert!(
        matches!(imported, Imported::Done { months: 1, .. }),
        "{imported:?}"
    );
    let requests = page_requests(&server).await;
    let mut expected: Vec<String> = (1..=100)
        .map(|n| format!("/characterID/{id}/year/2026/month/11/page/{n}/"))
        .collect();
    expected.push(format!(
        "/characterID/{id}/kills/year/2026/month/11/page/1/"
    ));
    expected.push(format!(
        "/characterID/{id}/losses/year/2026/month/11/page/1/"
    ));
    assert_eq!(requests, expected);
});

import_test!(no_months_is_no_history, |pool| {
    let id = unique_id();
    let server = MockServer::start().await;
    mount_stats(&server, id, &[]).await;
    let w = worker(pool, &server, None, BUDGET);
    let recorder = Recorder::default();

    let imported = import_character(&w, id, &Context::new(&recorder), Instant::now())
        .await
        .unwrap();
    assert_eq!(imported, Imported::NoHistory);
    assert!(page_requests(&server).await.is_empty());

    // No character at all: not even the stats request.
    let imported = import_character(&w, 0, &Context::new(&recorder), Instant::now())
        .await
        .unwrap();
    assert_eq!(imported, Imported::NoHistory);
    assert_eq!(server.received_requests().await.unwrap().len(), 1);
});

import_test!(second_message_is_locked, |pool| {
    let Some(conn) = redis().await else {
        eprintln!("REDIS_URL is not set: skipping the real Redis case");
        return;
    };
    let id = unique_id();
    let lock = format!("zkillboard:import:{id}");
    set(&conn, &lock, "another-import").await;
    let server = MockServer::start().await;
    mount_stats(&server, id, &[month(2026, 11, 3, 0)]).await;
    let w = worker(pool, &server, Some(conn.clone()), BUDGET);
    let recorder = Recorder::default();

    let imported = import_character(&w, id, &Context::new(&recorder), Instant::now())
        .await
        .unwrap();

    assert_eq!(imported, Imported::Locked);
    assert!(server.received_requests().await.unwrap().is_empty());
    assert_eq!(
        get(&conn, &lock).await.as_deref(),
        Some("another-import"),
        "someone else's lock is left alone"
    );
    clean(&conn, id, &[]).await;
});

import_test!(out_of_budget_republishes, |pool| {
    let id = unique_id();
    let server = MockServer::start().await;
    mount_stats(&server, id, &[month(2026, 11, 300, 0)]).await;
    let base = format!("/characterID/{id}/year/2026/month/11/page");
    mount_page(&server, format!("{base}/1/"), full_page()).await;
    mount_page(&server, format!("{base}/2/"), json!([])).await;
    let redis = redis().await;
    let w = worker(pool, &server, redis.clone(), Duration::ZERO);
    let recorder = Recorder::default();

    let imported = import_character(&w, id, &Context::new(&recorder), Instant::now())
        .await
        .unwrap();

    assert_eq!(imported, Imported::OutOfBudget { months: 0 });
    assert_eq!(page_requests(&server).await, vec![format!("{base}/1/")]);
    assert_eq!(
        recorder.calls(),
        vec![("zkillboard_character_queue".to_owned(), vec![id], Some(1))]
    );
    if let Some(conn) = redis {
        assert!(get(&conn, &format!("zkillboard:walked:{id}:202611"))
            .await
            .is_none());
        assert!(get(&conn, &format!("zkillboard:import:{id}"))
            .await
            .is_none());
        // The next message resumes at page 2 rather than page 1.
        let resume = format!("zkillboard:resume:{id}");
        assert_eq!(get(&conn, &resume).await.as_deref(), Some("202611:all:2"));
        let left = ttl(&conn, &resume).await;
        assert!(left > 604_000 && left <= 604_800, "TTL {left}");
        clean(&conn, id, &["202611"]).await;
    }
});

import_test!(resumes_the_cursor_month_first, |pool| {
    let Some(conn) = redis().await else {
        eprintln!("REDIS_URL is not set: skipping the real Redis case");
        return;
    };
    let id = unique_id();
    let resume = format!("zkillboard:resume:{id}");
    set(&conn, &resume, "202609:all:3").await;
    let server = MockServer::start().await;
    mount_stats(
        &server,
        id,
        &[
            month(2026, 9, 2, 0),
            month(2026, 10, 1, 0),
            month(2026, 11, 3, 1),
        ],
    )
    .await;
    for (m, page) in [(9, 3), (10, 1), (11, 1)] {
        mount_page(
            &server,
            format!("/characterID/{id}/year/2026/month/{m}/page/{page}/"),
            json!([]),
        )
        .await;
    }
    let w = worker(pool, &server, Some(conn.clone()), BUDGET);
    let recorder = Recorder::default();

    let imported = import_character(&w, id, &Context::new(&recorder), Instant::now())
        .await
        .unwrap();

    assert!(
        matches!(imported, Imported::Done { months: 3, .. }),
        "{imported:?}"
    );
    assert_eq!(
        page_requests(&server).await,
        vec![
            format!("/characterID/{id}/year/2026/month/9/page/3/"),
            format!("/characterID/{id}/year/2026/month/11/page/1/"),
            format!("/characterID/{id}/year/2026/month/10/page/1/"),
        ]
    );
    assert!(get(&conn, &resume).await.is_none(), "the cursor is spent");
    assert!(get(&conn, &format!("zkillboard:walked:{id}:202609"))
        .await
        .is_some());
    clean(&conn, id, &["202609", "202610", "202611"]).await;
});

import_test!(kills_cursor_continues_with_losses, |pool| {
    let Some(conn) = redis().await else {
        eprintln!("REDIS_URL is not set: skipping the real Redis case");
        return;
    };
    let id = unique_id();
    let resume = format!("zkillboard:resume:{id}");
    set(&conn, &resume, "202611:kills:4").await;
    let server = MockServer::start().await;
    mount_stats(&server, id, &[month(2026, 11, 30_000, 10)]).await;
    for slice in ["kills/", "losses/"] {
        Mock::given(method("GET"))
            .and(path_regex(format!(
                r"^/characterID/{id}/{slice}year/2026/month/11/page/\d+/$"
            )))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!([])))
            .mount(&server)
            .await;
    }
    let w = worker(pool, &server, Some(conn.clone()), BUDGET);
    let recorder = Recorder::default();

    let imported = import_character(&w, id, &Context::new(&recorder), Instant::now())
        .await
        .unwrap();

    assert!(
        matches!(imported, Imported::Done { months: 1, .. }),
        "{imported:?}"
    );
    assert_eq!(
        page_requests(&server).await,
        vec![
            format!("/characterID/{id}/kills/year/2026/month/11/page/4/"),
            format!("/characterID/{id}/losses/year/2026/month/11/page/1/"),
        ]
    );
    assert!(get(&conn, &resume).await.is_none());
    clean(&conn, id, &["202611"]).await;
});

import_test!(stale_cursor_is_ignored_and_deleted, |pool| {
    let Some(conn) = redis().await else {
        eprintln!("REDIS_URL is not set: skipping the real Redis case");
        return;
    };
    let id = unique_id();
    let resume = format!("zkillboard:resume:{id}");
    // August is no longer missing: zKillboard does not even list it.
    set(&conn, &resume, "202608:all:5").await;
    let server = MockServer::start().await;
    mount_stats(&server, id, &[month(2026, 11, 3, 0)]).await;
    mount_page(
        &server,
        format!("/characterID/{id}/year/2026/month/11/page/1/"),
        json!([]),
    )
    .await;
    let w = worker(pool, &server, Some(conn.clone()), BUDGET);
    let recorder = Recorder::default();

    let imported = import_character(&w, id, &Context::new(&recorder), Instant::now())
        .await
        .unwrap();

    assert!(
        matches!(imported, Imported::Done { months: 1, .. }),
        "{imported:?}"
    );
    assert_eq!(
        page_requests(&server).await,
        vec![format!("/characterID/{id}/year/2026/month/11/page/1/")]
    );
    assert!(get(&conn, &resume).await.is_none());

    // An unreadable cursor goes the same way; November is walked now.
    set(&conn, &resume, "nonsense").await;
    let imported = import_character(&w, id, &Context::new(&recorder), Instant::now())
        .await
        .unwrap();
    assert!(
        matches!(imported, Imported::Done { months: 0, .. }),
        "{imported:?}"
    );
    assert!(get(&conn, &resume).await.is_none());
    clean(&conn, id, &["202611"]).await;
});

import_test!(spacer_wait_past_budget_is_out_of_budget, |pool| {
    let id = unique_id();
    let server = MockServer::start().await;
    mount_stats(&server, id, &[month(2026, 11, 300, 0)]).await;
    let base = format!("/characterID/{id}/year/2026/month/11/page");
    mount_page(&server, format!("{base}/1/"), full_page()).await;
    mount_page(&server, format!("{base}/2/"), json!([])).await;
    let redis = redis().await;
    // Stats at once, page 1 two seconds later; page 2's slot, at four
    // seconds, is past the three-second budget.
    let w = spaced_worker(
        pool,
        &server,
        redis.clone(),
        Duration::from_secs(3),
        Spacer::new(None, Duration::from_secs(2)),
    );
    let recorder = Recorder::default();
    let started = Instant::now();

    let imported = import_character(&w, id, &Context::new(&recorder), started)
        .await
        .unwrap();

    assert_eq!(imported, Imported::OutOfBudget { months: 0 });
    assert!(
        started.elapsed() < Duration::from_secs(3),
        "gave up at once, took {:?}",
        started.elapsed()
    );
    assert_eq!(page_requests(&server).await, vec![format!("{base}/1/")]);
    assert_eq!(
        recorder.calls(),
        vec![("zkillboard_character_queue".to_owned(), vec![id], Some(1))]
    );
    if let Some(conn) = redis {
        assert_eq!(
            get(&conn, &format!("zkillboard:resume:{id}"))
                .await
                .as_deref(),
            Some("202611:all:2")
        );
        assert!(get(&conn, &format!("zkillboard:import:{id}"))
            .await
            .is_none());
        clean(&conn, id, &["202611"]).await;
    }
});

import_test!(stats_wait_past_budget_is_out_of_budget, |pool| {
    let id = unique_id();
    let server = MockServer::start().await;
    mount_stats(&server, id, &[month(2026, 11, 3, 0)]).await;
    let spacer = Spacer::new(None, Duration::from_secs(5));
    // Another request just took the slot.
    spacer.wait().await;
    let w = spaced_worker(pool, &server, None, Duration::from_millis(100), spacer);
    let recorder = Recorder::default();
    let started = Instant::now();

    let imported = import_character(&w, id, &Context::new(&recorder), started)
        .await
        .unwrap();

    assert_eq!(imported, Imported::OutOfBudget { months: 0 });
    assert!(started.elapsed() < Duration::from_secs(1));
    assert!(server.received_requests().await.unwrap().is_empty());
    assert_eq!(
        recorder.calls(),
        vec![("zkillboard_character_queue".to_owned(), vec![id], Some(1))]
    );
});

import_test!(first_page_wait_past_ceiling_is_out_of_budget, |pool| {
    let id = unique_id();
    let server = MockServer::start().await;
    mount_stats(&server, id, &[month(2026, 11, 300, 0)]).await;
    let base = format!("/characterID/{id}/year/2026/month/11/page");
    mount_page(&server, format!("{base}/1/"), json!([])).await;
    let redis = redis().await;
    // Stats at once; page 1's slot, two seconds later, is past the
    // one-second ceiling. The budget is long spent, so only the ceiling
    // bounds the first page.
    let w = ZkillboardWorker {
        ceiling: Duration::from_secs(1),
        ..spaced_worker(
            pool,
            &server,
            redis.clone(),
            Duration::ZERO,
            Spacer::new(None, Duration::from_secs(2)),
        )
    };
    let recorder = Recorder::default();
    let started = Instant::now();

    let imported = import_character(&w, id, &Context::new(&recorder), started)
        .await
        .unwrap();

    assert_eq!(imported, Imported::OutOfBudget { months: 0 });
    assert!(
        started.elapsed() < Duration::from_secs(1),
        "gave up at once, took {:?}",
        started.elapsed()
    );
    assert!(page_requests(&server).await.is_empty());
    assert_eq!(
        recorder.calls(),
        vec![("zkillboard_character_queue".to_owned(), vec![id], Some(1))]
    );
    if let Some(conn) = redis {
        // Nothing walked: no cursor at `all:1`, and the lock is free.
        assert!(get(&conn, &format!("zkillboard:resume:{id}"))
            .await
            .is_none());
        assert!(get(&conn, &format!("zkillboard:import:{id}"))
            .await
            .is_none());
        clean(&conn, id, &["202611"]).await;
    }
});

async fn pttl(conn: &ConnectionManager, key: &str) -> i64 {
    redis::cmd("PTTL")
        .arg(key)
        .query_async(&mut conn.clone())
        .await
        .unwrap()
}

import_test!(lock_renewed_after_stats, |pool| {
    let Some(conn) = redis().await else {
        eprintln!("REDIS_URL is not set: skipping the real Redis case");
        return;
    };
    let id = unique_id();
    let lock = format!("zkillboard:import:{id}");
    let server = MockServer::start().await;
    let delay = Duration::from_millis(500);
    Mock::given(method("GET"))
        .and(path(format!("/stats/characterID/{id}/")))
        .respond_with(
            ResponseTemplate::new(200)
                .set_body_json(json!({"months": {"202611": {"year": 2026, "month": 11, "shipsDestroyed": 3, "shipsLost": 0}}}))
                .set_delay(delay),
        )
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path(format!(
            "/characterID/{id}/year/2026/month/11/page/1/"
        )))
        .respond_with(
            ResponseTemplate::new(200)
                .set_body_json(json!([]))
                .set_delay(delay),
        )
        .mount(&server)
        .await;
    let w = worker(pool, &server, Some(conn.clone()), BUDGET);
    let recorder = Recorder::default();

    let ctx = Context::new(&recorder);
    let probe = async {
        // While the stats request is in flight, cut the lock's TTL short.
        while pttl(&conn, &lock).await <= 0 {
            tokio::time::sleep(Duration::from_millis(5)).await;
        }
        let _: i64 = redis::cmd("PEXPIRE")
            .arg(&lock)
            .arg(5_000)
            .query_async(&mut conn.clone())
            .await
            .unwrap();
        // Page 1 is asked for after the stats returned and before any page
        // renewal: the TTL then shows whether the stats renewed the lock.
        while page_requests(&server).await.is_empty() {
            tokio::time::sleep(Duration::from_millis(5)).await;
        }
        pttl(&conn, &lock).await
    };
    let (imported, left) = tokio::join!(import_character(&w, id, &ctx, Instant::now()), probe);

    assert!(
        matches!(imported, Ok(Imported::Done { months: 1, .. })),
        "{imported:?}"
    );
    // Renewed to the full TTL, which outlives a whole delivery (30 min).
    assert!(
        left > 1_700_000,
        "lock TTL {left} ms at page 1: not renewed to 30 minutes"
    );
    clean(&conn, id, &["202611"]).await;
});

/// A page answering `status`: the import fails, the lock is released, no
/// month is marked and nothing is republished.
async fn failing_page(pool: PgPool, status: u16) -> anyhow::Error {
    let id = unique_id();
    let server = MockServer::start().await;
    mount_stats(&server, id, &[month(2026, 10, 1, 0), month(2026, 11, 3, 0)]).await;
    Mock::given(method("GET"))
        .and(path(format!(
            "/characterID/{id}/year/2026/month/11/page/1/"
        )))
        .respond_with(ResponseTemplate::new(status))
        .mount(&server)
        .await;
    let redis = redis().await;
    let w = worker(pool, &server, redis.clone(), BUDGET);
    let recorder = Recorder::default();

    let err = import_character(&w, id, &Context::new(&recorder), Instant::now())
        .await
        .unwrap_err();

    assert_eq!(
        page_requests(&server).await,
        vec![format!("/characterID/{id}/year/2026/month/11/page/1/")],
        "the walk stops at the failure"
    );
    assert!(recorder.calls().is_empty());
    if let Some(conn) = redis {
        assert!(get(&conn, &format!("zkillboard:import:{id}"))
            .await
            .is_none());
        for m in ["202610", "202611"] {
            assert!(get(&conn, &format!("zkillboard:walked:{id}:{m}"))
                .await
                .is_none());
        }
        assert!(get(&conn, &format!("zkillboard:resume:{id}"))
            .await
            .is_none());
        clean(&conn, id, &["202610", "202611"]).await;
    }
    err
}

import_test!(server_error_fails_and_releases_the_lock, |pool| {
    let err = failing_page(pool, 500).await;
    assert!(err.downcast_ref::<HttpStatusError>().is_none(), "{err:?}");
});

import_test!(throttle_fails_as_429_and_releases_the_lock, |pool| {
    let err = failing_page(pool, 429).await;
    assert_eq!(
        err.downcast_ref::<HttpStatusError>().map(|e| e.status),
        Some(429),
        "{err:?}"
    );
});

/// Reads the character's lock at the moment of each publish.
struct LockProbe {
    conn: ConnectionManager,
    key: String,
    seen: Mutex<Vec<Option<String>>>,
}

impl Publisher for LockProbe {
    fn publish<'a>(
        &'a self,
        _queue: &'a str,
        messages: &'a [EntityMessage],
        _priority: Option<u8>,
    ) -> BoxFuture<'a, anyhow::Result<u64>> {
        Box::pin(async move {
            let lock = get(&self.conn, &self.key).await;
            self.seen.lock().unwrap().push(lock);
            Ok(messages.len() as u64)
        })
    }

    fn publish_killmails<'a>(
        &'a self,
        queue: &'a str,
        _source: &'static str,
        _ids: &'a [i32],
    ) -> BoxFuture<'a, anyhow::Result<u64>> {
        panic!("the import announces nothing, got a killmail publish to {queue}")
    }
}

import_test!(republish_finds_the_lock_released, |pool| {
    let Some(conn) = redis().await else {
        eprintln!("REDIS_URL is not set: skipping the real Redis case");
        return;
    };
    let id = unique_id();
    let server = MockServer::start().await;
    mount_stats(&server, id, &[month(2026, 11, 300, 0)]).await;
    let base = format!("/characterID/{id}/year/2026/month/11/page");
    mount_page(&server, format!("{base}/1/"), full_page()).await;
    let w = worker(pool, &server, Some(conn.clone()), Duration::ZERO);
    let probe = LockProbe {
        conn: conn.clone(),
        key: format!("zkillboard:import:{id}"),
        seen: Mutex::new(Vec::new()),
    };

    let imported = import_character(&w, id, &Context::new(&probe), Instant::now())
        .await
        .unwrap();

    assert_eq!(imported, Imported::OutOfBudget { months: 0 });
    // The republished message, delivered at once, must not find the lock
    // still held and be dropped as `Locked`.
    assert_eq!(*probe.seen.lock().unwrap(), vec![None]);
    clean(&conn, id, &["202611"]).await;
});

import_test!(walked_month_skipped, |pool| {
    let Some(conn) = redis().await else {
        eprintln!("REDIS_URL is not set: skipping the real Redis case");
        return;
    };
    let id = unique_id();
    set(&conn, &format!("zkillboard:walked:{id}:202611"), "1").await;
    let server = MockServer::start().await;
    mount_stats(&server, id, &[month(2026, 11, 3, 0)]).await;
    let w = worker(pool, &server, Some(conn.clone()), BUDGET);
    let recorder = Recorder::default();

    let imported = import_character(&w, id, &Context::new(&recorder), Instant::now())
        .await
        .unwrap();

    assert!(
        matches!(imported, Imported::Done { months: 0, .. }),
        "{imported:?}"
    );
    assert!(page_requests(&server).await.is_empty());
    clean(&conn, id, &["202611"]).await;
});

#[test]
fn message_parse() {
    let login = br#"{"userId":null,"characterId":365974960,"characterName":"x","queuedAt":"2026-11-29T10:00:00.000Z"}"#;
    assert_eq!(message::parse(login).unwrap().entity_id, 365974960);
    let republished = br#"{"entityId":365974960}"#;
    assert_eq!(message::parse(republished).unwrap().entity_id, 365974960);
    assert!(message::parse(br#"{"userId":1}"#).is_err());
}
