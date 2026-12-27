//! The dogma attribute list fetch against a mock ESI.

use esi::{EsiClient, RateLimiter};
use queue_dogma_attributes::fetch_attribute_ids;
use serde_json::json;
use wiremock::matchers::{method, path};
use wiremock::{Mock, MockServer, ResponseTemplate};

fn client(server: &MockServer) -> EsiClient {
    EsiClient::with_base_url(RateLimiter::new(50), server.uri())
}

async fn list(server: &MockServer, response: ResponseTemplate) {
    Mock::given(method("GET"))
        .and(path("/dogma/attributes/"))
        .respond_with(response)
        .mount(server)
        .await;
}

#[tokio::test]
async fn fetches_the_list() {
    let server = MockServer::start().await;
    list(
        &server,
        ResponseTemplate::new(200).set_body_json(json!([3, 1])),
    )
    .await;

    let ids = fetch_attribute_ids(&client(&server)).await.unwrap();
    assert_eq!(ids, [3, 1]);
}

#[tokio::test]
async fn a_server_error_is_an_error() {
    let server = MockServer::start().await;
    list(&server, ResponseTemplate::new(500)).await;

    assert!(fetch_attribute_ids(&client(&server)).await.is_err());
}
