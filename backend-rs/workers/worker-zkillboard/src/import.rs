//! One character's history import: take the character's lock, find the
//! months we are missing against zKillboard's stats, walk them newest first
//! page by page within a time budget, then compare the counts again. See the
//! spec, "Tasarım → Worker",
//! `docs/superpowers/specs/2026-11-29-zkillboard-history-import-design.md`.
//!
//! Redis holds the lock, the walked markers and the resume cursor. Without
//! Redis, or when a Redis call fails, the import still runs: the lock counts
//! as taken and the markers and cursor are neither read nor written, so only
//! the guard against walking the same months twice is lost, and a month cut
//! by the budget restarts at page 1.
//!
//! The budget bounds the spacer's wait too: a request whose slot would come
//! after the budget's end is not sent, and the message stops as if the
//! budget had run out. The first month page alone may wait past the budget,
//! up to the hard ceiling (`HARD_CEILING`, 25 minutes from the start), so
//! every message that got its stats walks at least one page unless that
//! page's slot would come after the ceiling; then it stops the same way,
//! with nothing walked.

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
/// The character lock outlives a whole delivery: RabbitMQ's 30-minute
/// `consumer_timeout`, past the worst case (the 25-minute ceiling, then one
/// page and its save). A renewal cannot bring back a key that has already
/// expired, so the TTL itself must cover the stats wait and the first
/// page's wait; renewing only keeps it full.
const LOCK_TTL_MS: u64 = 1_800_000;
const WALKED_TTL_S: u64 = 604_800;
const RESUME_TTL_S: u64 = 604_800;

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
    /// The latest the first page of a message may get its spacer slot,
    /// counted from the start like `budget`: `HARD_CEILING` in production.
    pub ceiling: Duration,
}

/// The first page's bound: past the 20-minute budget, with room for one
/// page and its save under RabbitMQ's 30-minute `consumer_timeout`.
pub const HARD_CEILING: Duration = Duration::from_secs(25 * 60);

/// What one import came to.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Imported {
    /// Another import of the same character holds the lock.
    Locked,
    /// zKillboard lists no months for the character, or the ID is not one.
    NoHistory,
    /// Every missing month was walked. `short` are the walked months that
    /// still count fewer kills or losses than zKillboard, in walk order: a
    /// resumed month first, then newest first.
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

fn resume_key(character_id: i32) -> String {
    format!("zkillboard:resume:{character_id}")
}

/// Where a month's walk stands: the slice, and the next page to fetch.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct Position {
    slice: Slice,
    page: u32,
}

/// A month walked from the beginning.
const START: Position = Position {
    slice: Slice::All,
    page: 1,
};

/// A month a budget stop left unfinished, and where to go on.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct Cursor {
    month: (i32, u32),
    at: Position,
}

fn slice_name(slice: Slice) -> &'static str {
    match slice {
        Slice::All => "all",
        Slice::Kills => "kills",
        Slice::Losses => "losses",
    }
}

/// `{YYYYMM}:{slice}:{page}`.
fn format_cursor(cursor: Cursor) -> String {
    let (year, month) = cursor.month;
    format!(
        "{year:04}{month:02}:{}:{}",
        slice_name(cursor.at.slice),
        cursor.at.page
    )
}

