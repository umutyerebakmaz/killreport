//! `fetch` against a mock ESI and a real PostgreSQL. `sqlx::test` creates a
//! throwaway database per test from `DATABASE_URL`'s server; the database
//! `DATABASE_URL` names is never touched.

use chrono::{NaiveDate, NaiveDateTime};
use esi::{EsiClient, RateLimiter};
use fetch_killmail::{fetch, FetchError, Fetched, Request};
use killmail_writer::Saved;
use serde_json::{json, Value};
use sqlx::PgPool;
use wiremock::matchers::{method, path};
use wiremock::{Mock, MockServer, ResponseTemplate};

const ID: i32 = 133900250;
const HASH: &str = "0123456789abcdef0123456789abcdef01234567";

fn now() -> NaiveDateTime {
    NaiveDate::from_ymd_opt(2026, 12, 27)
        .unwrap()
        .and_hms_opt(10, 0, 0)
        .unwrap()
}

fn detail(attackers: Value) -> Value {
    json!({
        "killmail_id": ID,
        "killmail_time": "2026-11-27T12:00:00Z",
        "solar_system_id": 30000142,
        "victim": {
            "character_id": 2001,
            "corporation_id": 98000002,
            "damage_taken": 200,
            "ship_type_id": 587,
            "items": []
        },
        "attackers": attackers
    })
}

fn one_attacker() -> Value {
    json!([{
        "character_id": 1001,
        "corporation_id": 98000001,
        "damage_done": 200,
        "final_blow": true,
        "security_status": 0.5,
        "ship_type_id": 587
    }])
}

/// One `fetch` against an ESI that answers `response`. `kill_date_prices`,
/// which the writer prices every type with, comes from its migration file.
async fn fetch_with(pool: &PgPool, response: ResponseTemplate) -> Result<Fetched, FetchError> {
    sqlx::raw_sql(include_str!(
        "../../../../backend/prisma/migrations/20261226201332_kill_date_prices_history_fallback/migration.sql"
    ))
    .execute(pool)
    .await
    .unwrap();
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path(format!("/killmails/{ID}/{HASH}/")))
        .respond_with(response)
        .mount(&server)
        .await;
    let esi = EsiClient::with_base_url(RateLimiter::new(50), server.uri());
    let request = Request {
        id: ID,
        hash: HASH.to_owned(),
    };
    fetch(pool, &esi, &request, now()).await
}

fn found(attackers: Value) -> ResponseTemplate {
    ResponseTemplate::new(200).set_body_json(detail(attackers))
}

async fn count(pool: &PgPool, table: &str) -> i64 {
    sqlx::query_scalar(&format!("SELECT count(*) FROM {table}"))
        .fetch_one(pool)
        .await
        .unwrap()
}

macro_rules! db_test {
    ($name:ident, $pool:ident, $body:block) => {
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
                "market_history"
            )
        )]
        async fn $name($pool: PgPool) $body
    };
}

db_test!(writes_the_killmail_with_its_filter_and_stats_rows, pool, {
    let fetched = fetch_with(&pool, found(one_attacker())).await.unwrap();

    assert_eq!(fetched.saved, Saved::Written);
    assert_eq!(fetched.detail.killmail_id, ID);
    let hash: String = sqlx::query_scalar("SELECT killmail_hash FROM killmails")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(hash, HASH);
    for table in [
        "victims",
        "attackers",
        "killmail_filters",
        "character_kill_stats",
    ] {
        assert_eq!(count(&pool, table).await, 1, "{table}");
    }
});

db_test!(a_stored_killmail_is_a_success_that_writes_nothing, pool, {
    fetch_with(&pool, found(one_attacker())).await.unwrap();
    let again = fetch_with(&pool, found(one_attacker())).await.unwrap();

    assert_eq!(again.saved, Saved::AlreadyStored);
    let kills: i32 = sqlx::query_scalar("SELECT kill_count FROM character_kill_stats")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(kills, 1);
});

db_test!(tells_an_unknown_killmail_from_a_wrong_hash, pool, {
    let unknown = fetch_with(&pool, ResponseTemplate::new(404)).await;
    assert!(
        matches!(unknown, Err(FetchError::NotFound(ID))),
        "{unknown:?}"
    );

    let wrong = fetch_with(&pool, ResponseTemplate::new(422)).await;
    assert!(matches!(wrong, Err(FetchError::WrongHash(ID))), "{wrong:?}");

    let down = fetch_with(&pool, ResponseTemplate::new(502)).await;
    assert!(matches!(down, Err(FetchError::Other(_))), "{down:?}");
    assert_eq!(count(&pool, "killmails").await, 0);
});

db_test!(refuses_a_killmail_without_attackers, pool, {
    let result = fetch_with(&pool, found(json!([]))).await;

    let error = result.unwrap_err().to_string();
    assert!(error.contains("no attackers"), "{error}");
    assert_eq!(count(&pool, "killmails").await, 0);
});
