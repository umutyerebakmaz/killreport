//! One killmail to every matching webhook. The Rust counterpart of
//! `deliverKillmail` in `backend/src/services/discord-webhook/discord-delivery.ts`.

use crate::client::{DiscordClient, PostOutcome};
use crate::embed::{build_killmail_embed, EmbedInput, NamedRef};
use crate::plan::{plan_deliveries, EntityType, Parties, Party, WebhookRow, MAX_KILLMAIL_AGE};
use crate::sent::{sent_key, SentStore};
use chrono::NaiveDateTime;
use sqlx::PgPool;
use std::collections::HashMap;

/// What [`deliver_killmail`] did with one killmail.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Delivered {
    NotFound,
    TooOld,
    NoVictim,
    NoMatch,
    Done {
        sent: usize,
        skipped: usize,
        disabled: usize,
        dropped: usize,
    },
}

/// Deliver one killmail. `Err` when any webhook failed transiently (after
/// trying every one; the sent ones are marked, so a retry skips them) or
/// when the sent state could not be read before a post. A failed sent-mark
/// after a successful post is logged and not an error: retrying would post
/// the card a second time. `now` is bound in UTC.
pub async fn deliver_killmail<S: SentStore>(
    pool: &PgPool,
    sent: &S,
    client: &DiscordClient,
    frontend_url: &str,
    killmail_id: i32,
    now: NaiveDateTime,
) -> anyhow::Result<Delivered> {
    let killmail: Option<KillmailRow> = sqlx::query_as(
        "SELECT killmail_time, total_value, destroyed_value, dropped_value, attacker_count, solar_system_id
         FROM killmails WHERE killmail_id = $1",
    )
    .bind(killmail_id)
    .fetch_optional(pool)
    .await?;
    let Some(killmail) = killmail else {
        tracing::warn!("discord delivery: killmail {killmail_id} not found");
        return Ok(Delivered::NotFound);
    };
    if now - killmail.killmail_time > MAX_KILLMAIL_AGE {
        return Ok(Delivered::TooOld);
    }

    let victim: Option<VictimRow> = sqlx::query_as(
        "SELECT character_id, corporation_id, alliance_id, ship_type_id
         FROM victims WHERE killmail_id = $1",
    )
    .bind(killmail_id)
    .fetch_optional(pool)
    .await?;
    let Some(victim) = victim else {
        tracing::warn!("discord delivery: killmail {killmail_id} has no victim");
        return Ok(Delivered::NoVictim);
    };
    let attackers: Vec<AttackerRow> = sqlx::query_as(
        "SELECT character_id, corporation_id, alliance_id, ship_type_id, final_blow
         FROM attackers WHERE killmail_id = $1 ORDER BY id",
    )
    .bind(killmail_id)
    .fetch_all(pool)
    .await?;

    let parties = Parties {
        victim: Party {
            character_id: victim.character_id,
            corporation_id: victim.corporation_id,
            alliance_id: victim.alliance_id,
        },
        attackers: attackers
            .iter()
            .map(|a| Party {
                character_id: a.character_id,
                corporation_id: a.corporation_id,
                alliance_id: a.alliance_id,
            })
            .collect(),
    };
    let everyone = || std::iter::once(&parties.victim).chain(parties.attackers.iter());
    let character_ids = unique(everyone().map(|p| p.character_id));
    let corporation_ids = unique(everyone().map(|p| p.corporation_id));
    let alliance_ids = unique(everyone().map(|p| p.alliance_id));

    let rows: Vec<(i32, String, String, i32, NaiveDateTime)> = sqlx::query_as(
        "SELECT id, url, entity_type::text, entity_id, active_since
         FROM discord_webhooks
         WHERE disabled_at IS NULL
           AND ((entity_type = 'CHARACTER' AND entity_id = ANY($1))
             OR (entity_type = 'CORPORATION' AND entity_id = ANY($2))
             OR (entity_type = 'ALLIANCE' AND entity_id = ANY($3)))
         ORDER BY id",
    )
    .bind(&character_ids)
    .bind(&corporation_ids)
    .bind(&alliance_ids)
    .fetch_all(pool)
    .await?;
    let rows: Vec<WebhookRow> = rows
        .into_iter()
        .filter_map(|(id, url, entity_type, entity_id, active_since)| {
            Some(WebhookRow {
                id,
                url,
                entity_type: EntityType::from_db(&entity_type)?,
                entity_id,
                active_since,
            })
        })
        .collect();
    let deliveries = plan_deliveries(&parties, &rows, killmail.killmail_time, now);
    if deliveries.is_empty() {
        return Ok(Delivered::NoMatch);
    }

    let final_blow = attackers.iter().find(|a| a.final_blow);
    let final_blow_ship = final_blow.and_then(|a| a.ship_type_id);
    let type_names = names(
        pool,
        "SELECT id, name FROM types WHERE id = ANY($1)",
        &unique([Some(victim.ship_type_id), final_blow_ship].into_iter()),
    )
    .await?;
    let character_names = names(
        pool,
        "SELECT id, name FROM characters WHERE id = ANY($1)",
        &character_ids,
    )
    .await?;
    let corporation_names = names(
        pool,
        "SELECT id, name FROM corporations WHERE id = ANY($1)",
        &corporation_ids,
    )
    .await?;
    let alliance_names = names(
        pool,
        "SELECT id, name FROM alliances WHERE id = ANY($1)",
        &alliance_ids,
    )
    .await?;
    let location: Option<LocationRow> = sqlx::query_as(
        "SELECT s.system_id, s.name AS system_name, s.security_status, r.region_id, r.name AS region_name
         FROM solar_systems s
         LEFT JOIN constellations c ON c.constellation_id = s.constellation_id
         LEFT JOIN regions r ON r.region_id = c.region_id
         WHERE s.system_id = $1",
    )
    .bind(killmail.solar_system_id)
    .fetch_optional(pool)
    .await?;

    let named = |map: &HashMap<i32, String>, id: Option<i32>| NamedRef {
        id,
        name: id.and_then(|id| map.get(&id).cloned()),
    };
    let entity_name = |entity_type: EntityType, id: i32| {
        match entity_type {
            EntityType::Character => &character_names,
            EntityType::Corporation => &corporation_names,
            EntityType::Alliance => &alliance_names,
        }
        .get(&id)
        .cloned()
    };

    let (mut sent_count, mut skipped, mut disabled, mut dropped, mut pending) = (0, 0, 0, 0, 0);
    for delivery in &deliveries {
        let key = sent_key(killmail_id, &delivery.url);
        if sent.is_sent(&key).await? {
            skipped += 1;
            continue;
        }
        let webhooks = webhook_ids(&delivery.webhook_ids);
        let payload = build_killmail_embed(&EmbedInput {
            kind: delivery.kind,
            killmail_id,
            frontend_url: frontend_url.to_string(),
            ship_type_id: victim.ship_type_id,
            ship_name: type_names.get(&victim.ship_type_id).cloned(),
            victim: named(&character_names, victim.character_id),
            victim_corp: named(&corporation_names, victim.corporation_id),
            victim_alliance: named(&alliance_names, victim.alliance_id),
            final_blow: named(&character_names, final_blow.and_then(|a| a.character_id)),
            final_blow_ship_name: final_blow_ship.and_then(|id| type_names.get(&id).cloned()),
            total_value: killmail.total_value,
            destroyed_value: killmail.destroyed_value,
            dropped_value: killmail.dropped_value,
            attacker_count: killmail.attacker_count.unwrap_or(attackers.len() as i32),
            system: NamedRef {
                id: location.as_ref().map(|l| l.system_id),
                name: location.as_ref().map(|l| l.system_name.clone()),
            },
            security_status: location.as_ref().and_then(|l| l.security_status),
            region: NamedRef {
                id: location.as_ref().and_then(|l| l.region_id),
                name: location.as_ref().and_then(|l| l.region_name.clone()),
            },
            entities: delivery
                .entities
                .iter()
                .map(|&(t, id)| (t, id, entity_name(t, id)))
                .collect(),
        });

        let result = client.post(&delivery.url, &payload).await;
        let status = result
            .status
            .map_or_else(|| "none".to_string(), |s| s.to_string());
        match result.outcome {
            PostOutcome::Ok => {
                sent_count += 1;
                mark(sent, &key, killmail_id, &webhooks).await;
            }
            PostOutcome::Disable => {
                disabled += 1;
                sqlx::query("UPDATE discord_webhooks SET disabled_at = $1 WHERE url = $2")
                    .bind(now)
                    .bind(&delivery.url)
                    .execute(pool)
                    .await?;
                tracing::warn!("discord webhook(s) {webhooks} disabled (status {status})");
            }
            PostOutcome::Drop => {
                dropped += 1;
                tracing::error!(
                    "discord delivery dropped: killmail {killmail_id}, webhook(s) {webhooks}, status {status}, body {}",
                    result.body.as_deref().unwrap_or("")
                );
                mark(sent, &key, killmail_id, &webhooks).await;
            }
            PostOutcome::Transient => {
                pending += 1;
                tracing::warn!(
                    "discord delivery transient failure: killmail {killmail_id}, webhook(s) {webhooks}, status {status}"
                );
            }
        }
    }

    if pending > 0 {
        anyhow::bail!(
            "discord delivery incomplete for killmail {killmail_id}: {pending} webhook(s) pending"
        );
    }
    Ok(Delivered::Done {
        sent: sent_count,
        skipped,
        disabled,
        dropped,
    })
}

