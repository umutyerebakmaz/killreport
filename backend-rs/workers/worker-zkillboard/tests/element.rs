//! One element of a zKillboard `/page/N/` array: the ESI killmail at top
//! level plus `zkb`.

use serde_json::{json, Value};
use worker_zkillboard::element::{parse_element, Element};

fn fixture() -> Value {
    serde_json::from_str(include_str!("fixtures/zkill_page_element.json")).unwrap()
}

#[test]
fn a_full_element_is_a_killmail() {
    match parse_element(&fixture()) {
        Element::Killmail { id, hash, detail } => {
            assert_eq!(id, 123456789);
            assert_eq!(hash, "0123456789abcdef0123456789abcdef01234567");
            assert_eq!(detail.killmail_id, 123456789);
            assert_eq!(detail.solar_system_id, 30000142);
            assert_eq!(detail.attackers.len(), 2);
            assert_eq!(detail.victim.ship_type_id, 17738);
            assert_eq!(detail.victim.items.len(), 1);
            assert_eq!(detail.victim.items[0].item_type_id, Some(3001));
        }
        other => panic!("expected Killmail, got {other:?}"),
    }
}

#[test]
fn no_zkb_is_invalid_for_want_of_a_hash() {
    let mut v = fixture();
    v.as_object_mut().unwrap().remove("zkb");
    match parse_element(&v) {
        Element::Invalid(reason) => assert!(reason.contains("hash"), "{reason}"),
        other => panic!("expected Invalid, got {other:?}"),
    }
}

#[test]
fn no_killmail_id_is_invalid() {
    let mut v = fixture();
    v.as_object_mut().unwrap().remove("killmail_id");
    assert!(matches!(parse_element(&v), Element::Invalid(_)));
}

#[test]
fn a_non_object_is_invalid() {
    assert!(matches!(parse_element(&json!(7)), Element::Invalid(_)));
}

#[test]
fn no_attackers_is_a_ref() {
    let mut v = fixture();
    v["attackers"] = json!([]);
    match parse_element(&v) {
        Element::Ref { id, hash } => {
            assert_eq!(id, 123456789);
            assert_eq!(hash, "0123456789abcdef0123456789abcdef01234567");
        }
        other => panic!("expected Ref, got {other:?}"),
    }
}

#[test]
fn no_victim_is_a_ref() {
    let mut v = fixture();
    v.as_object_mut().unwrap().remove("victim");
    assert!(matches!(
        parse_element(&v),
        Element::Ref { id: 123456789, .. }
    ));
}
