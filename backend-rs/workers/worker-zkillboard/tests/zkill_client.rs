use std::time::Duration;

use mq::HttpStatusError;
use wiremock::matchers::{header, method, path};
use wiremock::{Mock, MockServer, ResponseTemplate};
use worker_zkillboard::{MonthStats, Slice, Spacer, ZkillClient};

fn client(server: &MockServer) -> ZkillClient {
    ZkillClient::new(&server.uri(), Spacer::new(None, Duration::from_millis(1)))
}

fn is_throttle(err: &anyhow::Error) -> bool {
    err.downcast_ref::<HttpStatusError>()
        .is_some_and(|e| e.status == 429)
}

#[tokio::test]
async fn month_page_builds_path() {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/characterID/7/losses/year/2015/month/3/page/2/"))
        .and(header(
            "user-agent",
            "Killreport - github.com/umutyerebakmaz/killreport",
        ))
        .respond_with(
            ResponseTemplate::new(200).set_body_json(serde_json::json!([{"killmail_id": 1}])),
        )
        .expect(1)
        .mount(&server)
        .await;
    let page = client(&server)
        .month_page(7, 2015, 3, Slice::Losses, 2)
        .await
        .unwrap();
    assert_eq!(page.len(), 1);
}

#[tokio::test]
async fn month_page_slice_paths() {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/characterID/7/year/2015/month/3/page/1/"))
        .respond_with(ResponseTemplate::new(200).set_body_json(serde_json::json!([])))
        .expect(1)
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/characterID/7/kills/year/2015/month/3/page/1/"))
        .respond_with(ResponseTemplate::new(200).set_body_json(serde_json::json!([])))
        .expect(1)
        .mount(&server)
        .await;
    let c = client(&server);
    c.month_page(7, 2015, 3, Slice::All, 1).await.unwrap();
    c.month_page(7, 2015, 3, Slice::Kills, 1).await.unwrap();
}

#[tokio::test]
async fn stats_reads_months() {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/stats/characterID/7/"))
        .respond_with(ResponseTemplate::new(200).set_body_json(serde_json::json!({
            "months": {"201503": {"year": 2015, "month": 3, "shipsDestroyed": 4, "shipsLost": 2}}
        })))
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/stats/characterID/8/"))
        .respond_with(ResponseTemplate::new(200).set_body_json(serde_json::json!({})))
        .mount(&server)
        .await;
    let c = client(&server);
    assert_eq!(
        c.stats(7).await.unwrap(),
        vec![MonthStats {
            year: 2015,
            month: 3,
            ships_destroyed: 4,
            ships_lost: 2
        }]
    );
    assert!(c.stats(8).await.unwrap().is_empty());
}

#[tokio::test]
async fn stats_follows_one_redirect() {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/stats/characterID/7/"))
        .respond_with(
            ResponseTemplate::new(302).insert_header("Location", "/stats/characterID/7/kills/"),
        )
        .mount(&server)
        .await;
    Mock::given(method("GET"))
        .and(path("/stats/characterID/7/kills/"))
        .respond_with(ResponseTemplate::new(200).set_body_json(serde_json::json!({
            "months": {"201503": {"year": 2015, "month": 3, "shipsDestroyed": 1, "shipsLost": 0}}
        })))
        .mount(&server)
        .await;
    assert_eq!(client(&server).stats(7).await.unwrap().len(), 1);
}

#[tokio::test]
async fn month_page_does_not_follow_redirects() {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .respond_with(ResponseTemplate::new(302).insert_header("Location", "/elsewhere/"))
        .mount(&server)
        .await;
    let err = client(&server)
        .month_page(7, 2015, 3, Slice::All, 1)
        .await
        .unwrap_err();
    assert!(!is_throttle(&err));
}

#[tokio::test]
async fn error_body_is_failure() {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .respond_with(
            ResponseTemplate::new(200)
                .set_body_json(serde_json::json!({"error": "page value > 100 not allowed"})),
        )
        .mount(&server)
        .await;
    let err = client(&server)
        .month_page(7, 2015, 3, Slice::All, 101)
        .await
        .unwrap_err();
    assert!(err.downcast_ref::<HttpStatusError>().is_none());
}

#[tokio::test]
async fn throttles_are_429() {
    for template in [
        ResponseTemplate::new(403),
        ResponseTemplate::new(429),
        ResponseTemplate::new(302).insert_header("Location", "/api/blocked.json"),
    ] {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .respond_with(template.clone())
            .mount(&server)
            .await;
        let c = client(&server);
        let err = c.month_page(7, 2015, 3, Slice::All, 1).await.unwrap_err();
        assert!(is_throttle(&err), "month_page: {err:?}");
        let err = c.stats(7).await.unwrap_err();
        assert!(is_throttle(&err), "stats: {err:?}");
    }
}

#[tokio::test]
async fn server_error_and_bad_json_fail() {
    for template in [
        ResponseTemplate::new(503),
        ResponseTemplate::new(200).set_body_string("<html>oops</html>"),
        ResponseTemplate::new(200).set_body_json(serde_json::json!({"x": 1})),
    ] {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .respond_with(template)
            .mount(&server)
            .await;
        let err = client(&server)
            .month_page(7, 2015, 3, Slice::All, 1)
            .await
            .unwrap_err();
        assert!(!is_throttle(&err));
    }
}

#[tokio::test]
async fn stats_error_body_is_failure() {
    for body in [
        serde_json::json!({"error": "something broke"}),
        serde_json::json!([]),
    ] {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .respond_with(ResponseTemplate::new(200).set_body_json(body))
            .mount(&server)
            .await;
        let err = client(&server).stats(7).await.unwrap_err();
        assert!(err.downcast_ref::<HttpStatusError>().is_none());
    }
}
