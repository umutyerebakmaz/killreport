//! `deliver_killmail` against a real PostgreSQL (a throwaway database per
//! test from `DATABASE_URL`'s server), a mock Discord, and an in-memory sent
//! store whose reads and writes can be made to fail.

use chrono::{Duration, NaiveDate, NaiveDateTime};
use serde_json::Value;
use sqlx::PgPool;
use std::collections::HashSet;
use std::sync::Mutex;
use wiremock::matchers::{method, path};
use wiremock::{Mock, MockServer, ResponseTemplate};
use worker_discord_webhook::client::DiscordClient;
use worker_discord_webhook::deliver::{deliver_killmail, Delivered};
use worker_discord_webhook::sent::{sent_key, SentStore};

const ID: i32 = 133900250;
const FRONTEND: &str = "https://killreport.test";

#[derive(Default)]
struct FakeSent {
    keys: Mutex<HashSet<String>>,
    fail_get: bool,
    fail_set: bool,
}

impl FakeSent {
    fn has(&self, key: &str) -> bool {
        self.keys.lock().unwrap().contains(key)
    }
}

impl SentStore for FakeSent {
    async fn is_sent(&self, key: &str) -> anyhow::Result<bool> {
        if self.fail_get {
            anyhow::bail!("redis down");
        }
        Ok(self.has(key))
    }
    async fn mark_sent(&self, key: &str) -> anyhow::Result<()> {
        if self.fail_set {
            anyhow::bail!("redis down");
        }
        self.keys.lock().unwrap().insert(key.to_string());
        Ok(())
    }
}

fn now() -> NaiveDateTime {
    NaiveDate::from_ymd_opt(2026, 11, 29)
        .unwrap()
        .and_hms_opt(12, 0, 0)
        .unwrap()
}

async fn exec(pool: &PgPool, sql: &str) {
    sqlx::raw_sql(sql).execute(pool).await.unwrap();
}

/// Killmail `ID` in Jita: victim character 10 of corp 20 in a Rifter,
/// final blow by character 11 of corp 500 in a Thrasher.
async fn seed(pool: &PgPool, killmail_time: NaiveDateTime) {
    sqlx::query(
        "INSERT INTO killmails (killmail_id, killmail_hash, killmail_time, solar_system_id, updated_at,
                                total_value, destroyed_value, dropped_value, attacker_count)
         VALUES ($1, 'hash', $2, 30000142, $2, 1500000, 1000000, 500000, 2)",
    )
    .bind(ID)
    .bind(killmail_time)
    .execute(pool)
    .await
    .unwrap();
    exec(
        pool,
        &format!(
            "INSERT INTO victims (killmail_id, character_id, corporation_id, ship_type_id, damage_taken)
             VALUES ({ID}, 10, 20, 587, 1000);
             INSERT INTO attackers (killmail_id, character_id, corporation_id, ship_type_id, damage_done, final_blow, updated_at)
             VALUES ({ID}, 11, 500, 16242, 900, true, now()),
                    ({ID}, 12, 501, 587, 100, false, now());
             INSERT INTO types (id, name, group_id, updated_at)
             VALUES (587, 'Rifter', 25, now()), (16242, 'Thrasher', 420, now());
             INSERT INTO characters (id, name, corporation_id, birthday, bloodline_id, race_id, gender, updated_at)
             VALUES (10, 'Victim Pilot', 20, now(), 1, 1, 'male', now()),
                    (11, 'Killer Pilot', 500, now(), 1, 1, 'male', now());
             INSERT INTO corporations (id, name, ticker, member_count, ceo_id, creator_id, tax_rate, updated_at)
             VALUES (20, 'Victim Corp', 'VC', 1, 10, 10, 0, now()),
                    (500, 'Tracked Corp', 'TC', 1, 11, 11, 0, now());
             INSERT INTO regions (region_id, name) VALUES (10000002, 'The Forge');
             INSERT INTO constellations (constellation_id, name, region_id) VALUES (20000020, 'Kimotoro', 10000002);
             INSERT INTO solar_systems (system_id, name, constellation_id, security_status)
             VALUES (30000142, 'Jita', 20000020, 0.9459);
             INSERT INTO users (id, character_id, character_name, character_owner_hash, access_token, expires_at, updated_at)
             VALUES (1, 11, 'Killer Pilot', 'h1', 't1', now(), now()),
                    (2, 12, 'Other Pilot', 'h2', 't2', now(), now());"
        ),
    )
    .await;
}

