//! Reading character IDs off the command line.

use queue_character_killmails::parse_ids;

fn args(list: &[&str]) -> Vec<String> {
    list.iter().map(|s| s.to_string()).collect()
}

#[test]
fn keeps_valid_ids_in_order() {
    let args = args(&["95465499", "abc", "123456789"]);
    let (ids, invalid) = parse_ids(&args);
    assert_eq!(ids, [95465499, 123456789]);
    assert_eq!(invalid, ["abc"]);
}

#[test]
fn rejects_partial_zero_and_negative_numbers() {
    let args = args(&["12abc", "0", "-5"]);
    let (ids, invalid) = parse_ids(&args);
    assert!(ids.is_empty());
    assert_eq!(invalid, ["12abc", "0", "-5"]);
}
