//! The 404 rule (spec §2): ask `sequence.json` only after ten 404s in a row
//! at the same number; wait while the head is not ahead, skip the number
//! when it is; after ten skips in a row, jump to the head.

use worker_redisq::stream::{on_found, on_head, on_not_found, Gap, Step, HEAD_EVERY};

/// 404s until the rule asks for the head; how many it took.
fn misses_until_head(gap: &mut Gap) -> u32 {
    let mut n = 1;
    while !on_not_found(gap) {
        n += 1;
    }
    n
}

#[test]
fn asks_for_the_head_only_on_the_tenth_404_in_a_row() {
    let mut gap = Gap::default();
    assert_eq!(HEAD_EVERY, 10);
    assert_eq!(misses_until_head(&mut gap), 10);
}

#[test]
fn waits_while_the_head_is_not_ahead() {
    let mut gap = Gap::default();
    for head in [99, 100] {
        misses_until_head(&mut gap);
        assert_eq!(on_head(&mut gap, 100, head), Step::Wait);
        // The next ten 404s start a new count.
        assert_eq!(misses_until_head(&mut gap), 10);
        on_head(&mut gap, 100, head);
    }
}

#[test]
fn skips_when_the_head_is_ahead() {
    let mut gap = Gap::default();
    misses_until_head(&mut gap);
    assert_eq!(on_head(&mut gap, 100, 105), Step::Skip(101));
    // The next number starts its own count.
    assert_eq!(misses_until_head(&mut gap), 10);
}

fn skip_once(gap: &mut Gap, current: i64, head: i64) -> Step {
    misses_until_head(gap);
    on_head(gap, current, head)
}

#[test]
fn ten_skips_jump_to_the_head() {
    let mut gap = Gap::default();
    for n in 0..9 {
        assert_eq!(skip_once(&mut gap, 100 + n, 5000), Step::Skip(101 + n));
    }
    assert_eq!(skip_once(&mut gap, 109, 5000), Step::JumpTo(5000));
    // The count starts again after a jump.
    assert_eq!(skip_once(&mut gap, 5000, 6000), Step::Skip(5001));
}

#[test]
fn a_found_killmail_resets_the_misses_and_the_skip_count() {
    let mut gap = Gap::default();
    for n in 0..9 {
        skip_once(&mut gap, 100 + n, 5000);
    }
    for _ in 0..5 {
        on_not_found(&mut gap);
    }
    on_found(&mut gap);
    assert_eq!(misses_until_head(&mut gap), 10);
    assert_eq!(on_head(&mut gap, 110, 5000), Step::Skip(111));
}
