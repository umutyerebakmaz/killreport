use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use worker_zkillboard::Spacer;

const GAP: Duration = Duration::from_millis(300);

#[tokio::test]
async fn local_spacer_spaces_calls() {
    let spacer = Spacer::new(None, GAP);
    spacer.wait().await;
    let started = Instant::now();
    spacer.wait().await;
    assert!(started.elapsed() >= GAP, "took {:?}", started.elapsed());
}

#[tokio::test]
async fn two_spacers_share_one_redis_key() {
    let Some(url) = std::env::var("REDIS_URL").ok().filter(|u| !u.is_empty()) else {
        eprintln!("REDIS_URL is not set: skipping the real Redis case");
        return;
    };
    let client = redis::Client::open(url).unwrap();
    let conn = redis::aio::ConnectionManager::new(client).await.unwrap();
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_nanos();
    let key = format!("zkillboard:api:test:{}:{nanos}", std::process::id());
    let a = Spacer::new(Some(conn.clone()), GAP).with_key(key.clone());
    let b = Spacer::new(Some(conn), GAP).with_key(key);

    a.wait().await;
    let started = Instant::now();
    b.wait().await;
    assert!(started.elapsed() >= GAP, "took {:?}", started.elapsed());
}
