//! `killreport-rs`: every queue publisher and worker in one binary, chosen
//! by its first argument.
//!
//! ```text
//! killreport-rs worker-redisq
//! killreport-rs queue-backfill-values --limit=10000
//! ```
//!
//! One binary is not one process. Each subcommand runs the crate's own `main`
//! in a process of its own, with its own runtime, RabbitMQ connection and
//! database pool, so a job that crashes, stops or restarts touches no other.
//! The subcommand is the crate's name under `queues/` or `workers/`; the
//! arguments after it reach the job through `runner::args()`.

use std::process::{ExitCode, Termination};

/// A crate's `main`, wrapped so that every one exits the same way.
type Main = fn() -> ExitCode;

/// Every subcommand and the `main` it runs.
const COMMANDS: &[(&str, Main)] = &[
    ("doctor-topology", || report(doctor_topology::cli::main)),
    ("fetch-killmail", || report(fetch_killmail::cli::main)),
    ("queue-alliance-corporation-characters", || {
        report(queue_alliance_corporation_characters::cli::main)
    }),
    ("queue-alliance-corporations", || {
        report(queue_alliance_corporations::cli::main)
    }),
    ("queue-alliances", || report(queue_alliances::cli::main)),
    ("queue-asteroid-belts", || {
        report(queue_asteroid_belts::cli::main)
    }),
    ("queue-backfill-values", || {
        report(queue_backfill_values::cli::main)
    }),
    ("queue-categories", || report(queue_categories::cli::main)),
    ("queue-character-corporation-history", || {
        report(queue_character_corporation_history::cli::main)
    }),
    ("queue-character-corporations", || {
        report(queue_character_corporations::cli::main)
    }),
    ("queue-character-killmails", || {
        report(queue_character_killmails::cli::main)
    }),
    ("queue-characters", || report(queue_characters::cli::main)),
    ("queue-constellations", || {
        report(queue_constellations::cli::main)
    }),
    ("queue-corporations", || {
        report(queue_corporations::cli::main)
    }),
    ("queue-dogma-attributes", || {
        report(queue_dogma_attributes::cli::main)
    }),
    ("queue-dogma-effects", || {
        report(queue_dogma_effects::cli::main)
    }),
    ("queue-item-groups", || report(queue_item_groups::cli::main)),
    ("queue-killmail-alliances", || {
        report(queue_killmail_alliances::cli::main)
    }),
    ("queue-killmail-characters", || {
        report(queue_killmail_characters::cli::main)
    }),
    ("queue-killmail-corporations", || {
        report(queue_killmail_corporations::cli::main)
    }),
    ("queue-killmail-items", || {
        report(queue_killmail_items::cli::main)
    }),
    ("queue-killmail-refs", || {
        report(queue_killmail_refs::cli::main)
    }),
    ("queue-killmail-types", || {
        report(queue_killmail_types::cli::main)
    }),
    ("queue-market-history", || {
        report(queue_market_history::cli::main)
    }),
    ("queue-missing-groups", || {
        report(queue_missing_groups::cli::main)
    }),
    ("queue-moons", || report(queue_moons::cli::main)),
    ("queue-planets", || report(queue_planets::cli::main)),
    ("queue-prices", || report(queue_prices::cli::main)),
    ("queue-regions", || report(queue_regions::cli::main)),
    ("queue-solar-systems", || {
        report(queue_solar_systems::cli::main)
    }),
    ("queue-stargates", || report(queue_stargates::cli::main)),
    ("queue-stars", || report(queue_stars::cli::main)),
    ("queue-stations", || report(queue_stations::cli::main)),
    ("queue-type-dogma", || report(queue_type_dogma::cli::main)),
    ("queue-types", || report(queue_types::cli::main)),
    ("queue-zkillboard", || report(queue_zkillboard::cli::main)),
    ("update-alliance-counts", || {
        report(update_alliance_counts::cli::main)
    }),
    ("worker-alliance-corporations", || {
        report(worker_alliance_corporations::cli::main)
    }),
    ("worker-alliance-snapshots", || {
        report(worker_alliance_snapshots::cli::main)
    }),
    ("worker-asteroid-belts", || {
        report(worker_asteroid_belts::cli::main)
    }),
    ("worker-backfill-values", || {
        report(worker_backfill_values::cli::main)
    }),
    ("worker-bloodlines", || report(worker_bloodlines::cli::main)),
    ("worker-character-corporation-history", || {
        report(worker_character_corporation_history::cli::main)
    }),
    ("worker-constellations", || {
        report(worker_constellations::cli::main)
    }),
    ("worker-corporation-killmails", || {
        report(worker_corporation_killmails::cli::main)
    }),
    ("worker-corporation-snapshots", || {
        report(worker_corporation_snapshots::cli::main)
    }),
    ("worker-discord-webhook", || {
        report(worker_discord_webhook::cli::main)
    }),
    ("worker-factions", || report(worker_factions::cli::main)),
    ("worker-info-alliances", || {
        report(worker_info_alliances::cli::main)
    }),
    ("worker-info-categories", || {
        report(worker_info_categories::cli::main)
    }),
    ("worker-info-characters", || {
        report(worker_info_characters::cli::main)
    }),
    ("worker-info-corporations", || {
        report(worker_info_corporations::cli::main)
    }),
    ("worker-info-dogma-attributes", || {
        report(worker_info_dogma_attributes::cli::main)
    }),
    ("worker-info-dogma-effects", || {
        report(worker_info_dogma_effects::cli::main)
    }),
    ("worker-info-item-groups", || {
        report(worker_info_item_groups::cli::main)
    }),
    ("worker-info-types", || report(worker_info_types::cli::main)),
    ("worker-killmail-detail", || {
        report(worker_killmail_detail::cli::main)
    }),
    ("worker-killmail-items", || {
        report(worker_killmail_items::cli::main)
    }),
    ("worker-market-history", || {
        report(worker_market_history::cli::main)
    }),
    ("worker-moons", || report(worker_moons::cli::main)),
    ("worker-planets", || report(worker_planets::cli::main)),
    ("worker-prices", || report(worker_prices::cli::main)),
    ("worker-races", || report(worker_races::cli::main)),
    ("worker-redisq", || report(worker_redisq::cli::main)),
    ("worker-regions", || report(worker_regions::cli::main)),
    ("worker-solar-systems", || {
        report(worker_solar_systems::cli::main)
    }),
    ("worker-sovereignty-campaigns", || {
        report(worker_sovereignty_campaigns::cli::main)
    }),
    ("worker-sovereignty-correlate", || {
        report(worker_sovereignty_correlate::cli::main)
    }),
    ("worker-sovereignty-map", || {
        report(worker_sovereignty_map::cli::main)
    }),
    ("worker-sovereignty-snapshot", || {
        report(worker_sovereignty_snapshot::cli::main)
    }),
    ("worker-sovereignty-structures", || {
        report(worker_sovereignty_structures::cli::main)
    }),
    ("worker-stargates", || report(worker_stargates::cli::main)),
    ("worker-stars", || report(worker_stars::cli::main)),
    ("worker-stations", || report(worker_stations::cli::main)),
    ("worker-system-activity", || {
        report(worker_system_activity::cli::main)
    }),
    ("worker-type-dogma", || report(worker_type_dogma::cli::main)),
    ("worker-user-killmails", || {
        report(worker_user_killmails::cli::main)
    }),
    ("worker-zkillboard", || report(worker_zkillboard::cli::main)),
];

