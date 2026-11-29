//! One character's history import: take the character's lock, find the
//! months we are missing against zKillboard's stats, walk them newest first
//! page by page within a time budget, then compare the counts again. See the
//! spec, "Tasarım → Worker",
//! `docs/superpowers/specs/2026-11-29-zkillboard-history-import-design.md`.
//!
//! Redis holds the lock and the walked markers. Without Redis, or when a
//! Redis call fails, the import still runs: the lock counts as taken and the
//! markers are neither read nor written, so only the guard against walking
//! the same months twice is lost.

use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use chrono::Utc;
use mq::EntityMessage;
use redis::aio::ConnectionManager;
use redis::Script;
use runner::{Context, EntityQueueMessage, Outcome, Processed, Worker};
use sqlx::PgPool;
use tracing::{info, warn};

use crate::months::{missing_months, our_counts};
use crate::page::{save_page, PageTally};
use crate::zkill::{MonthStats, Slice, ZkillClient};

pub const QUEUE_NAME: &str = "zkillboard_character_queue";
/// `source` of the republished message.
const SOURCE: &str = "worker-zkillboard";
/// A login's history is bulk work: below anything interactive.
const REPUBLISH_PRIORITY: u8 = 1;
/// zKillboard's page size, and the most pages it serves for one listing.
const PAGE_SIZE: usize = 200;
const MAX_PAGES: u32 = 100;
const LOCK_TTL_MS: u64 = 600_000;
const WALKED_TTL_S: u64 = 604_800;

const RENEW: &str = "if redis.call('GET', KEYS[1]) == ARGV[1] then \
                     return redis.call('PEXPIRE', KEYS[1], ARGV[2]) else return 0 end";
const RELEASE: &str = "if redis.call('GET', KEYS[1]) == ARGV[1] then \
                       return redis.call('DEL', KEYS[1]) else return 0 end";

pub struct ZkillboardWorker {
    pub pool: PgPool,
    pub client: ZkillClient,
    pub redis: Option<ConnectionManager>,
    /// How long one message may walk before it hands the rest back to the
    /// queue. 20 minutes in production, under RabbitMQ's 30-minute
    /// `consumer_timeout`.
    pub budget: Duration,
}

/// What one import came to.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Imported {
    /// Another import of the same character holds the lock.
    Locked,
    /// zKillboard lists no months for the character, or the ID is not one.
    NoHistory,
    /// Every missing month was walked. `short` are the walked months that
    /// still count fewer kills or losses than zKillboard, newest first.
    Done {
        months: usize,
        tally: PageTally,
        short: Vec<(i32, u32)>,
    },
    /// The budget ran out; the character was republished.
    OutOfBudget { months: usize },
}

fn lock_key(character_id: i32) -> String {
    format!("zkillboard:import:{character_id}")
}

fn walked_key(character_id: i32, (year, month): (i32, u32)) -> String {
    format!("zkillboard:walked:{character_id}:{year:04}{month:02}")
}

/// Unique per lock taken: the process, the moment, and a counter.
fn token() -> String {
    static NEXT: AtomicU64 = AtomicU64::new(0);
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_nanos());
    format!(
        "{}-{nanos}-{}",
        std::process::id(),
        NEXT.fetch_add(1, Ordering::Relaxed)
    )
}

/// The character's lock. `conn` is `None` when there is no Redis or taking
/// the lock failed: the import then runs unlocked.
struct Lock {
    conn: Option<ConnectionManager>,
    key: String,
    token: String,
}

impl Lock {
    /// `None` when another import holds it.
    async fn acquire(redis: Option<&ConnectionManager>, character_id: i32) -> Option<Self> {
        let key = lock_key(character_id);
        let token = token();
        let Some(conn) = redis else {
            warn!("   ⚠️  no Redis: importing character {character_id} without a lock");
            return Some(Self {
                conn: None,
                key,
                token,
            });
        };
        let set: redis::RedisResult<Option<String>> = redis::cmd("SET")
            .arg(&key)
            .arg(&token)
            .arg("NX")
            .arg("PX")
            .arg(LOCK_TTL_MS)
            .query_async(&mut conn.clone())
            .await;
        match set {
            Ok(Some(_)) => Some(Self {
                conn: Some(conn.clone()),
                key,
                token,
            }),
            Ok(None) => None,
            Err(err) => {
                warn!(
                    "   ⚠️  Redis failed, importing character {character_id} without a lock: {err}"
                );
                Some(Self {
                    conn: None,
                    key,
                    token,
                })
            }
        }
    }

    async fn renew(&self) {
        let Some(conn) = &self.conn else { return };
        let renewed: redis::RedisResult<i64> = Script::new(RENEW)
            .key(&self.key)
            .arg(&self.token)
            .arg(LOCK_TTL_MS)
            .invoke_async(&mut conn.clone())
            .await;
        match renewed {
            Ok(1) => {}
            Ok(_) => warn!("   ⚠️  {} expired before it was renewed", self.key),
            Err(err) => warn!("   ⚠️  {} not renewed: {err}", self.key),
        }
    }

