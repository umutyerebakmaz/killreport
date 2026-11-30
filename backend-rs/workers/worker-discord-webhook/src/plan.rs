//! Which webhook URLs get a killmail, and as what. Pure: no database, no
//! network. The Rust counterpart of `isEligible` and `planDeliveries` in
//! `backend/src/services/discord-webhook/discord-webhook.helpers.ts`.

use chrono::{Duration, NaiveDateTime};

/// A killmail older than this is never sent.
pub const MAX_KILLMAIL_AGE: Duration = Duration::minutes(60);

/// `discord_webhooks.entity_type`, the `TrackedEntityType` enum.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum EntityType {
    Character,
    Corporation,
    Alliance,
}

impl EntityType {
    /// The enum's database text, as `entity_type::text` reads it.
    pub fn from_db(s: &str) -> Option<Self> {
        match s {
            "CHARACTER" => Some(Self::Character),
            "CORPORATION" => Some(Self::Corporation),
            "ALLIANCE" => Some(Self::Alliance),
            _ => None,
        }
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Party {
    pub character_id: Option<i32>,
    pub corporation_id: Option<i32>,
    pub alliance_id: Option<i32>,
}

#[derive(Clone, Debug, Default)]
pub struct Parties {
    pub victim: Party,
    pub attackers: Vec<Party>,
}

#[derive(Clone, Debug)]
pub struct WebhookRow {
    pub id: i32,
    pub url: String,
    pub entity_type: EntityType,
    pub entity_id: i32,
    pub active_since: NaiveDateTime,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    Kill,
    Loss,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Delivery {
    pub url: String,
    pub webhook_ids: Vec<i32>,
    pub kind: Kind,
    pub entities: Vec<(EntityType, i32)>,
}

/// Sent only if the killmail is no older than the webhook and no older than
/// [`MAX_KILLMAIL_AGE`].
pub fn is_eligible(
    killmail_time: NaiveDateTime,
    active_since: NaiveDateTime,
    now: NaiveDateTime,
) -> bool {
    killmail_time >= active_since && killmail_time >= now - MAX_KILLMAIL_AGE
}

/// A victim-side match is a loss (also when both sides match), an
/// attacker-side match a kill. One URL yields one delivery, in the order its
/// first row appears; a single loss makes the whole delivery a loss.
pub fn plan_deliveries(
    parties: &Parties,
    rows: &[WebhookRow],
    killmail_time: NaiveDateTime,
    now: NaiveDateTime,
) -> Vec<Delivery> {
    let mut out: Vec<Delivery> = Vec::new();
    for row in rows {
        if !is_eligible(killmail_time, row.active_since, now) {
            continue;
        }
        let kind = if party_has(&parties.victim, row.entity_type, row.entity_id) {
            Kind::Loss
        } else if parties
            .attackers
            .iter()
            .any(|a| party_has(a, row.entity_type, row.entity_id))
        {
            Kind::Kill
        } else {
            continue;
        };
        let index = match out.iter().position(|d| d.url == row.url) {
            Some(i) => i,
            None => {
                out.push(Delivery {
                    url: row.url.clone(),
                    webhook_ids: Vec::new(),
                    kind,
                    entities: Vec::new(),
                });
                out.len() - 1
            }
        };
        let delivery = &mut out[index];
        if kind == Kind::Loss {
            delivery.kind = Kind::Loss;
        }
        delivery.webhook_ids.push(row.id);
        let entity = (row.entity_type, row.entity_id);
        if !delivery.entities.contains(&entity) {
            delivery.entities.push(entity);
        }
    }
    out
}

fn party_has(party: &Party, entity_type: EntityType, id: i32) -> bool {
    let field = match entity_type {
        EntityType::Character => party.character_id,
        EntityType::Corporation => party.corporation_id,
        EntityType::Alliance => party.alliance_id,
    };
    field == Some(id)
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::NaiveDate;

    const URL_A: &str = "https://discord.com/api/webhooks/1/a";
    const URL_B: &str = "https://discord.com/api/webhooks/2/b";

    fn at(month: u32, day: u32, h: u32, m: u32, s: u32) -> NaiveDateTime {
        NaiveDate::from_ymd_opt(2026, month, day)
            .unwrap()
            .and_hms_opt(h, m, s)
            .unwrap()
    }
    fn now() -> NaiveDateTime {
        at(11, 1, 12, 0, 0)
    }
    fn kill_time() -> NaiveDateTime {
        at(11, 1, 11, 59, 0)
    }
    fn past() -> NaiveDateTime {
        at(8, 1, 0, 0, 0)
    }

    fn party(c: Option<i32>, corp: Option<i32>, a: Option<i32>) -> Party {
        Party {
            character_id: c,
            corporation_id: corp,
            alliance_id: a,
        }
    }
    /// Victim corp 10 / alliance 100, attacker corps 20 and 21.
    fn parties() -> Parties {
        Parties {
            victim: party(Some(1), Some(10), Some(100)),
            attackers: vec![
                party(Some(2), Some(20), Some(200)),
                party(Some(3), Some(21), None),
            ],
        }
    }
    fn row(id: i32, url: &str, entity_type: EntityType, entity_id: i32) -> WebhookRow {
        WebhookRow {
            id,
            url: url.into(),
            entity_type,
            entity_id,
            active_since: past(),
        }
    }
    use EntityType::*;

    #[test]
    fn entity_type_from_db() {
        assert_eq!(EntityType::from_db("CHARACTER"), Some(Character));
        assert_eq!(EntityType::from_db("CORPORATION"), Some(Corporation));
        assert_eq!(EntityType::from_db("ALLIANCE"), Some(Alliance));
        assert_eq!(EntityType::from_db("SYSTEM"), None);
    }

    #[test]
    fn before_active_since_skipped() {
        assert!(!is_eligible(
            at(11, 1, 11, 50, 0),
            at(11, 1, 11, 55, 0),
            now()
        ));
    }

    #[test]
    fn older_than_60_minutes_skipped() {
        assert!(!is_eligible(at(11, 1, 10, 59, 59), past(), now()));
    }

    #[test]
    fn exactly_60_minutes_eligible() {
        assert!(is_eligible(at(11, 1, 11, 0, 0), past(), now()));
    }

    #[test]
    fn victim_match_is_loss_attacker_match_is_kill() {
        let rows = [
            row(1, URL_A, Corporation, 10),
            row(2, URL_B, Corporation, 20),
        ];
        assert_eq!(
            plan_deliveries(&parties(), &rows, kill_time(), now()),
            vec![
                Delivery {
                    url: URL_A.into(),
                    webhook_ids: vec![1],
                    kind: Kind::Loss,
                    entities: vec![(Corporation, 10)],
                },
                Delivery {
                    url: URL_B.into(),
                    webhook_ids: vec![2],
                    kind: Kind::Kill,
                    entities: vec![(Corporation, 20)],
                },
            ]
        );
    }

    #[test]
    fn victim_and_attacker_match_is_loss() {
        let intra = Parties {
            victim: party(Some(1), Some(10), None),
            attackers: vec![party(Some(2), Some(10), None)],
        };
        let out = plan_deliveries(
            &intra,
            &[row(1, URL_A, Corporation, 10)],
            kill_time(),
            now(),
        );
        assert_eq!(out.len(), 1);
        assert_eq!(out[0].kind, Kind::Loss);
    }

    #[test]
    fn one_url_two_entities_one_delivery() {
        // attacker corp 20 → kill, then victim alliance 100 → loss
        let rows = [row(1, URL_A, Corporation, 20), row(2, URL_A, Alliance, 100)];
        assert_eq!(
            plan_deliveries(&parties(), &rows, kill_time(), now()),
            vec![Delivery {
                url: URL_A.into(),
                webhook_ids: vec![1, 2],
                kind: Kind::Loss,
                entities: vec![(Corporation, 20), (Alliance, 100)],
            }]
        );
    }

    #[test]
    fn structure_victim_matches_by_corporation() {
        let structure = Parties {
            victim: party(None, Some(10), Some(100)),
            attackers: vec![party(Some(2), Some(20), None)],
        };
        let out = plan_deliveries(
            &structure,
            &[row(1, URL_A, Corporation, 10)],
            kill_time(),
            now(),
        );
        assert_eq!(out.len(), 1);
        assert_eq!(out[0].kind, Kind::Loss);
        assert_eq!(out[0].webhook_ids, vec![1]);
    }

    #[test]
    fn ineligible_rows_dropped() {
        let mut late = row(1, URL_A, Corporation, 10);
        late.active_since = at(11, 1, 11, 59, 30);
        let rows = [late, row(2, URL_B, Character, 1)];
        let out = plan_deliveries(&parties(), &rows, kill_time(), now());
        assert_eq!(out.len(), 1);
        assert_eq!(out[0].webhook_ids, vec![2]);
        assert_eq!(out[0].url, URL_B);
    }

    #[test]
    fn no_match_no_delivery() {
        let rows = [row(1, URL_A, Character, 999)];
        assert!(plan_deliveries(&parties(), &rows, kill_time(), now()).is_empty());
    }

    #[test]
    fn same_entity_twice_listed_once() {
        let rows = [
            row(1, URL_A, Corporation, 10),
            row(2, URL_A, Corporation, 10),
        ];
        let out = plan_deliveries(&parties(), &rows, kill_time(), now());
        assert_eq!(out.len(), 1);
        assert_eq!(out[0].webhook_ids, vec![1, 2]);
        assert_eq!(out[0].entities, vec![(Corporation, 10)]);
    }
}
