//! The Discord webhook worker's parts, split from the binary so the tests can
//! reach them: which webhooks get a killmail (`plan`), the card (`embed`),
//! the Discord HTTP call (`client`) and the delivery flow (`deliver`).

pub mod client;
pub mod embed;
pub mod plan;
