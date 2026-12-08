//! What to do when R2Z2 has no file at our sequence (spec §2).
//!
//! A file can be missing because nothing has happened yet (the head is not
//! past us), because the sequence has a gap or the file has expired, or
//! because the head moved before the file became readable. Most 404s are the
//! first kind, and R2Z2 temporarily blocks an IP for excessive 404s or
//! `sequence.json` requests, so the head is asked only after [`HEAD_EVERY`]
//! 404s in a row at the same number — about a minute at the 6 s idle wait.
//! A skipped number leaves no trace — no killmail ID, nothing
//! `killmail_refs` could keep — so a number is skipped only when the head is
//! ahead after that minute. [`SKIPS`] skips in a row mean the saved number
//! has fallen out of what R2Z2 still keeps: jump to the head instead of
//! walking there.

/// 404s in a row at the same number before `sequence.json` is asked.
pub const HEAD_EVERY: u32 = 10;
/// Skips in a row before jumping to the head.
pub const SKIPS: u32 = 10;

/// The run of misses so far. A found killmail resets it.
#[derive(Debug, Default, Clone, PartialEq, Eq)]
pub struct Gap {
    misses: u32,
    skipped: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Step {
    /// Try the same number again after the empty-feed delay.
    Wait,
    /// Give up on this number; read this one next.
    Skip(i64),
    /// The saved number is out of R2Z2's range; continue from the head.
    JumpTo(i64),
}

/// A 404 at our number. `true` when it is time to ask the head and pass it
/// to [`on_head`]; until then, wait. The count restarts here, not in
/// `on_head`, so a `sequence.json` that fails is not asked again on the very
/// next 404.
pub fn on_not_found(gap: &mut Gap) -> bool {
    gap.misses += 1;
    if gap.misses < HEAD_EVERY {
        return false;
    }
    gap.misses = 0;
    true
}

/// The head as `sequence.json` gave it, after [`HEAD_EVERY`] 404s at
/// `current`.
pub fn on_head(gap: &mut Gap, current: i64, head: i64) -> Step {
    if head <= current {
        return Step::Wait;
    }
    gap.skipped += 1;
    if gap.skipped == SKIPS {
        gap.skipped = 0;
        return Step::JumpTo(head);
    }
    Step::Skip(current + 1)
}

/// A file was there: the misses are over.
pub fn on_found(gap: &mut Gap) {
    *gap = Gap::default();
}
