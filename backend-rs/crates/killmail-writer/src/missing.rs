//! Which entities a killmail names that the database does not have. Shared
//! by the workers that enrich before they save.

use std::collections::BTreeSet;

use sqlx::PgPool;

use crate::KillmailDetail;

/// What the database lacks, each list sorted and without duplicates.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Missing {
    pub alliances: Vec<i32>,
    pub corporations: Vec<i32>,
    pub characters: Vec<i32>,
    pub types: Vec<i32>,
}

fn ids(it: impl IntoIterator<Item = Option<i32>>) -> Vec<i32> {
    it.into_iter()
        .flatten()
        .filter(|&id| id > 0)
        .collect::<BTreeSet<_>>()
        .into_iter()
        .collect()
}

async fn absent(pool: &PgPool, table: &str, ids: Vec<i32>) -> sqlx::Result<Vec<i32>> {
    if ids.is_empty() {
        return Ok(ids);
    }
    // `table` is one of four constants below, never input.
    sqlx::query_scalar(&format!(
        "SELECT id FROM UNNEST($1::int[]) AS t(id)
         WHERE NOT EXISTS (SELECT 1 FROM {table} e WHERE e.id = t.id)
         ORDER BY id"
    ))
    .bind(&ids)
    .fetch_all(pool)
    .await
}

/// The IDs Node's enrichment collects — victim character, corporation,
/// alliance and ship; each attacker's character, corporation, alliance,
/// ship and weapon; the item types, container contents included — that
/// have no row.
pub async fn missing(pool: &PgPool, detail: &KillmailDetail) -> sqlx::Result<Missing> {
    let v = &detail.victim;
    let a = &detail.attackers;
    let characters = ids(std::iter::once(v.character_id).chain(a.iter().map(|a| a.character_id)));
    let corporations =
        ids(std::iter::once(Some(v.corporation_id)).chain(a.iter().map(|a| a.corporation_id)));
    let alliances = ids(std::iter::once(v.alliance_id).chain(a.iter().map(|a| a.alliance_id)));
    let types = ids(std::iter::once(Some(v.ship_type_id))
        .chain(a.iter().flat_map(|a| [a.ship_type_id, a.weapon_type_id]))
        .chain(v.items.iter().flat_map(|i| {
            std::iter::once(i.item_type_id).chain(i.items.iter().map(|c| c.item_type_id))
        })));

    Ok(Missing {
        alliances: absent(pool, "alliances", alliances).await?,
        corporations: absent(pool, "corporations", corporations).await?,
        characters: absent(pool, "characters", characters).await?,
        types: absent(pool, "types", types).await?,
    })
}
