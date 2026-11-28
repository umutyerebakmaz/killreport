//! zKillboard history import: the HTTP client and the spacing every
//! request waits on.

pub mod element;
pub mod months;
pub mod page;
pub mod spacer;
pub mod zkill;

pub use spacer::Spacer;
pub use zkill::{MonthStats, Slice, ZkillClient, BASE_URL};
