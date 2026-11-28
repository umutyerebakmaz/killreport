//! One element of a zKillboard `/page/N/` array: the ESI killmail at top
//! level (`killmail_id`, `killmail_time`, `solar_system_id`, `victim`,
//! `attackers`) plus a `zkb` object holding the hash. Not an R2Z2 envelope,
//! so worker-redisq's `parse` does not apply; `KillmailDetail` decodes the
//! value directly and serde ignores `zkb`.

use killmail_writer::KillmailDetail;
use serde_json::Value;

/// What one page element is good for.
#[derive(Debug)]
pub enum Element {
    /// Complete: save it as it is.
    Killmail {
        id: i32,
        hash: String,
        detail: KillmailDetail,
    },
    /// Has an ID and hash but not a usable body; the detail comes from ESI.
    Ref { id: i32, hash: String },
    /// No ID or no hash; nothing can be done with it.
    Invalid(String),
}

pub fn parse_element(value: &Value) -> Element {
    let Some(id) = value
        .get("killmail_id")
        .and_then(Value::as_i64)
        .and_then(|id| i32::try_from(id).ok())
    else {
        return Element::Invalid("element has no killmail_id".into());
    };
    let Some(hash) = value
        .pointer("/zkb/hash")
        .and_then(Value::as_str)
        .filter(|h| !h.is_empty())
    else {
        return Element::Invalid(format!("killmail {id} has no hash"));
    };
    let hash = hash.to_owned();
    match serde_json::from_value::<KillmailDetail>(value.clone()).ok() {
        Some(detail) if !detail.attackers.is_empty() => Element::Killmail { id, hash, detail },
        _ => Element::Ref { id, hash },
    }
}
