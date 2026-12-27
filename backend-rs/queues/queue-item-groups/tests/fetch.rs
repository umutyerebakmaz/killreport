//! The item group list fetch against a mock ESI.

use esi::{EsiClient, RateLimiter};
use queue_item_groups::fetch_item_group_ids;
use serde_json::json;
use wiremock::matchers::{method, path, query_param};
use wiremock::{Mock, MockServer, ResponseTemplate};

fn client(server: &MockServer) -> EsiClient {
    EsiClient::with_base_url(RateLimiter::new(50), server.uri())
}

async fn page(server: &MockServer, n: &str, response: ResponseTemplate) {
    Mock::given(method("GET"))
        .and(path("/universe/groups/"))
        .and(query_param("page", n))
        .respond_with(response.insert_header("x-pages", "2"))
        .mount(server)
        .await;
}

#[tokio::test]
async fn fetches_every_page() {
    let server = MockServer::start().await;
    page(
        &server,
        "1",
        ResponseTemplate::new(200).set_body_json(json!([1, 2])),
    )
    .await;
    page(
        &server,
        "2",
        ResponseTemplate::new(200).set_body_json(json!([3])),
    )
    .await;

    let ids = fetch_item_group_ids(&client(&server)).await.unwrap();
    assert_eq!(ids, [1, 2, 3]);
}

#[tokio::test]
async fn a_failed_page_is_an_error() {
    let server = MockServer::start().await;
    page(
        &server,
        "1",
        ResponseTemplate::new(200).set_body_json(json!([1, 2])),
    )
    .await;
    page(&server, "2", ResponseTemplate::new(500)).await;

    assert!(fetch_item_group_ids(&client(&server)).await.is_err());
}