/// Mark a delivery sent. The card is already in the channel, so a failure
/// here is logged and swallowed: an error would retry the message and post
/// the card again.
async fn mark<S: SentStore>(sent: &S, key: &str, killmail_id: i32, webhooks: &str) {
    if let Err(error) = sent.mark_sent(key).await {
        tracing::error!(
            "discord sent-mark failed: killmail {killmail_id}, webhook(s) {webhooks}: {error:#}"
        );
    }
}

#[derive(sqlx::FromRow)]
struct KillmailRow {
    killmail_time: NaiveDateTime,
    total_value: Option<f64>,
    destroyed_value: Option<f64>,
    dropped_value: Option<f64>,
    attacker_count: Option<i32>,
    solar_system_id: i32,
}

#[derive(sqlx::FromRow)]
struct VictimRow {
    character_id: Option<i32>,
    corporation_id: Option<i32>,
    alliance_id: Option<i32>,
    ship_type_id: i32,
}

#[derive(sqlx::FromRow)]
struct AttackerRow {
    character_id: Option<i32>,
    corporation_id: Option<i32>,
    alliance_id: Option<i32>,
    ship_type_id: Option<i32>,
    final_blow: bool,
}

#[derive(sqlx::FromRow)]
struct LocationRow {
    system_id: i32,
    system_name: String,
    security_status: Option<f64>,
    region_id: Option<i32>,
    region_name: Option<String>,
}

fn unique(ids: impl Iterator<Item = Option<i32>>) -> Vec<i32> {
    let mut out: Vec<i32> = Vec::new();
    for id in ids.flatten() {
        if !out.contains(&id) {
            out.push(id);
        }
    }
    out
}

async fn names(pool: &PgPool, sql: &str, ids: &[i32]) -> anyhow::Result<HashMap<i32, String>> {
    if ids.is_empty() {
        return Ok(HashMap::new());
    }
    let rows: Vec<(i32, String)> = sqlx::query_as(sql).bind(ids).fetch_all(pool).await?;
    Ok(rows.into_iter().collect())
}

fn webhook_ids(ids: &[i32]) -> String {
    ids.iter().map(i32::to_string).collect::<Vec<_>>().join(",")
}
