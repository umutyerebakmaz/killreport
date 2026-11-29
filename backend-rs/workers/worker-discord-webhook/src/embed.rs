//! The Discord card for one killmail. Pure. The Rust counterpart of
//! `buildKillmailEmbed` in
//! `backend/src/services/discord-webhook/discord-webhook.helpers.ts`, and
//! byte for byte the same JSON: the fixtures in `tests/fixtures/embed/` are
//! Node's own output.

use crate::plan::{EntityType, Kind};
use serde_json::Value;

/// An id/name pair read from the database; either half may be missing.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct NamedRef {
    pub id: Option<i32>,
    pub name: Option<String>,
}

#[derive(Clone, Debug)]
pub struct EmbedInput {
    pub kind: Kind,
    pub killmail_id: i32,
    pub frontend_url: String,
    pub ship_type_id: i32,
    pub ship_name: Option<String>,
    pub victim: NamedRef,
    pub victim_corp: NamedRef,
    pub victim_alliance: NamedRef,
    pub final_blow: NamedRef,
    pub final_blow_ship_name: Option<String>,
    pub total_value: Option<f64>,
    pub destroyed_value: Option<f64>,
    pub dropped_value: Option<f64>,
    pub attacker_count: i32,
    pub system: NamedRef,
    pub security_status: Option<f64>,
    pub region: NamedRef,
    /// The entities this channel matched on; the first gives the footer logo.
    pub entities: Vec<(EntityType, i32, Option<String>)>,
}

const KILL_COLOR: u32 = 0x2ecc71;
const LOSS_COLOR: u32 = 0xe74c3c;
const FIELD_LIMIT: usize = 1024;
const TITLE_LIMIT: usize = 256;
const FOOTER_LIMIT: usize = 2048;
const DESCRIPTION_LIMIT: usize = 4096;
const NAME_LIMIT: usize = 100;
const UNKNOWN: &str = "Unknown";
const IMAGE_BASE: &str = "https://images.evetech.net";
/// Discord draws the thumbnail at up to 80px; 256 keeps it sharp on 2x.
const RENDER_SIZE: u32 = 256;
/// U+2800 (braille blank) padding that gives every card the same width; see
/// `EMBED_WIDTH_PAD` in the Node helpers for why it sits in the description.
const EMBED_WIDTH_PAD: usize = 70;

#[derive(Clone, Copy)]
enum Page {
    Entity(EntityType),
    System,
    Region,
}

impl Page {
    fn path(self) -> &'static str {
        match self {
            Page::Entity(EntityType::Character) => "characters",
            Page::Entity(EntityType::Corporation) => "corporations",
            Page::Entity(EntityType::Alliance) => "alliances",
            Page::System => "solar-systems",
            Page::Region => "regions",
        }
    }
}

fn image_of(entity_type: EntityType, id: i32, size: u32) -> String {
    match entity_type {
        EntityType::Character => format!("{IMAGE_BASE}/characters/{id}/portrait?size={size}"),
        other => format!(
            "{IMAGE_BASE}/{}/{id}/logo?size={size}",
            Page::Entity(other).path()
        ),
    }
}

