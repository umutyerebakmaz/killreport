//! The six message types against the Node contract,
//! `backend/src/queues/topology-messages.ts`.

use serde_json::{json, Value};
use universe_topology::{
    bodies, parse, AsteroidBeltMessage, Envelope, MoonMessage, PlanetMessage, StarMessage,
    StargateMessage, StationMessage, TopologyMessage,
};

fn envelope() -> Envelope {
    Envelope {
        queued_at: "2026-12-27T10:00:00.000Z".into(),
        source: "worker-planets".into(),
    }
}

fn body(message: &impl TopologyMessage) -> Value {
    serde_json::from_slice(&bodies(std::slice::from_ref(message))[0]).unwrap()
}

fn with_envelope(mut fields: Value) -> Value {
    fields["queuedAt"] = json!("2026-12-27T10:00:00.000Z");
    fields["source"] = json!("worker-planets");
    fields
}

#[test]
fn messages_match_the_node_contract() {
    let envelope = envelope();
    let star = StarMessage {
        envelope: envelope.clone(),
        star_id: 1,
        solar_system_id: 9,
    };
    assert_eq!(
        body(&star),
        with_envelope(json!({ "starId": 1, "solarSystemId": 9 }))
    );
    let stargate = StargateMessage {
        envelope: envelope.clone(),
        stargate_id: 1,
        solar_system_id: 9,
    };
    assert_eq!(
        body(&stargate),
        with_envelope(json!({ "stargateId": 1, "solarSystemId": 9 }))
    );
    let station = StationMessage {
        envelope: envelope.clone(),
        station_id: 1,
        solar_system_id: 9,
    };
    assert_eq!(
        body(&station),
        with_envelope(json!({ "stationId": 1, "solarSystemId": 9 }))
    );
    let planet = PlanetMessage {
        envelope: envelope.clone(),
        planet_id: 1,
        solar_system_id: 9,
        orbit_index: 2,
        moon_ids: vec![5, 6],
        asteroid_belt_ids: vec![],
    };
    assert_eq!(
        body(&planet),
        with_envelope(json!({
            "planetId": 1, "solarSystemId": 9, "orbitIndex": 2,
            "moonIds": [5, 6], "asteroidBeltIds": []
        }))
    );
    let moon = MoonMessage {
        envelope: envelope.clone(),
        moon_id: 1,
        solar_system_id: 9,
        planet_id: 4,
        orbit_index: 3,
    };
    assert_eq!(
        body(&moon),
        with_envelope(json!({
            "moonId": 1, "solarSystemId": 9, "planetId": 4, "orbitIndex": 3
        }))
    );
    let belt = AsteroidBeltMessage {
        envelope,
        belt_id: 1,
        solar_system_id: 9,
        planet_id: 4,
        orbit_index: 3,
    };
    assert_eq!(
        body(&belt),
        with_envelope(json!({
            "beltId": 1, "solarSystemId": 9, "planetId": 4, "orbitIndex": 3
        }))
    );
}

#[test]
fn the_queues_are_the_node_ones() {
    assert_eq!(StarMessage::QUEUE, "esi_stars_queue");
    assert_eq!(StargateMessage::QUEUE, "esi_stargates_queue");
    assert_eq!(StationMessage::QUEUE, "esi_stations_queue");
    assert_eq!(PlanetMessage::QUEUE, "esi_planets_queue");
    assert_eq!(MoonMessage::QUEUE, "esi_moons_queue");
    assert_eq!(AsteroidBeltMessage::QUEUE, "esi_asteroid_belts_queue");
}

#[test]
fn an_envelope_is_stamped_the_way_node_stamps_it() {
    let envelope = Envelope::now("queue-moons");
    assert_eq!(envelope.source, "queue-moons");
    assert_eq!(envelope.queued_at.len(), "2026-12-27T10:00:00.000Z".len());
    assert!(envelope.queued_at.ends_with('Z'));
}

#[test]
fn a_message_names_its_own_id() {
    let body = br#"{"queuedAt":"x","source":"y","moonId":7,"solarSystemId":9,"planetId":4,"orbitIndex":1}"#;
    assert_eq!(parse::<MoonMessage>(body).unwrap().entity_id, 7);
}

#[test]
fn a_missing_parent_id_is_refused() {
    let no_system = br#"{"queuedAt":"x","source":"y","starId":7}"#;
    assert!(parse::<StarMessage>(no_system).is_err());
    let no_planet = br#"{"queuedAt":"x","source":"y","moonId":7,"solarSystemId":9,"orbitIndex":1}"#;
    assert!(parse::<MoonMessage>(no_planet).is_err());
}

#[test]
fn absent_child_lists_are_empty() {
    let body = br#"{"queuedAt":"x","source":"y","planetId":7,"solarSystemId":9,"orbitIndex":1}"#;
    let planet: PlanetMessage = serde_json::from_slice(body).unwrap();
    assert!(planet.moon_ids.is_empty());
    assert!(planet.asteroid_belt_ids.is_empty());
}