    async fn release(self) {
        let Some(mut conn) = self.conn else { return };
        let released: redis::RedisResult<i64> = Script::new(RELEASE)
            .key(&self.key)
            .arg(&self.token)
            .invoke_async(&mut conn)
            .await;
        if let Err(err) = released {
            warn!(
                "   ⚠️  {} not released, it expires on its own: {err}",
                self.key
            );
        }
    }
}

/// The months among `months` with a walked marker; empty without Redis or
/// when Redis fails, so every missing month is walked.
async fn walked(
    redis: Option<&ConnectionManager>,
    character_id: i32,
    months: &[(i32, u32)],
) -> Vec<(i32, u32)> {
    let Some(conn) = redis else { return Vec::new() };
    if months.is_empty() {
        return Vec::new();
    }
    let keys: Vec<String> = months
        .iter()
        .map(|m| walked_key(character_id, *m))
        .collect();
    let marks: redis::RedisResult<Vec<Option<String>>> = redis::cmd("MGET")
        .arg(&keys)
        .query_async(&mut conn.clone())
        .await;
    match marks {
        Ok(marks) => months
            .iter()
            .zip(marks)
            .filter_map(|(m, mark)| mark.map(|_| *m))
            .collect(),
        Err(err) => {
            warn!("   ⚠️  walked markers not read, walking every missing month: {err}");
            Vec::new()
        }
    }
}

async fn mark_walked(redis: Option<&ConnectionManager>, character_id: i32, month: (i32, u32)) {
    let Some(conn) = redis else { return };
    let key = walked_key(character_id, month);
    let set: redis::RedisResult<()> = redis::cmd("SET")
        .arg(&key)
        .arg(1)
        .arg("EX")
        .arg(WALKED_TTL_S)
        .query_async(&mut conn.clone())
        .await;
    if let Err(err) = set {
        warn!("   ⚠️  {key} not set: {err}");
    }
}

fn add(total: &mut PageTally, page: PageTally) {
    total.saved += page.saved;
    total.stored += page.stored;
    total.deferred += page.deferred;
    total.invalid += page.invalid;
    total.queued_entities += page.queued_entities;
}

/// How one walk of a slice ended.
enum SliceEnd {
    /// An empty or short page: the slice is complete.
    Ended,
    /// 100 full pages: zKillboard serves no more.
    Capped,
    OutOfBudget,
}

/// The state of one message's walk.
struct Walk<'a> {
    w: &'a ZkillboardWorker,
    character_id: i32,
    ctx: &'a Context<'a>,
    started: Instant,
    lock: &'a Lock,
    tally: PageTally,
    /// At least one page is always walked, however late the message starts.
    fetched: bool,
}

impl Walk<'_> {
    fn out_of_budget(&self) -> bool {
        self.fetched && self.started.elapsed() >= self.w.budget
    }

    async fn slice(&mut self, year: i32, month: u32, slice: Slice) -> anyhow::Result<SliceEnd> {
        for page in 1..=MAX_PAGES {
            if self.out_of_budget() {
                return Ok(SliceEnd::OutOfBudget);
            }
            let elements = self
                .w
                .client
                .month_page(self.character_id, year, month, slice, page)
                .await?;
            self.fetched = true;
            let tally = save_page(
                &self.w.pool,
                self.ctx.publisher(),
                &elements,
                Utc::now().naive_utc(),
            )
            .await?;
            add(&mut self.tally, tally);
            self.lock.renew().await;
            if elements.len() < PAGE_SIZE {
                return Ok(SliceEnd::Ended);
            }
        }
        Ok(SliceEnd::Capped)
    }

    /// `false` when the budget ran out before the month was complete.
    async fn month(&mut self, year: i32, month: u32) -> anyhow::Result<bool> {
        match self.slice(year, month, Slice::All).await? {
            SliceEnd::Ended => return Ok(true),
            SliceEnd::OutOfBudget => return Ok(false),
            SliceEnd::Capped => {}
        }
        // Over 20,000 killmails: zKillboard lists no further, so the kills
        // and the losses are walked apart.
        for slice in [Slice::Kills, Slice::Losses] {
            match self.slice(year, month, slice).await? {
                SliceEnd::Ended => {}
                SliceEnd::OutOfBudget => return Ok(false),
                SliceEnd::Capped => warn!(
                    "   ⚠️  character {} {year:04}-{month:02}: {slice:?} also hit {MAX_PAGES} pages, the rest is not listed",
                    self.character_id
                ),
            }
        }
        Ok(true)
    }
}