pub fn build_killmail_embed(input: &EmbedInput) -> Value {
    let base = input.frontend_url.trim_end_matches('/');
    let page_of = |page: Page, id: i32| format!("{base}/{}/{id}", page.path());

    // A linked, escaped name; an unknown name is plain `Unknown`, unlinked.
    let link = |page: Page, r: &NamedRef| -> String {
        let Some(name) = &r.name else {
            return UNKNOWN.to_string();
        };
        let text = escape_md(&cap(name, NAME_LIMIT));
        match r.id {
            None => text,
            Some(id) => format!("[{text}]({})", page_of(page, id)),
        }
    };
    let isk = |v: Option<f64>| v.map_or_else(|| UNKNOWN.to_string(), format_isk);

    // The victim is a character, or for a structure its corporation.
    let (author_type, author_ref) = if input.victim.name.is_some() {
        (EntityType::Character, &input.victim)
    } else {
        (EntityType::Corporation, &input.victim_corp)
    };
    let author = match (&author_ref.name, author_ref.id) {
        (Some(name), Some(id)) => serde_json::json!({
            "name": cap(name, TITLE_LIMIT),
            "icon_url": image_of(author_type, id, 128),
            "url": page_of(Page::Entity(author_type), id),
        }),
        (name, _) => serde_json::json!({
            "name": cap(name.as_deref().unwrap_or(UNKNOWN), TITLE_LIMIT),
        }),
    };

    let affiliation = if input.victim_corp.name.is_none() && input.victim_alliance.name.is_none() {
        UNKNOWN.to_string()
    } else {
        let mut parts = Vec::new();
        if input.victim_corp.name.is_some() {
            parts.push(link(
                Page::Entity(EntityType::Corporation),
                &input.victim_corp,
            ));
        }
        if input.victim_alliance.name.is_some() {
            parts.push(link(
                Page::Entity(EntityType::Alliance),
                &input.victim_alliance,
            ));
        }
        parts.join(", ")
    };

    let final_blow = if input.final_blow.name.is_none() && input.final_blow_ship_name.is_none() {
        UNKNOWN.to_string()
    } else {
        format!(
            "{}\n{}",
            link(Page::Entity(EntityType::Character), &input.final_blow),
            escape_md(input.final_blow_ship_name.as_deref().unwrap_or(UNKNOWN))
        )
    };

    let location = if input.system.name.is_none() && input.region.name.is_none() {
        UNKNOWN.to_string()
    } else {
        let security = input
            .security_status
            .map_or_else(String::new, |s| format!(" ({})", to_fixed(s, 1)));
        format!(
            "{}{security}\n{}",
            link(Page::System, &input.system),
            link(Page::Region, &input.region)
        )
    };

    let entity_names = input
        .entities
        .iter()
        .map(|(_, _, name)| name.as_deref().unwrap_or(UNKNOWN))
        .collect::<Vec<_>>()
        .join(", ");
    let mut footer = serde_json::json!({ "text": cap(&entity_names, FOOTER_LIMIT) });
    if let Some((entity_type, id, _)) = input.entities.first() {
        footer["icon_url"] = Value::String(image_of(*entity_type, *id, 64));
    }

    let embed = serde_json::json!({
        "author": author,
        "title": cap(input.ship_name.as_deref().unwrap_or(UNKNOWN), TITLE_LIMIT),
        "url": format!("{base}/killmails/{}", input.killmail_id),
        "description": cap(
            &format!("{affiliation} {}", "\u{2800}".repeat(EMBED_WIDTH_PAD)),
            DESCRIPTION_LIMIT,
        ),
        "color": match input.kind {
            Kind::Loss => LOSS_COLOR,
            Kind::Kill => KILL_COLOR,
        },
        "fields": [
            { "name": "Destroyed", "value": isk(input.destroyed_value), "inline": true },
            { "name": "Dropped", "value": isk(input.dropped_value), "inline": true },
            { "name": "Total", "value": format!("**{}**", isk(input.total_value)), "inline": true },
            { "name": "Final blow", "value": cap(&final_blow, FIELD_LIMIT), "inline": true },
            { "name": "Attackers", "value": input.attacker_count.to_string(), "inline": true },
            { "name": "Location", "value": cap(&location, FIELD_LIMIT), "inline": true },
        ],
        "thumbnail": {
            "url": format!("{IMAGE_BASE}/types/{}/render?size={RENDER_SIZE}", input.ship_type_id),
        },
        "footer": footer,
    });
    serde_json::json!({ "embeds": [embed], "allowed_mentions": { "parse": [] } })
}

const ISK_UNITS: [(f64, &str); 4] = [(1e12, "T"), (1e9, "B"), (1e6, "M"), (1e3, "K")];

/// The site's `formatISK` (frontend/src/utils/formatISK.ts) with an ISK
/// suffix: two decimals above a thousand, whole ISK below, as Node's
/// `Math.round(v).toLocaleString('en-US')` writes it.
pub fn format_isk(value: f64) -> String {
    for (size, unit) in ISK_UNITS {
        if value.abs() >= size {
            return format!("{}{unit} ISK", to_fixed(value / size, 2));
        }
    }
    // `Math.round`: halves go towards +∞. Below a thousand in magnitude, so
    // the result fits and needs at most one separator (999.5 → 1,000).
    let rounded = (value + 0.5).floor() as i64;
    format!("{} ISK", group_thousands(rounded))
}

fn group_thousands(n: i64) -> String {
    let digits = n.unsigned_abs().to_string();
    let mut out = String::new();
    for (i, c) in digits.chars().enumerate() {
        if i > 0 && (digits.len() - i).is_multiple_of(3) {
            out.push(',');
        }
        out.push(c);
    }
    if n < 0 {
        format!("-{out}")
    } else {
        out
    }
}