async fn webhook(pool: &PgPool, user_id: i32, entity_type: &str, entity_id: i32, url: &str) {
    sqlx::query(
        "INSERT INTO discord_webhooks (user_id, entity_type, entity_id, url, active_since)
         VALUES ($1, $2::\"TrackedEntityType\", $3, $4, '2026-11-01')",
    )
    .bind(user_id)
    .bind(entity_type)
    .bind(entity_id)
    .bind(url)
    .execute(pool)
    .await
    .unwrap();
}

async fn discord(routes: &[(&str, u16)]) -> MockServer {
    let server = MockServer::start().await;
    for (route, status) in routes {
        Mock::given(method("POST"))
            .and(path(*route))
            .respond_with(ResponseTemplate::new(*status))
            .mount(&server)
            .await;
    }
    server
}

fn hook(server: &MockServer, n: u32) -> String {
    format!("{}/api/webhooks/{n}/tok", server.uri())
}

async fn deliver(pool: &PgPool, sent: &FakeSent) -> anyhow::Result<Delivered> {
    let client = DiscordClient::new().unwrap();
    deliver_killmail(pool, sent, &client, FRONTEND, ID, now()).await
}

async fn requests(server: &MockServer) -> usize {
    server.received_requests().await.unwrap().len()
}

macro_rules! db_test {
    ($name:ident, $pool:ident, $body:block) => {
        #[sqlx::test(
            migrations = false,
            fixtures(
                "killmails",
                "victims",
                "attackers",
                "types",
                "characters",
                "corporations",
                "alliances",
                "regions",
                "constellations",
                "solar_systems",
                "users",
                "discord_webhooks"
            )
        )]
        async fn $name($pool: PgPool) $body
    };
}

db_test!(not_found, pool, {
    let r = deliver(&pool, &FakeSent::default()).await.unwrap();
    assert_eq!(r, Delivered::NotFound);
});

db_test!(too_old_posts_nothing, pool, {
    seed(&pool, now() - Duration::minutes(61)).await;
    let server = discord(&[("/api/webhooks/1/tok", 204)]).await;
    webhook(&pool, 1, "CORPORATION", 500, &hook(&server, 1)).await;
    let r = deliver(&pool, &FakeSent::default()).await.unwrap();
    assert_eq!(r, Delivered::TooOld);
    assert_eq!(requests(&server).await, 0);
});

db_test!(no_match_posts_nothing, pool, {
    seed(&pool, now() - Duration::minutes(10)).await;
    let server = discord(&[("/api/webhooks/1/tok", 204)]).await;
    webhook(&pool, 1, "CORPORATION", 999, &hook(&server, 1)).await;
    let r = deliver(&pool, &FakeSent::default()).await.unwrap();
    assert_eq!(r, Delivered::NoMatch);
    assert_eq!(requests(&server).await, 0);
});

db_test!(posts_once_and_marks_sent, pool, {
    seed(&pool, now() - Duration::minutes(10)).await;
    let server = discord(&[("/api/webhooks/1/tok", 204)]).await;
    let url = hook(&server, 1);
    webhook(&pool, 1, "CORPORATION", 500, &url).await;
    let sent = FakeSent::default();
    let r = deliver(&pool, &sent).await.unwrap();
    assert_eq!(
        r,
        Delivered::Done {
            sent: 1,
            skipped: 0,
            disabled: 0,
            dropped: 0
        }
    );
    assert_eq!(requests(&server).await, 1);
    assert!(sent.has(&sent_key(ID, &url)));
});

db_test!(already_sent_is_skipped, pool, {
    seed(&pool, now() - Duration::minutes(10)).await;
    let server = discord(&[("/api/webhooks/1/tok", 204)]).await;
    let url = hook(&server, 1);
    webhook(&pool, 1, "CORPORATION", 500, &url).await;
    let sent = FakeSent::default();
    sent.mark_sent(&sent_key(ID, &url)).await.unwrap();
    let r = deliver(&pool, &sent).await.unwrap();
    assert!(matches!(
        r,
        Delivered::Done {
            sent: 0,
            skipped: 1,
            ..
        }
    ));
    assert_eq!(requests(&server).await, 0);
});

