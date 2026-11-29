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

#[tokio::test]
async fn local_wait_past_deadline_takes_no_slot() {
    let spacer = Spacer::new(None, Duration::from_secs(5));
    spacer.wait().await;
    let started = Instant::now();
    assert!(
        !spacer
            .wait_until(Some(Instant::now() + Duration::from_millis(100)))
            .await
    );
    assert!(
        started.elapsed() < Duration::from_secs(1),
        "took {:?}",
        started.elapsed()
    );
    // A slot that comes before the deadline is still taken.
    let spacer = Spacer::new(None, GAP);
    spacer.wait().await;
    assert!(
        spacer
            .wait_until(Some(Instant::now() + Duration::from_secs(5)))
            .await
    );
}

#[tokio::test]
async fn held_slot_past_deadline_returns_no_slot() {
    let Some(url) = std::env::var("REDIS_URL").ok().filter(|u| !u.is_empty()) else {
        eprintln!("REDIS_URL is not set: skipping the real Redis case");
        return;
    };
    let client = redis::Client::open(url).unwrap();
    let mut conn = redis::aio::ConnectionManager::new(client).await.unwrap();
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_nanos();
    let key = format!("zkillboard:api:test:{}:{nanos}", std::process::id());
    let _: () = redis::cmd("SET")
        .arg(&key)
        .arg("another-process")
        .arg("PX")
        .arg(5_000)
        .query_async(&mut conn)
        .await
        .unwrap();
    let spacer = Spacer::new(Some(conn.clone()), GAP).with_key(key.clone());

    let started = Instant::now();
    let took = spacer
        .wait_until(Some(Instant::now() + Duration::from_millis(100)))
        .await;

    assert!(!took);
    assert!(
        started.elapsed() < Duration::from_secs(1),
        "took {:?}",
        started.elapsed()
    );
    let holder: Option<String> = redis::cmd("GET")
        .arg(&key)
        .query_async(&mut conn)
        .await
        .unwrap();
    assert_eq!(holder.as_deref(), Some("another-process"));
    let _: i64 = redis::cmd("DEL")
        .arg(&key)
        .query_async(&mut conn)
        .await
        .unwrap();
}
