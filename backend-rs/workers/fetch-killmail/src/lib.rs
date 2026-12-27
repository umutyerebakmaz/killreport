//! Fetches one killmail from ESI's public `/killmails/{id}/{hash}/` and
//! writes it through `crates/killmail-writer`, for adding a killmail by hand.
//! The Rust counterpart of `backend/src/workers/fetch-single-killmail.ts`.
//! It announces nothing: no subscription event and no Discord message.

pub mod cli;

use chrono::NaiveDateTime;
use esi::{EsiClient, EsiError};
use killmail_writer::{save, KillmailDetail, Saved};
use sqlx::PgPool;

/// The killmail asked for on the command line.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Request {
    pub id: i32,
    /// 40 lowercase hexadecimal characters.
    pub hash: String,
}

/// What one fetch came to.
#[derive(Debug, Clone, PartialEq)]
pub struct Fetched {
    pub detail: KillmailDetail,
    pub saved: Saved,
}

#[derive(Debug, thiserror::Error)]
pub enum FetchError {
    #[error("killmail {0} not found on ESI: check the killmail ID and hash")]
    NotFound(i32),
    #[error("the hash does not match killmail {0}")]
    WrongHash(i32),
    #[error(transparent)]
    Other(#[from] anyhow::Error),
}

/// `<killmail_id> <killmail_hash>`, or what is wrong with them.
pub fn parse_args(args: &[String]) -> Result<Request, String> {
    let [id, hash] = args else {
        return Err("usage: yarn fetch:killmail:rs <killmail_id> <killmail_hash>".to_owned());
    };
    let id = id
        .parse::<i32>()
        .ok()
        .filter(|&id| id > 0)
        .ok_or_else(|| format!("invalid killmail ID {id:?}: it must be a positive number"))?;
    if hash.len() != 40 || !hash.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err(format!(
            "invalid killmail hash {hash:?}: it must be 40 hexadecimal characters"
        ));
    }
    Ok(Request {
        id,
        hash: hash.to_ascii_lowercase(),
    })
}

/// Fetch the killmail and write it. `now` is the UTC time for `updated_at`.
pub async fn fetch(
    pool: &PgPool,
    esi: &EsiClient,
    request: &Request,
    now: NaiveDateTime,
) -> Result<Fetched, FetchError> {
    let Request { id, hash } = request;
    let detail: KillmailDetail =
        esi.get(&format!("/killmails/{id}/{hash}/"))
            .await
            .map_err(|e| match e {
                EsiError::Http { status: 404, .. } => FetchError::NotFound(*id),
                EsiError::Http { status: 422, .. } => FetchError::WrongHash(*id),
                other => FetchError::Other(other.into()),
            })?;
    let saved = save(pool, &detail, hash, now).await?;
    Ok(Fetched { detail, saved })
}

#[cfg(test)]
mod tests {
    use super::*;

    const HASH: &str = "0123456789abcdef0123456789abcdef01234567";

    fn parse(args: &[&str]) -> Result<Request, String> {
        parse_args(&args.iter().map(|a| a.to_string()).collect::<Vec<_>>())
    }

    #[test]
    fn takes_an_id_and_a_hash() {
        let request = Request {
            id: 131757087,
            hash: HASH.to_owned(),
        };
        assert_eq!(parse(&["131757087", HASH]), Ok(request.clone()));
        // ESI's hashes are lowercase, and the stored one has to match them.
        assert_eq!(parse(&["131757087", &HASH.to_uppercase()]), Ok(request));
    }

    #[test]
    fn refuses_anything_but_exactly_two_arguments() {
        for args in [&[][..], &["131757087"], &["131757087", HASH, "extra"]] {
            assert!(parse(args).unwrap_err().contains("usage"), "{args:?}");
        }
    }

    #[test]
    fn refuses_an_id_that_is_not_a_positive_number_the_column_can_hold() {
        for id in ["0", "-5", "123abc", "", "99999999999"] {
            assert!(
                parse(&[id, HASH]).unwrap_err().contains("killmail ID"),
                "{id}"
            );
        }
    }

    #[test]
    fn refuses_a_hash_that_is_not_40_hex_characters() {
        for hash in ["", "abc123def456", &HASH[1..], &HASH.replace('0', "g")] {
            assert!(
                parse(&["131757087", hash]).unwrap_err().contains("hash"),
                "{hash}"
            );
        }
    }
}