/// JavaScript's `Number.prototype.toFixed` for the magnitudes a card shows
/// (below 1e21). It rounds the exact binary value half up after taking the
/// sign off, where Rust's `{:.N}` rounds exact ties to even and keeps the
/// sign of `-0.0`.
pub(crate) fn to_fixed(value: f64, digits: usize) -> String {
    let negative = value < 0.0;
    // The exact decimal expansion of an f64 ends within 1074 places.
    let exact = format!("{:.1100}", value.abs());
    let (int_part, frac_part) = exact.split_once('.').unwrap_or((&exact, ""));
    let mut kept: Vec<u8> = int_part
        .bytes()
        .chain(frac_part.bytes().take(digits))
        .collect();
    if frac_part.as_bytes().get(digits).is_some_and(|&d| d >= b'5') {
        let mut i = kept.len();
        loop {
            if i == 0 {
                kept.insert(0, b'1');
                break;
            }
            i -= 1;
            if kept[i] == b'9' {
                kept[i] = b'0';
            } else {
                kept[i] += 1;
                break;
            }
        }
    }
    let split = kept.len() - digits;
    let int = std::str::from_utf8(&kept[..split]).unwrap();
    let frac = std::str::from_utf8(&kept[split..]).unwrap();
    let body = if digits == 0 {
        int.to_string()
    } else {
        format!("{int}.{frac}")
    };
    if negative {
        format!("-{body}")
    } else {
        body
    }
}

/// `String.prototype.slice(0, limit)`: counts UTF-16 code units. A cut
/// through a surrogate pair leaves U+FFFD where Node would keep half a pair.
pub(crate) fn cap(value: &str, limit: usize) -> String {
    let units: Vec<u16> = value.encode_utf16().take(limit).collect();
    String::from_utf16_lossy(&units)
}

/// Backslash the inline markdown characters. `#`, `-` and `>` only mean
/// something at the start of a line, and no name is ever placed there.
pub(crate) fn escape_md(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    for c in value.chars() {
        if matches!(
            c,
            '\\' | '*' | '_' | '~' | '`' | '|' | '[' | ']' | '(' | ')'
        ) {
            out.push('\\');
        }
        out.push(c);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cap_counts_utf16_units() {
        assert_eq!(cap("abc", 2), "ab");
        assert_eq!(cap("😀", 2), "😀");
        assert_eq!(cap("a😀b", 3), "a😀");
        // Node would keep a lone surrogate; a Rust String cannot.
        assert_eq!(cap("a😀b", 2), "a\u{FFFD}");
        assert_eq!(cap("short", 100), "short");
    }

    #[test]
    fn escape_md_escapes_inline_chars() {
        assert_eq!(
            escape_md(r"a*b_c~d`e|f[g]h(i)j\k"),
            r"a\*b\_c\~d\`e\|f\[g\]h\(i\)j\\k"
        );
        assert_eq!(escape_md("# - > plain"), "# - > plain");
    }

    #[test]
    fn format_isk_units() {
        assert_eq!(format_isk(1_500_000.0), "1.50M ISK");
        assert_eq!(format_isk(999.0), "999 ISK");
        assert_eq!(format_isk(999.5), "1,000 ISK");
        assert_eq!(format_isk(1e12), "1.00T ISK");
        assert_eq!(format_isk(-2_500.0), "-2.50K ISK");
        assert_eq!(format_isk(0.4), "0 ISK");
        assert_eq!(format_isk(1_125_000.0), "1.13M ISK");
    }

    #[test]
    fn to_fixed_matches_js() {
        assert_eq!(to_fixed(-0.0, 1), "0.0");
        assert_eq!(to_fixed(0.25, 1), "0.3");
        assert_eq!(to_fixed(-0.25, 1), "-0.3");
        assert_eq!(to_fixed(0.45, 1), "0.5");
        assert_eq!(to_fixed(1.125, 2), "1.13");
        assert_eq!(to_fixed(-0.04, 1), "-0.0");
        assert_eq!(to_fixed(0.9459, 1), "0.9");
        assert_eq!(to_fixed(9.995, 2), "9.99");
        assert_eq!(to_fixed(99.999, 2), "100.00");
    }
}
