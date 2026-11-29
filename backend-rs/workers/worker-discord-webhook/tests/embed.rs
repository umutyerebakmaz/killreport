//! The card must be byte for byte the Node card. Each fixture under
//! `fixtures/embed/` holds an input and the JSON that Node's
//! `buildKillmailEmbed` produced for it; regenerate them from the Node code,
//! never by hand.

use serde::Deserialize;
use std::path::Path;
use worker_discord_webhook::embed::{build_killmail_embed, EmbedInput, NamedRef};
use worker_discord_webhook::plan::{EntityType, Kind};

#[derive(Deserialize)]
struct Fixture {
    input: Input,
    output: serde_json::Value,
}

#[derive(Deserialize)]
struct Ref {
    id: Option<i32>,
    name: Option<String>,
}

#[derive(Deserialize)]
struct Entity {
    #[serde(rename = "type")]
    entity_type: String,
    id: i32,
    name: Option<String>,
}

#[derive(Deserialize)]
struct Input {
    kind: String,
    killmail_id: i32,
    frontend_url: String,
    ship_type_id: i32,
    ship_name: Option<String>,
    victim: Ref,
    victim_corp: Ref,
    victim_alliance: Ref,
    final_blow: Ref,
    final_blow_ship_name: Option<String>,
    total_value: Option<f64>,
    destroyed_value: Option<f64>,
    dropped_value: Option<f64>,
    attacker_count: i32,
    system: Ref,
    security_status: Option<f64>,
    region: Ref,
    entities: Vec<Entity>,
}

fn named(r: Ref) -> NamedRef {
    NamedRef {
        id: r.id,
        name: r.name,
    }
}

impl From<Input> for EmbedInput {
    fn from(i: Input) -> Self {
        EmbedInput {
            kind: if i.kind == "loss" {
                Kind::Loss
            } else {
                Kind::Kill
            },
            killmail_id: i.killmail_id,
            frontend_url: i.frontend_url,
            ship_type_id: i.ship_type_id,
            ship_name: i.ship_name,
            victim: named(i.victim),
            victim_corp: named(i.victim_corp),
            victim_alliance: named(i.victim_alliance),
            final_blow: named(i.final_blow),
            final_blow_ship_name: i.final_blow_ship_name,
            total_value: i.total_value,
            destroyed_value: i.destroyed_value,
            dropped_value: i.dropped_value,
            attacker_count: i.attacker_count,
            system: named(i.system),
            security_status: i.security_status,
            region: named(i.region),
            entities: i
                .entities
                .into_iter()
                .map(|e| (EntityType::from_db(&e.entity_type).unwrap(), e.id, e.name))
                .collect(),
        }
    }
}

#[test]
fn fixtures_match_node() {
    let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/embed");
    let mut count = 0;
    for entry in std::fs::read_dir(dir).unwrap() {
        let path = entry.unwrap().path();
        let name = path.file_stem().unwrap().to_string_lossy().into_owned();
        let fixture: Fixture =
            serde_json::from_str(&std::fs::read_to_string(&path).unwrap()).unwrap();
        let input: EmbedInput = fixture.input.into();
        assert_eq!(build_killmail_embed(&input), fixture.output, "{name}");
        count += 1;
    }
    assert_eq!(count, 11);
}
