//! What the universe chain's crates share: the message contracts (the Rust
//! side of `backend/src/queues/topology-messages.ts`) and how a queue
//! publisher sends them. See the spec,
//! `docs/superpowers/specs/2026-12-27-rust-universe-chain-design.md`.
//!
//! A leaf worker creates its own row, so its message carries the parent IDs
//! that only the `/universe/systems/{id}/` answer holds.

pub mod cli;
mod messages;
mod shared;

pub use messages::{
    bodies, parse, AsteroidBeltMessage, Envelope, MoonMessage, PlanetMessage, StarMessage,
    StargateMessage, StationMessage, TopologyMessage,
};
pub use shared::{chain_summary, Position};
