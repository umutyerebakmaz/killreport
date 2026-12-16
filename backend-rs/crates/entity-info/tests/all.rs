//! Every integration test of this crate in one test binary: each file
//! under `tests/` is a module here, not a binary of its own, so a test
//! build links once per crate instead of once per file.

mod alliance_parse;
mod alliance_upsert;
mod character_parse;
mod character_upsert;
mod corporation_parse;
mod corporation_upsert;
mod fetch;
mod title_fields;
mod type_parse;
mod type_upsert;
mod warnings;