db_test!(transient_returns_err_after_trying_all, pool, {
    seed(&pool, now() - Duration::minutes(10)).await;
    let server = discord(&[("/api/webhooks/1/tok", 500), ("/api/webhooks/2/tok", 204)]).await;
    webhook(&pool, 1, "CORPORATION", 500, &hook(&server, 1)).await;
    webhook(&pool, 2, "CHARACTER", 10, &hook(&server, 2)).await;
    let sent = FakeSent::default();
    let err = deliver(&pool, &sent).await.unwrap_err().to_string();
    assert!(err.contains("1 webhook(s) pending"), "{err}");
    assert!(!err.contains("tok"), "{err}");
    assert_eq!(requests(&server).await, 2);
    assert!(sent.has(&sent_key(ID, &hook(&server, 2))));
    assert!(!sent.has(&sent_key(ID, &hook(&server, 1))));
});

db_test!(disable_marks_every_row_with_that_url, pool, {
    seed(&pool, now() - Duration::minutes(10)).await;
    let server = discord(&[("/api/webhooks/1/tok", 404)]).await;
    let url = hook(&server, 1);
    webhook(&pool, 1, "CORPORATION", 500, &url).await;
    webhook(&pool, 2, "CHARACTER", 11, &url).await;
    let r = deliver(&pool, &FakeSent::default()).await.unwrap();
    assert!(matches!(r, Delivered::Done { disabled: 1, .. }));
    assert_eq!(requests(&server).await, 1);
    let disabled: Vec<Option<NaiveDateTime>> =
        sqlx::query_scalar("SELECT disabled_at FROM discord_webhooks ORDER BY id")
            .fetch_all(&pool)
            .await
            .unwrap();
    assert_eq!(disabled, vec![Some(now()), Some(now())]);
});

db_test!(drop_marks_sent_and_returns_ok, pool, {
    seed(&pool, now() - Duration::minutes(10)).await;
    let server = discord(&[("/api/webhooks/1/tok", 400)]).await;
    let url = hook(&server, 1);
    webhook(&pool, 1, "CORPORATION", 500, &url).await;
    let sent = FakeSent::default();
    let r = deliver(&pool, &sent).await.unwrap();
    assert!(matches!(r, Delivered::Done { dropped: 1, .. }));
    assert!(sent.has(&sent_key(ID, &url)));
});

db_test!(get_error_fails_before_posting, pool, {
    seed(&pool, now() - Duration::minutes(10)).await;
    let server = discord(&[("/api/webhooks/1/tok", 204)]).await;
    webhook(&pool, 1, "CORPORATION", 500, &hook(&server, 1)).await;
    let sent = FakeSent {
        fail_get: true,
        ..FakeSent::default()
    };
    assert!(deliver(&pool, &sent).await.is_err());
    assert_eq!(requests(&server).await, 0);
});

db_test!(set_error_after_ok_is_not_retried, pool, {
    seed(&pool, now() - Duration::minutes(10)).await;
    let server = discord(&[("/api/webhooks/1/tok", 204)]).await;
    webhook(&pool, 1, "CORPORATION", 500, &hook(&server, 1)).await;
    let sent = FakeSent {
        fail_set: true,
        ..FakeSent::default()
    };
    let r = deliver(&pool, &sent).await.unwrap();
    assert!(matches!(r, Delivered::Done { sent: 1, .. }));
});

db_test!(card_names_resolved, pool, {
    seed(&pool, now() - Duration::minutes(10)).await;
    let server = discord(&[("/api/webhooks/1/tok", 204)]).await;
    webhook(&pool, 1, "CORPORATION", 500, &hook(&server, 1)).await;
    deliver(&pool, &FakeSent::default()).await.unwrap();
    let body: Value = server.received_requests().await.unwrap()[0]
        .body_json()
        .unwrap();
    let embed = &body["embeds"][0];
    assert_eq!(embed["title"], "Rifter");
    assert_eq!(embed["author"]["name"], "Victim Pilot");
    assert_eq!(embed["footer"]["text"], "Tracked Corp");
    assert_eq!(embed["color"], 0x2ecc71);
    assert_eq!(embed["url"], format!("{FRONTEND}/killmails/{ID}"));
    let fields = embed["fields"].as_array().unwrap();
    assert_eq!(fields[2]["value"], "**1.50M ISK**");
    assert_eq!(
        fields[3]["value"],
        format!("[Killer Pilot]({FRONTEND}/characters/11)\nThrasher")
    );
    assert_eq!(fields[4]["value"], "2");
    assert_eq!(
        fields[5]["value"],
        format!("[Jita]({FRONTEND}/solar-systems/30000142) (0.9)\n[The Forge]({FRONTEND}/regions/10000002)")
    );
});
