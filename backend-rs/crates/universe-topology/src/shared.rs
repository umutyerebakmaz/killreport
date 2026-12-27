//! Small pieces more than one universe worker needs.

use runner::Totals;
use serde::Deserialize;

/// A `position` object of an ESI universe answer, in metres.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize)]
pub struct Position {
    pub x: f64,
    pub y: f64,
    pub z: f64,
}

/// The drained-queue line of a worker that also publishes: what happened to
/// its rows, then how many messages it sent on.
pub fn chain_summary(totals: &Totals) -> String {
    format!(
        "📊 final: {} processed ({} created, {} updated, {} unchanged, {} errors), \
         {} messages queued",
        totals.processed(),
        totals.created(),
        totals.updated(),
        totals.unchanged(),
        totals.errors(),
        totals.queued()
    )
}
