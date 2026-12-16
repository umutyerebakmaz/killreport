//! Every integration test of this crate in one test binary: each file
//! under `tests/` is a module here, not a binary of its own, so a test
//! build links once per crate instead of once per file.

mod failure;
mod message;
mod publish;
mod topology;
