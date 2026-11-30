//! `RedisSent` against a real Redis on `REDIS_URL`. Skipped when it is unset.

use worker_discord_webhook::sent::{RedisSent, SentStore};

#[tokio::test]
async fn marks_and_reads_with_a_day_ttl() {
    let _ = dotenvy::from_path("../../../backend/.env");
    let Ok(url) = std::env::var("REDIS_URL") else {
        eprintln!("REDIS_URL unset, skipping");
        return;
    };
    let key = format!(
        "discord:sent:test:{}",
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    );
    let store = RedisSent::new(url.clone());
    assert!(!store.is_sent(&key).await.unwrap());
    store.mark_sent(&key).await.unwrap();
    assert!(store.is_sent(&key).await.unwrap());
    // NX: a second mark keeps the first.
    store.mark_sent(&key).await.unwrap();

    let client = redis::Client::open(url).unwrap();
    let mut conn = client.get_multiplexed_async_connection().await.unwrap();
    let ttl: i64 = redis::cmd("TTL")
        .arg(&key)
        .query_async(&mut conn)
        .await
        .unwrap();
    let value: String = redis::cmd("GET")
        .arg(&key)
        .query_async(&mut conn)
        .await
        .unwrap();
    let _: () = redis::cmd("DEL")
        .arg(&key)
        .query_async(&mut conn)
        .await
        .unwrap();
    assert!((86_300..=86_400).contains(&ttl), "ttl {ttl}");
    assert_eq!(value, "1");
}
