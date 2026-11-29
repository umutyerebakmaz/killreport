//! `DiscordClient::post` against a mock Discord. Every Discord status maps
//! to one outcome; the call never fails and never names the URL.

use serde_json::json;
use std::time::Duration;
use wiremock::matchers::{body_json, header, method, path, query_param};
use wiremock::{Mock, MockServer, ResponseTemplate};
use worker_discord_webhook::client::{DiscordClient, PostOutcome};

const HOOK: &str = "/api/webhooks/1/tok";

fn url(server: &MockServer) -> String {
    format!("{}{HOOK}", server.uri())
}

async fn respond(status: u16, body: &str) -> MockServer {
    let server = MockServer::start().await;
    Mock::given(method("POST"))
        .and(path(HOOK))
        .and(query_param("wait", "false"))
        .respond_with(ResponseTemplate::new(status).set_body_string(body))
        .mount(&server)
        .await;
    server
}

fn payload() -> serde_json::Value {
    json!({ "embeds": [{ "title": "Rifter" }], "allowed_mentions": { "parse": [] } })
}

#[tokio::test]
async fn no_content_is_ok() {
    let server = respond(204, "").await;
    let r = DiscordClient::new()
        .unwrap()
        .post(&url(&server), &payload())
        .await;
    assert_eq!(r.outcome, PostOutcome::Ok);
    assert_eq!(r.status, Some(204));
}

#[tokio::test]
async fn unauthorized_forbidden_not_found_disable() {
    for status in [401, 403, 404] {
        let server = respond(status, "").await;
        let r = DiscordClient::new()
            .unwrap()
            .post(&url(&server), &payload())
            .await;
        assert_eq!(r.outcome, PostOutcome::Disable, "{status}");
        assert_eq!(r.status, Some(status));
    }
}

#[tokio::test]
async fn bad_request_is_drop_with_body() {
    let server = respond(400, &"x".repeat(600)).await;
    let r = DiscordClient::new()
        .unwrap()
        .post(&url(&server), &payload())
        .await;
    assert_eq!(r.outcome, PostOutcome::Drop);
    assert_eq!(r.status, Some(400));
    assert_eq!(r.body.unwrap().len(), 500);
}

#[tokio::test]
async fn server_error_is_transient() {
    let server = respond(502, "").await;
    let r = DiscordClient::new()
        .unwrap()
        .post(&url(&server), &payload())
        .await;
    assert_eq!(r.outcome, PostOutcome::Transient);
    assert_eq!(r.status, Some(502));
}

#[tokio::test]
async fn rate_limited_then_ok() {
    let server = MockServer::start().await;
    Mock::given(method("POST"))
        .and(path(HOOK))
        .respond_with(ResponseTemplate::new(429).set_body_string(r#"{"retry_after":0.3}"#))
        .up_to_n_times(1)
        .mount(&server)
        .await;
    Mock::given(method("POST"))
        .and(path(HOOK))
        .respond_with(ResponseTemplate::new(204))
        .mount(&server)
        .await;
    let started = std::time::Instant::now();
    let r = DiscordClient::new()
        .unwrap()
        .post(&url(&server), &payload())
        .await;
    assert_eq!(r.outcome, PostOutcome::Ok);
    assert!(started.elapsed() >= Duration::from_millis(300));
    assert_eq!(server.received_requests().await.unwrap().len(), 2);
}

#[tokio::test]
async fn rate_limit_over_budget_is_transient() {
    let server = respond(429, r#"{"retry_after":1}"#).await;
    let client = DiscordClient::with_budget(Duration::from_millis(200)).unwrap();
    let r = client.post(&url(&server), &payload()).await;
    assert_eq!(r.outcome, PostOutcome::Transient);
    assert_eq!(r.status, Some(429));
    assert_eq!(server.received_requests().await.unwrap().len(), 1);
}

#[tokio::test]
async fn unreachable_is_transient() {
    // Port 9 (discard) on localhost: nothing listens there.
    let r = DiscordClient::new()
        .unwrap()
        .post("http://127.0.0.1:9/api/webhooks/1/tok", &payload())
        .await;
    assert_eq!(r.outcome, PostOutcome::Transient);
    assert_eq!(r.status, None);
}

#[tokio::test]
async fn sends_json_payload() {
    let server = MockServer::start().await;
    Mock::given(method("POST"))
        .and(path(HOOK))
        .and(query_param("wait", "false"))
        .and(header("content-type", "application/json"))
        .and(body_json(payload()))
        .respond_with(ResponseTemplate::new(204))
        .expect(1)
        .mount(&server)
        .await;
    let r = DiscordClient::new()
        .unwrap()
        .post(&url(&server), &payload())
        .await;
    assert_eq!(r.outcome, PostOutcome::Ok);
}

#[tokio::test]
async fn sends_a_user_agent() {
    let server = MockServer::start().await;
    Mock::given(method("POST"))
        .and(path(HOOK))
        .and(wiremock::matchers::header_regex(
            "user-agent",
            r"^DiscordBot \(https://github\.com/umutyerebakmaz/killreport, ",
        ))
        .respond_with(ResponseTemplate::new(204))
        .expect(1)
        .mount(&server)
        .await;
    let r = DiscordClient::new()
        .unwrap()
        .post(&url(&server), &payload())
        .await;
    assert_eq!(r.outcome, PostOutcome::Ok);
}

async fn slow(server: &MockServer, route: &str) {
    Mock::given(method("POST"))
        .and(path(route))
        .respond_with(ResponseTemplate::new(204).set_delay(Duration::from_millis(300)))
        .mount(server)
        .await;
}

#[tokio::test]
async fn posts_to_one_webhook_one_at_a_time() {
    let server = MockServer::start().await;
    slow(&server, HOOK).await;
    let client = DiscordClient::new().unwrap();
    let target = url(&server);
    let started = std::time::Instant::now();
    let body = payload();
    let (a, b) = tokio::join!(client.post(&target, &body), client.post(&target, &body));
    assert_eq!((a.outcome, b.outcome), (PostOutcome::Ok, PostOutcome::Ok));
    assert!(
        started.elapsed() >= Duration::from_millis(600),
        "{:?}",
        started.elapsed()
    );
}

#[tokio::test]
async fn different_webhooks_post_in_parallel() {
    let server = MockServer::start().await;
    slow(&server, HOOK).await;
    slow(&server, "/api/webhooks/2/tok").await;
    let client = DiscordClient::new().unwrap();
    let (one, two) = (url(&server), format!("{}/api/webhooks/2/tok", server.uri()));
    let started = std::time::Instant::now();
    let body = payload();
    let (a, b) = tokio::join!(client.post(&one, &body), client.post(&two, &body));
    assert_eq!((a.outcome, b.outcome), (PostOutcome::Ok, PostOutcome::Ok));
    assert!(
        started.elapsed() < Duration::from_millis(550),
        "{:?}",
        started.elapsed()
    );
}
