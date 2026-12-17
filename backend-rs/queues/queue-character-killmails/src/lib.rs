//! The character killmail queue publisher's testable parts: reading the
//! character IDs off the command line.

pub mod cli;

/// The queue `worker-zkillboard` consumes.
pub const QUEUE_NAME: &str = "zkillboard_character_queue";
/// The `source` field of every message, the Node script's name.
pub const SOURCE: &str = "queue-character-killmails";

/// The arguments split into character IDs and the arguments that are not
/// one. Unlike `parseInt`, `"12abc"` is not 12.
pub fn parse_ids(args: &[String]) -> (Vec<i32>, Vec<&str>) {
    let mut ids = Vec::new();
    let mut invalid = Vec::new();
    for arg in args {
        match arg.parse() {
            Ok(id) if id > 0 => ids.push(id),
            _ => invalid.push(arg.as_str()),
        }
    }
    (ids, invalid)
}