/// Run a crate's `main` and exit the way it would as a binary of its own:
/// an `Err` prints `Error: …` and exits 1.
fn report<T: Termination>(main: fn() -> T) -> ExitCode {
    main().report()
}

fn main() -> ExitCode {
    let command = std::env::args().nth(1).unwrap_or_default();
    match COMMANDS.iter().find(|(name, _)| *name == command) {
        Some((_, main)) => main(),
        None => {
            if !command.is_empty() {
                eprintln!("unknown command: {command}");
            }
            eprintln!("usage: killreport-rs <command> [args...]\n\ncommands:");
            for (name, _) in COMMANDS {
                eprintln!("  {name}");
            }
            ExitCode::from(2)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::COMMANDS;

    /// Every crate under `queues/` and `workers/` is a subcommand, and every
    /// subcommand is such a crate.
    #[test]
    fn commands_match_the_crates() {
        let root = concat!(env!("CARGO_MANIFEST_DIR"), "/..");
        let mut crates: Vec<String> = ["queues", "workers"]
            .iter()
            .flat_map(|dir| std::fs::read_dir(format!("{root}/{dir}")).unwrap())
            .map(|entry| entry.unwrap().file_name().into_string().unwrap())
            .collect();
        crates.sort();
        let mut commands: Vec<String> = COMMANDS.iter().map(|(n, _)| n.to_string()).collect();
        commands.sort();
        assert_eq!(commands, crates);
    }
}
