//! Reports the integrity gaps the universe tables deliberately do not
//! enforce. The Rust counterpart of `backend/src/workers/doctor-topology.ts`.
//!
//! Foreign keys exist only between tables the same pipeline fills. `type_id`,
//! `owner_corporation_id` and `race_id` point at tables the type, corporation
//! and race pipelines own; a foreign key there would tie the ingests
//! together, so their orphans are reported here instead.
//!
//! Read-only: it writes no row, queues nothing and declares no queue.

pub mod cli;

use mq::retry_topology::PARKING;
use sqlx::PgPool;

/// One count and what it counts.
#[derive(Debug, Clone, PartialEq, Eq, sqlx::FromRow)]
pub struct Count {
    pub name: String,
    pub count: i64,
}

/// What the database says.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Report {
    /// References to rows another pipeline has not written, and stargates
    /// whose destination is unknown.
    pub references: Vec<Count>,
    /// Rows the chain created but ESI never named, per table.
    pub unnamed: Vec<Count>,
}

/// The depth of the parking queue every worker shares.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Parking {
    Messages(u32),
    /// The broker answered and has no such queue.
    NotDeclared,
    /// It could not be asked: a broker that is down, a refused login or no
    /// `RABBITMQ_URL`. The depth is unknown.
    Unreachable(String),
}

impl Parking {
    /// What a failed passive declare says: a 404 is an answer, anything else
    /// is not.
    pub fn from_error(error: &lapin::Error) -> Self {
        match error {
            lapin::Error::ProtocolError(e) if e.get_id() == 404 => Self::NotDeclared,
            other => Self::Unreachable(other.to_string()),
        }
    }
}

/// Count every gap. `position` keeps the checks in this order: `UNION ALL`
/// alone promises none, and a parallel plan really does shuffle them.
pub async fn inspect(pool: &PgPool) -> sqlx::Result<Report> {
    // `types`, `corporations` and `races` keep `id` as their key column, and
    // `moons` and `asteroid_belts` carry no `type_id`.
    let references = sqlx::query_as(
        "SELECT 1 AS position, 'planets.type_id' AS name, COUNT(*) AS count
           FROM planets p LEFT JOIN types t ON t.id = p.type_id
          WHERE p.type_id IS NOT NULL AND t.id IS NULL
         UNION ALL
         SELECT 2, 'stars.type_id', COUNT(*)
           FROM stars s LEFT JOIN types t ON t.id = s.type_id
          WHERE s.type_id IS NOT NULL AND t.id IS NULL
         UNION ALL
         SELECT 3, 'stargates.type_id', COUNT(*)
           FROM stargates g LEFT JOIN types t ON t.id = g.type_id
          WHERE g.type_id IS NOT NULL AND t.id IS NULL
         UNION ALL
         SELECT 4, 'stations.type_id', COUNT(*)
           FROM stations st LEFT JOIN types t ON t.id = st.type_id
          WHERE st.type_id IS NOT NULL AND t.id IS NULL
         UNION ALL
         SELECT 5, 'stations.owner_corporation_id', COUNT(*)
           FROM stations st LEFT JOIN corporations c ON c.id = st.owner_corporation_id
          WHERE st.owner_corporation_id IS NOT NULL AND c.id IS NULL
         UNION ALL
         SELECT 6, 'stations.race_id', COUNT(*)
           FROM stations st LEFT JOIN races r ON r.id = st.race_id
          WHERE st.race_id IS NOT NULL AND r.id IS NULL
         UNION ALL
         SELECT 7, 'stargates.unresolved_destination', COUNT(*)
           FROM stargates WHERE destination_system_id IS NULL
         ORDER BY position",
    )
    .fetch_all(pool)
    .await?;
    let unnamed = sqlx::query_as(
        "SELECT 1 AS position, 'stars' AS name, COUNT(*) AS count FROM stars WHERE name IS NULL
         UNION ALL
         SELECT 2, 'planets', COUNT(*) FROM planets WHERE name IS NULL
         UNION ALL
         SELECT 3, 'moons', COUNT(*) FROM moons WHERE name IS NULL
         UNION ALL
         SELECT 4, 'asteroid_belts', COUNT(*) FROM asteroid_belts WHERE name IS NULL
         UNION ALL
         SELECT 5, 'stargates', COUNT(*) FROM stargates WHERE name IS NULL
         UNION ALL
         SELECT 6, 'stations', COUNT(*) FROM stations WHERE name IS NULL
         ORDER BY position",
    )
    .fetch_all(pool)
    .await?;
    Ok(Report {
        references,
        unnamed,
    })
}