fn parse_cursor(value: &str) -> Option<Cursor> {
    let mut parts = value.split(':');
    let (yyyymm, slice, page) = (parts.next()?, parts.next()?, parts.next()?);
    if parts.next().is_some() || yyyymm.len() != 6 || !yyyymm.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    let year: i32 = yyyymm[..4].parse().ok()?;
    let month: u32 = yyyymm[4..].parse().ok()?;
    let slice = match slice {
        "all" => Slice::All,
        "kills" => Slice::Kills,
        "losses" => Slice::Losses,
        _ => return None,
    };
    if page.is_empty() || !page.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    let page: u32 = page.parse().ok()?;
    ((1..=12).contains(&month) && (1..=MAX_PAGES).contains(&page)).then_some(Cursor {
        month: (year, month),
        at: Position { slice, page },
    })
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

/// The cursor, when it names one of `months`. One that does not (the month
/// is no longer missing, or walked) or cannot be read is deleted. `None`
/// without Redis or when Redis fails: the walk starts at page 1.
async fn take_cursor(
    redis: Option<&ConnectionManager>,
    character_id: i32,
    months: &[(i32, u32)],
) -> Option<Cursor> {
    let conn = redis?;
    let key = resume_key(character_id);
    let value: redis::RedisResult<Option<String>> = redis::cmd("GET")
        .arg(&key)
        .query_async(&mut conn.clone())
        .await;
    let value = match value {
        Ok(value) => value?,
        Err(err) => {
            warn!("   ⚠️  {key} not read, walking from page 1: {err}");
            return None;
        }
    };
    let cursor = parse_cursor(&value).filter(|c| months.contains(&c.month));
    if cursor.is_none() {
        delete_cursor(redis, character_id).await;
    }
    cursor
}

async fn save_cursor(redis: Option<&ConnectionManager>, character_id: i32, cursor: Cursor) {
    let Some(conn) = redis else { return };
    let key = resume_key(character_id);
    let set: redis::RedisResult<()> = redis::cmd("SET")
        .arg(&key)
        .arg(format_cursor(cursor))
        .arg("EX")
        .arg(RESUME_TTL_S)
        .query_async(&mut conn.clone())
        .await;
    if let Err(err) = set {
        warn!("   ⚠️  {key} not set, the month restarts at page 1: {err}");
    }
}

async fn delete_cursor(redis: Option<&ConnectionManager>, character_id: i32) {
    let Some(conn) = redis else { return };
    let key = resume_key(character_id);
    let deleted: redis::RedisResult<i64> = redis::cmd("DEL")
        .arg(&key)
        .query_async(&mut conn.clone())
        .await;
    if let Err(err) = deleted {
        warn!("   ⚠️  {key} not deleted: {err}");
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
    /// The budget ran out before `page` was fetched.
    OutOfBudget { page: u32 },
}

/// The state of one message's walk.
struct Walk<'a> {
    w: &'a ZkillboardWorker,
    character_id: i32,
    ctx: &'a Context<'a>,
    /// The budget's end.
    deadline: Instant,
    /// The hard ceiling: the latest the first page may get its slot.
    ceiling: Instant,
    lock: &'a Lock,
    tally: PageTally,
    /// At least one page is walked however late the message starts, unless
    /// its slot would come after the hard ceiling.
    fetched: bool,
}

impl Walk<'_> {
    fn out_of_budget(&self) -> bool {
        self.fetched && Instant::now() >= self.deadline
    }

    /// The first page waits for its slot up to the hard ceiling, past the
    /// budget; every later page only to the budget's end.
    fn page_deadline(&self) -> Instant {
        if self.fetched {
            self.deadline
        } else {
            self.ceiling
        }
    }

    async fn slice(
        &mut self,
        year: i32,
        month: u32,
        slice: Slice,
        first: u32,
    ) -> anyhow::Result<SliceEnd> {
        for page in first..=MAX_PAGES {
            if self.out_of_budget() {
                return Ok(SliceEnd::OutOfBudget { page });
            }
            let Some(elements) = self
                .w
                .client
                .month_page(
                    self.character_id,
                    year,
                    month,
                    slice,
                    page,
                    Some(self.page_deadline()),
                )
                .await?
            else {
                return Ok(SliceEnd::OutOfBudget { page });
            };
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

    /// Walk the month from `from` on. `Some` is where the budget stopped it
    /// before it was complete.
    async fn month(
        &mut self,
        year: i32,
        month: u32,
        from: Position,
    ) -> anyhow::Result<Option<Position>> {
        // A month over 20,000 killmails fills 100 pages of `All`, the most
        // zKillboard lists, so its kills and its losses are walked apart. A
        // cursor in `Kills` or `Losses` means `All` already hit that cap.
        let slices: &[Slice] = match from.slice {
            Slice::All => &[Slice::All, Slice::Kills, Slice::Losses],
            Slice::Kills => &[Slice::Kills, Slice::Losses],
            Slice::Losses => &[Slice::Losses],
        };
        for (i, &slice) in slices.iter().enumerate() {
            let first = if i == 0 { from.page } else { 1 };
            match self.slice(year, month, slice, first).await? {
                SliceEnd::Ended if slice == Slice::All => return Ok(None),
                SliceEnd::Ended => {}
                SliceEnd::OutOfBudget { page } => return Ok(Some(Position { slice, page })),
                SliceEnd::Capped if slice == Slice::All => {}
                SliceEnd::Capped => warn!(
                    "   ⚠️  character {} {year:04}-{month:02}: {slice:?} also hit {MAX_PAGES} pages, the rest is not listed",
                    self.character_id
                ),
            }
        }
        Ok(None)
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
    let deadline = started + w.budget;
    let Some(stats) = w.client.stats(character_id, Some(deadline)).await? else {
        // No slot for the stats within the budget: nothing walked, nothing
        // to resume; `import_character` republishes.
        return Ok(Imported::OutOfBudget { months: 0 });
    };
    // Back to the full TTL before the walk, as after every page. The TTL
    // already outlives a delivery, so this only keeps the margin.
    lock.renew().await;
    if stats.is_empty() {
        return Ok(Imported::NoHistory);
    }
    let ours = our_counts(&w.pool, character_id).await?;
    let mut months = missing_months(&stats, &ours);
    let skipped = walked(w.redis.as_ref(), character_id, &months).await;
    months.retain(|m| !skipped.contains(m));
    // The month a budget stop cut goes first, from where it stopped; the
    // rest stay newest first.
    let resume = take_cursor(w.redis.as_ref(), character_id, &months).await;
    if let Some(cursor) = resume {
        months.retain(|m| *m != cursor.month);
        months.insert(0, cursor.month);
    }

    let mut walk = Walk {
        w,
        character_id,
        ctx,
        deadline,
        ceiling: started + w.ceiling,
        lock,
        tally: PageTally::default(),
        fetched: false,
    };
    let mut done = Vec::new();
    for month in months {
        let resumed = resume.filter(|c| c.month == month);
        let from = resumed.map_or(START, |c| c.at);
        if let Some(at) = walk.month(month.0, month.1, from).await? {
            // Cut in the middle: the next message goes on from `at`.
            if at != START {
                save_cursor(w.redis.as_ref(), character_id, Cursor { month, at }).await;
            }
            // `import_character` republishes once the lock is released.
            return Ok(Imported::OutOfBudget { months: done.len() });
        }
        mark_walked(w.redis.as_ref(), character_id, month).await;
        if resumed.is_some() {
            delete_cursor(w.redis.as_ref(), character_id).await;
        }
        done.push(month);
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
