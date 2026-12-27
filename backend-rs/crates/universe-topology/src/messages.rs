//! The six topology messages, field for field what the Node chain sends and
//! reads, so either side can consume the other's queue.

use chrono::{SecondsFormat, Utc};
use runner::EntityQueueMessage;
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};

/// The fields every topology message opens with. Nothing reads them back, so
/// a message without them is still good.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Envelope {
    #[serde(default)]
    pub queued_at: String,
    /// The publishing script's name, such as `worker-solar-systems`.
    #[serde(default)]
    pub source: String,
}

impl Envelope {
    /// Stamped now, the way `Date.prototype.toISOString()` writes it.
    pub fn now(source: &str) -> Self {
        Self {
            queued_at: Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true),
            source: source.to_owned(),
        }
    }
}

/// A message of one celestial queue.
pub trait TopologyMessage: Serialize + DeserializeOwned {
    const QUEUE: &'static str;
    /// The celestial's own ID.
    fn id(&self) -> i32;
}

macro_rules! topology_message {
    ($(#[$doc:meta])* $name:ident, $queue:literal, $id:ident {
        $($(#[$attr:meta])* $field:ident: $type:ty,)*
    }) => {
        $(#[$doc])*
        #[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
        #[serde(rename_all = "camelCase")]
        pub struct $name {
            #[serde(flatten)]
            pub envelope: Envelope,
            pub $id: i32,
            pub solar_system_id: i32,
            $($(#[$attr])* pub $field: $type,)*
        }

        impl TopologyMessage for $name {
            const QUEUE: &'static str = $queue;
            fn id(&self) -> i32 {
                self.$id
            }
        }
    };
}

topology_message!(StarMessage, "esi_stars_queue", star_id {});
topology_message!(StargateMessage, "esi_stargates_queue", stargate_id {});
topology_message!(StationMessage, "esi_stations_queue", station_id {});
topology_message!(
    /// The child IDs are carried for the chain only: `worker-planets` turns
    /// them into messages, no table stores them.
    PlanetMessage, "esi_planets_queue", planet_id {
        /// 1-based position in ESI's `planets[]` array.
        orbit_index: i32,
        #[serde(default)]
        moon_ids: Vec<i32>,
        #[serde(default)]
        asteroid_belt_ids: Vec<i32>,
    }
);
topology_message!(
    MoonMessage,
    "esi_moons_queue",
    moon_id {
        planet_id: i32,
        /// 1-based position in ESI's `planets[].moons` array.
        orbit_index: i32,
    }
);
topology_message!(
    AsteroidBeltMessage,
    "esi_asteroid_belts_queue",
    belt_id {
        planet_id: i32,
        /// 1-based position in ESI's `planets[].asteroid_belts` array.
        orbit_index: i32,
    }
);

/// `Worker::parse_message` for a topology queue: the whole message has to
/// parse, so one without its parent IDs goes down the failure path.
pub fn parse<M: TopologyMessage>(body: &[u8]) -> Result<EntityQueueMessage, serde_json::Error> {
    let message: M = serde_json::from_slice(body)?;
    Ok(EntityQueueMessage::from_id(message.id()))
}

/// The JSON bodies of `messages`, in order.
pub fn bodies<M: TopologyMessage>(messages: &[M]) -> Vec<Vec<u8>> {
    messages
        .iter()
        .map(|m| serde_json::to_vec(m).expect("a topology message always serializes"))
        .collect()
}