/// The report as it is printed, one line each.
pub fn lines(report: &Report, parking: &Parking) -> Vec<String> {
    let mark = |count: i64| if count == 0 { "✅" } else { "⚠️ " };
    let mut out = vec!["cross-pipeline references:".to_owned()];
    for Count { name, count } in &report.references {
        out.push(format!("  {} {name}: {count}", mark(*count)));
    }

    out.push("rows with no name:".to_owned());
    for Count { name, count } in &report.unnamed {
        let repair = match count {
            0 => String::new(),
            _ => format!(" -> yarn queue:{}:rs", name.replace('_', "-")),
        };
        out.push(format!("  {} {name}: {count}{repair}", mark(*count)));
    }

    let depth = match parking {
        Parking::Messages(n) => format!("{n} messages"),
        Parking::NotDeclared => "not declared yet".to_owned(),
        Parking::Unreachable(why) => format!("unknown, could not be read: {why}"),
    };
    out.push(format!("shared parking queue ({PARKING}): {depth}"));
    if matches!(parking, Parking::Messages(1..)) {
        out.push(
            "⚠️  messages parked after repeated failures, from this chain or any other worker: \
             inspect them (backend/docs/ops/rabbitmq.md) before re-running the scan"
                .to_owned(),
        );
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn count(name: &str, count: i64) -> Count {
        Count {
            name: name.to_owned(),
            count,
        }
    }

    fn report() -> Report {
        Report {
            references: vec![count("planets.type_id", 0), count("stations.race_id", 7)],
            unnamed: vec![count("stars", 0), count("asteroid_belts", 12)],
        }
    }

    #[test]
    fn marks_a_gap_and_names_its_rust_repair_command() {
        let text = lines(&report(), &Parking::Messages(0)).join("\n");

        assert!(text.contains("✅ planets.type_id: 0"), "{text}");
        assert!(text.contains("⚠️  stations.race_id: 7"), "{text}");
        assert!(text.contains("✅ stars: 0"), "{text}");
        assert!(
            text.contains("⚠️  asteroid_belts: 12 -> yarn queue:asteroid-belts:rs"),
            "{text}"
        );
        // Nothing to repair, nothing to run.
        assert!(!text.contains("queue:stars"), "{text}");
    }

    #[test]
    fn tells_an_empty_a_missing_and_an_unreachable_parking_queue_apart() {
        let last = |parking| lines(&report(), &parking).join("\n");

        let empty = last(Parking::Messages(0));
        assert!(
            empty.contains("(killreport.parking): 0 messages"),
            "{empty}"
        );
        assert!(!empty.contains("inspect them"), "{empty}");

        let parked = last(Parking::Messages(3));
        assert!(parked.contains("3 messages"), "{parked}");
        assert!(parked.contains("inspect them"), "{parked}");

        let missing = last(Parking::NotDeclared);
        assert!(missing.contains("not declared yet"), "{missing}");

        let down = last(Parking::Unreachable("connection refused".to_owned()));
        assert!(
            down.contains("unknown, could not be read: connection refused"),
            "{down}"
        );
    }

    #[test]
    fn only_a_404_means_the_queue_is_not_declared() {
        use lapin::protocol::{AMQPError, AMQPErrorKind, AMQPSoftError};
        let refused = |kind| {
            let error = AMQPError::new(AMQPErrorKind::Soft(kind), "no".into());
            Parking::from_error(&lapin::Error::ProtocolError(error))
        };

        assert_eq!(refused(AMQPSoftError::NOTFOUND), Parking::NotDeclared);
        assert!(matches!(
            refused(AMQPSoftError::ACCESSREFUSED),
            Parking::Unreachable(_)
        ));
    }
}
