//! `save_page` against a real PostgreSQL and a recording publisher.

use std::sync::Mutex;

use chrono::{NaiveDate, NaiveDateTime};
use futures_util::future::BoxFuture;
use mq::EntityMessage;
use runner::Publisher;
use serde_json::{json, Value};
use sqlx::PgPool;
use worker_zkillboard::page::{save_page, PageTally, REF_SOURCE};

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
        panic!("a zKillboard page announces nothing, got a killmail publish to {queue}")
    }
}

fn now() -> NaiveDateTime {
    NaiveDate::from_ymd_opt(2026, 11, 29)
        .unwrap()
        .and_hms_opt(10, 0, 0)
        .unwrap()
}

fn element(id: i32, corporation: i32) -> Value {
    json!({
        "killmail_id": id,
        "killmail_time": "2026-11-27T12:00:00Z",
        "solar_system_id": 30000142,
        "victim": {
            "character_id": 2001,
            "corporation_id": 98000002,
            "damage_taken": 200,
            "ship_type_id": 587,
            "items": []
        },
        "attackers": [{
            "character_id": 1001,
            "corporation_id": corporation,
            "damage_done": 200,
            "final_blow": true,
            "security_status": 0.5,
            "ship_type_id": 587
        }],
        "zkb": { "hash": format!("hash{id}") }
    })
}

async fn count(pool: &PgPool, table: &str) -> i64 {
    sqlx::query_scalar(&format!("SELECT count(*) FROM {table}"))
        .fetch_one(pool)
        .await
        .unwrap()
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

macro_rules! page_test {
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

page_test!(saves_new_skips_stored, |pool| {
    let first = Recorder::default();
    save_page(&pool, &first, &[element(1, 98000001)], now())
        .await
        .unwrap();

    let recorder = Recorder::default();
    let page = [
        element(1, 98000001),
        element(2, 98000001),
        element(3, 98000001),
    ];
    let tally = save_page(&pool, &recorder, &page, now()).await.unwrap();

    assert_eq!(tally.saved, 2);
    assert_eq!(tally.stored, 1);
    assert_eq!(count(&pool, "killmails").await, 3);
    assert_eq!(count(&pool, "killmail_refs").await, 0);
    assert!(recorder
        .calls()
        .iter()
        .all(|(queue, _, _)| queue.starts_with("esi_") && queue.ends_with("_info_queue")));
});

page_test!(duplicate_in_page_saved_once, |pool| {
    let recorder = Recorder::default();
    let page = [element(1, 98000001), element(1, 98000001)];
    let tally = save_page(&pool, &recorder, &page, now()).await.unwrap();

    assert_eq!((tally.saved, tally.stored), (1, 1));
    assert_eq!(count(&pool, "killmails").await, 1);
});

page_test!(bad_detail_goes_to_refs, |pool| {
    let mut bad = element(5, 98000001);
    bad["attackers"] = json!([]);
    let recorder = Recorder::default();
    let tally = save_page(&pool, &recorder, &[bad], now()).await.unwrap();

    assert_eq!(tally.deferred, 1);
    assert_eq!(tally.saved, 0);
    let rows: Vec<(i32, String, String)> =
        sqlx::query_as("SELECT killmail_id, killmail_hash, source FROM killmail_refs")
            .fetch_all(&pool)
            .await
            .unwrap();
    assert_eq!(rows, vec![(5, "hash5".to_owned(), REF_SOURCE.to_owned())]);
    assert!(recorder.calls().is_empty());
});

page_test!(unknown_entities_queued_once, |pool| {
    let recorder = Recorder::default();
    let page = [element(1, 98000001), element(2, 98000001)];
    let tally = save_page(&pool, &recorder, &page, now()).await.unwrap();

    let corporations: Vec<_> = recorder
        .calls()
        .into_iter()
        .filter(|(queue, _, _)| queue == "esi_corporation_info_queue")
        .collect();
    assert_eq!(
        corporations,
        vec![(
            "esi_corporation_info_queue".to_owned(),
            vec![98000001, 98000002],
            None
        )]
    );
    assert!(tally.queued_entities >= 2);
});

page_test!(invalid_element_counted, |pool| {
    let mut no_hash = element(7, 98000001);
    no_hash["zkb"] = json!({});
    let recorder = Recorder::default();
    let tally = save_page(&pool, &recorder, &[no_hash], now())
        .await
        .unwrap();

    assert_eq!(
        tally,
        PageTally {
            invalid: 1,
            ..PageTally::default()
        }
    );
    assert_eq!(count(&pool, "killmails").await, 0);
    assert_eq!(count(&pool, "killmail_refs").await, 0);
    assert!(recorder.calls().is_empty());
});
