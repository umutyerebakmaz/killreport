//! The constellation list fetch against a mock ESI.

use esi::{EsiClient, RateLimiter};
use queue_constellations::fetch_constellation_ids;
use serde_json::json;
use wiremock::matchers::{method, path};
use wiremock::{Mock, MockServer, ResponseTemplate};

async fn fetch(response: ResponseTemplate) -> Result<Vec<i32>, esi::EsiError> {
    let server = MockServer::start().await;
    Mock::given(method("GET"))
        .and(path("/universe/constellations/"))
        .respond_with(response)
        .mount(&server)
        .await;
    fetch_constellation_ids(EsiClient::with_base_url(RateLimiter::new(50), server.uri())).await
}

#[tokio::test]
async fn fetches_the_list() {
    let response = ResponseTemplate::new(200).set_body_json(json!([3, 1]));
    assert_eq!(fetch(response).await.unwrap(), [3, 1]);
}

#[tokio::test]
async fn a_server_error_is_an_error() {
    assert!(fetch(ResponseTemplate::new(500)).await.is_err());
}