pub async fn import_character(
    w: &ZkillboardWorker,
    character_id: i32,
    ctx: &Context<'_>,
    started: Instant,
) -> anyhow::Result<Imported> {
    if character_id <= 0 {
        warn!("   ⚠️  {character_id} is not a character ID");
        return Ok(Imported::NoHistory);
    }
    let Some(lock) = Lock::acquire(w.redis.as_ref(), character_id).await else {
        return Ok(Imported::Locked);
    };
    let imported = walk(w, character_id, ctx, started, &lock).await;
    // Released before the republish: the continuation can be delivered, to
    // this process or another, before the publish confirm returns, and it
    // must find the lock free rather than be acked as `Locked`.
    lock.release().await;
    let imported = imported?;
    if matches!(imported, Imported::OutOfBudget { .. }) {
        ctx.publisher()
            .publish(
                QUEUE_NAME,
                &[EntityMessage::new(character_id, SOURCE)],
                Some(REPUBLISH_PRIORITY),
            )
            .await?;
    }
    Ok(imported)
}

async fn walk(
    w: &ZkillboardWorker,
    character_id: i32,
    ctx: &Context<'_>,
    started: Instant,
    lock: &Lock,
) -> anyhow::Result<Imported> {
    let stats = w.client.stats(character_id).await?;
    if stats.is_empty() {
        return Ok(Imported::NoHistory);
    }
    let ours = our_counts(&w.pool, character_id).await?;
    let mut months = missing_months(&stats, &ours);
    let skipped = walked(w.redis.as_ref(), character_id, &months).await;
    months.retain(|m| !skipped.contains(m));

    let mut walk = Walk {
        w,
        character_id,
        ctx,
        started,
        lock,
        tally: PageTally::default(),
        fetched: false,
    };
    let mut done = Vec::new();
    for (year, month) in months {
        if !walk.month(year, month).await? {
            // `import_character` republishes once the lock is released.
            return Ok(Imported::OutOfBudget { months: done.len() });
        }
        mark_walked(w.redis.as_ref(), character_id, (year, month)).await;
        done.push((year, month));
    }

    let short = verify(&w.pool, character_id, &stats, &done).await?;
    Ok(Imported::Done {
        months: done.len(),
        tally: walk.tally,
        short,
    })
}

/// Count the walked months again and log them against zKillboard's numbers;
/// the ones still short are returned and logged as warnings.
async fn verify(
    pool: &PgPool,
    character_id: i32,
    stats: &[MonthStats],
    walked: &[(i32, u32)],
) -> sqlx::Result<Vec<(i32, u32)>> {
    if walked.is_empty() {
        return Ok(Vec::new());
    }
    let ours = our_counts(pool, character_id).await?;
    let zkill: HashMap<(i32, u32), &MonthStats> =
        stats.iter().map(|s| ((s.year, s.month), s)).collect();
    let mut short = Vec::new();
    for &(year, month) in walked {
        let (destroyed, lost) = zkill
            .get(&(year, month))
            .map_or((0, 0), |s| (s.ships_destroyed, s.ships_lost));
        let (kills, losses) = ours
            .get(&(year, month))
            .map_or((0, 0), |o| (o.kills, o.losses));
        let line =
            format!("{year:04}{month:02} | zkill {destroyed}/{lost} | ours {kills}/{losses}");
        if kills < destroyed || losses < lost {
            warn!("   ⚠️  character {character_id} {line} short");
            short.push((year, month));
        } else {
            info!("   character {character_id} {line}");
        }
    }
    Ok(short)
}

/// The runner's view of an import.
pub fn processed(character_id: i32, imported: &Imported) -> Processed {
    match imported {
        Imported::Locked => Processed {
            outcome: Outcome::Unchanged,
            detail: format!(" character {character_id} (another import holds the lock)"),
        },
        Imported::NoHistory => Processed {
            outcome: Outcome::Unchanged,
            detail: format!(" character {character_id} (no zKillboard history)"),
        },
        Imported::Done {
            months,
            tally,
            short,
        } => Processed {
            outcome: Outcome::Saved {
                queued: tally.queued_entities,
            },
            detail: format!(
                " character {character_id}: {months} month(s) walked, {} saved, {} stored, {} deferred, {} invalid, {} still short",
                tally.saved,
                tally.stored,
                tally.deferred,
                tally.invalid,
                short.len()
            ),
        },
        Imported::OutOfBudget { months } => Processed {
            outcome: Outcome::Queued(1),
            detail: format!(
                " character {character_id}: {months} month(s) walked, budget spent, requeued"
            ),
        },
    }
}

impl Worker for ZkillboardWorker {
    const QUEUE_NAME: &'static str = QUEUE_NAME;
    const CONSUMER_TAG: &'static str = "worker-zkillboard-rs";
    const STARTED: &'static str = "📜 zKillboard history worker started";
    const WAITING_FOR: &'static str = "characters";
    const ENTITY: &'static str = "character";

    fn parse_message(body: &[u8]) -> Result<EntityQueueMessage, serde_json::Error> {
        crate::message::parse(body)
    }

    async fn handle(&self, id: i32, ctx: &Context<'_>) -> anyhow::Result<Processed> {
        // The runner gives no delivery time: the budget starts here.
        let started = Instant::now();
        let imported = import_character(self, id, ctx, started).await?;
        Ok(processed(id, &imported))
    }
}
