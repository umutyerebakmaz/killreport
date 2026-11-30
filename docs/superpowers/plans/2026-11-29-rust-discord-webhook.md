# Rust `worker-discord-webhook` — uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `discord_webhook_queue` tüketicisinin Rust karşılığı; Node ile aynı kart, aynı eşleştirme, aynı Redis anahtarı; Redis `SET` hatasında çift gönderim düzeltmesi her iki tarafta.

**Architecture:** `backend-rs/workers/worker-discord-webhook`, `runner::Worker` üzerinde. Saf modüller (`plan`, `embed`), HTTP istemcisi (`client`), akış (`deliver`). "Gönderildi" deposu bir trait'in arkasında (`SentStore`): üretimde Redis, testte bellek içi.

**Tech Stack:** Rust 1.97, sqlx (Postgres), redis `ConnectionManager`, reqwest (rustls), sha2, wiremock; Node tarafında vitest.

**Spec:** `docs/superpowers/specs/2026-11-29-rust-discord-webhook-design.md`

## Global Constraints

- Kuyruk `discord_webhook_queue`, mesaj `{killmailId, queuedAt, source}` (runner'ın `killmailId` takma adı zaten okuyor), `CONSUMER_TAG = "worker-discord-webhook-rs"`.
- Redis anahtarı `discord:sent:{killmailId}:{sha256(url) hex ilk 16}`, değer `1`, `EX 86400 NX`.
- Yaş sınırı 60 dk (`MAX_KILLMAIL_AGE_MS`), `killmail_time >= active_since`.
- Discord: `POST {url}?wait=false`, `Content-Type: application/json`, zaman aşımı 10 sn; 429 `retry_after` sn → ms (yukarı yuvarla), en az 250 ms, varsayılan 1000 ms, toplam bütçe 60 000 ms.
- Webhook URL'si hiçbir log satırına, hata metnine ya da dönüş değerine girmez.
- `FRONTEND_URL` varsayılanı `http://localhost:3000`; sonundaki `/`'lar atılır.
- `now` uygulamadan UTC (`Utc::now()`), DB'ye bağlanarak yazılır.
- Prefetch runner'ın ortak kuralı (`ESI_PREFETCH`); Node'un 5'i taşınmaz (karar: tek düzen kuralı, `[[limiter-owns-pacing]]`).
- Commit mesajları İngilizce, Claude imzası yok.

## Review Focus

1. **Çok baytlı / emoji isimler** — `cap` UTF-16 kod birimine göre keser; vekil çiftin ortasından kesmek Node'da da yarım karakter bırakır, Rust'ta `String::from_utf16_lossy` aynı sonucu (U+FFFD) vermeli, panik değil. Test: Task 2 `cap_counts_utf16_units`.
2. **Aynı URL'ye bağlı iki kullanıcının webhook'u** — tek teslimat, iki webhook ID'si, `disable` ikisini de kapatır (`WHERE url = $1`). Test: Task 4 `disable_marks_every_row_with_that_url`.
3. **Redis kapalı** — gönderimden önceki `GET` hatası `Err` (yeniden dene, hiçbir şey gönderilmedi); sonraki `SET` hatası `Ok`. Test: Task 4 `get_error_fails_before_posting`, `set_error_after_ok_is_not_retried`.
4. **İsimleri henüz zenginleşmemiş killmail** — tüm isimler `NULL`; kart `Unknown` ile kurulur, panik yok. Test: Task 2 `all_unknown_names` fixture.
5. **`toFixed` ile `format!` farkları** — `(-0).toFixed(1) === "0.0"` ama Rust `format!("{:.1}", -0.0) == "-0.0"`; `(-0.04).toFixed(1) === "-0.0"` ikisinde aynı. Tam temsil edilebilen eşitlikte (`0.25`, `-0.25`, ISK'da `1.125e6`) `toFixed` büyük `n`'yi seçer (`0.25 → "0.3"`, `-0.25 → "-0.2"`), Rust yarımı çifte yuvarlar (`"0.2"`). Ortak bir `to_fixed(value, digits)` yardımcısı bu iki kuralı uygular, hem güvenlik hem ISK için. Test: Task 2 `to_fixed_matches_js` (`-0.0, 1 → "0.0"`, `0.25, 1 → "0.3"`, `-0.25, 1 → "-0.2"`, `0.45, 1 → "0.5"`, `1.125, 2 → "1.13"`, `-0.04, 1 → "-0.0"`) ve fixture'lara `security_rounding` içinde `0.25`. (Not: Node'un yalnız vekil çift yarısı bırakan kesimi Rust `String`'inde temsil edilemez; U+FFFD bilinçli fark, fixture'lar o sınırda kesmez.)

---

### Task 1: Crate iskeleti ve `plan.rs` (eşleştirme)

**Files:**

- Modify: `backend-rs/Cargo.toml` (workspace deps: `sha2 = "0.10"`)
- Create: `backend-rs/workers/worker-discord-webhook/Cargo.toml`, `src/lib.rs`, `src/plan.rs`
- Test: `src/plan.rs` içinde `#[cfg(test)]`

**Interfaces — Produces:**

```rust
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum EntityType { Character, Corporation, Alliance }   // DB metni: "CHARACTER" | "CORPORATION" | "ALLIANCE"
impl EntityType { pub fn from_db(s: &str) -> Option<Self>; }
#[derive(Clone, Copy, Debug, Default)]
pub struct Party { pub character_id: Option<i32>, pub corporation_id: Option<i32>, pub alliance_id: Option<i32> }
pub struct Parties { pub victim: Party, pub attackers: Vec<Party> }
pub struct WebhookRow { pub id: i32, pub url: String, pub entity_type: EntityType, pub entity_id: i32, pub active_since: NaiveDateTime }
#[derive(Clone, Copy, Debug, PartialEq, Eq)] pub enum Kind { Kill, Loss }
pub struct Delivery { pub url: String, pub webhook_ids: Vec<i32>, pub kind: Kind, pub entities: Vec<(EntityType, i32)> }
pub const MAX_KILLMAIL_AGE: chrono::Duration; // 60 dk
pub fn is_eligible(killmail_time: NaiveDateTime, active_since: NaiveDateTime, now: NaiveDateTime) -> bool;
pub fn plan_deliveries(parties: &Parties, rows: &[WebhookRow], killmail_time: NaiveDateTime, now: NaiveDateTime) -> Vec<Delivery>;
```

Teslimat sırası: URL'nin ilk görüldüğü satır sırası (Node `Map` ekleme sırası).

- [ ] **Step 1: Testleri yaz** (`plan.rs`): Node `discord-webhook.helpers.spec.ts`'deki `isEligible`/`planDeliveries` vakalarının birebir karşılıkları, en az:
  - `attacker_match_is_kill`, `victim_match_is_loss`
  - `victim_and_attacker_match_is_loss` (aynı webhook kurbanda ve saldırganda)
  - `one_url_two_entities_one_delivery` — iki satır aynı URL → `webhook_ids == [a, b]`, `entities` iki öğe, biri loss ise `kind == Loss`
  - `same_entity_twice_listed_once` — iki satır aynı URL + aynı varlık → `entities.len() == 1`
  - `before_active_since_skipped`, `older_than_60_minutes_skipped`, `exactly_60_minutes_eligible`
  - `no_match_no_delivery`
- [ ] **Step 2: Çalıştır, derlenmediğini/başarısız olduğunu gör:** `cargo test -p worker-discord-webhook plan` (backend-rs/ içinde) → FAIL.
- [ ] **Step 3: Uygula.** `Cargo.toml` worker-backfill-values düzeninde; bağımlılıklar şimdilik `anyhow, chrono, runner, sqlx, tokio`, sonraki görevler ekler.
- [ ] **Step 4: Çalıştır:** aynı komut → PASS; `cargo clippy -p worker-discord-webhook -- -D warnings` temiz.
- [ ] **Step 5: Commit:** `feat(rust): worker-discord-webhook crate with delivery planning`

### Task 2: `embed.rs` — Node ile byte byte aynı kart

**Files:**

- Create: `backend-rs/workers/worker-discord-webhook/src/embed.rs`
- Create: `backend-rs/workers/worker-discord-webhook/tests/fixtures/embed/*.json` (Node çıktısı)
- Create: `backend-rs/workers/worker-discord-webhook/tests/embed.rs`
- Modify: `Cargo.toml` (`serde`, `serde_json`)

**Interfaces — Produces:**

```rust
#[derive(Clone, Debug, Default, serde::Deserialize)]
pub struct NamedRef { pub id: Option<i32>, pub name: Option<String> }
pub struct EmbedInput {
    pub kind: Kind, pub killmail_id: i32, pub frontend_url: String,
    pub ship_type_id: i32, pub ship_name: Option<String>,
    pub victim: NamedRef, pub victim_corp: NamedRef, pub victim_alliance: NamedRef,
    pub final_blow: NamedRef, pub final_blow_ship_name: Option<String>,
    pub total_value: Option<f64>, pub destroyed_value: Option<f64>, pub dropped_value: Option<f64>,
    pub attacker_count: i32, pub system: NamedRef, pub security_status: Option<f64>, pub region: NamedRef,
    pub entities: Vec<(EntityType, i32, Option<String>)>, // ilki footer logosu
}
pub fn build_killmail_embed(input: &EmbedInput) -> serde_json::Value;
pub fn format_isk(value: f64) -> String;
pub(crate) fn cap(value: &str, limit: usize) -> String;   // UTF-16 kod birimi
pub(crate) fn escape_md(value: &str) -> String;           // [\\*_~`|[\]()] önüne '\'
```

Alan sırası ve sabitler Node `discord-webhook.helpers.ts:150-307` ile aynı: renkler `0x2ecc71`/`0xe74c3c`, sınırlar 1024/256/2048/100/4096, `EMBED_WIDTH_PAD = 70` adet U+2800, thumbnail `…/types/{id}/render?size=256`, yazar ikonu 128, footer ikonu 64, `allowed_mentions: {"parse": []}`. `serde_json` özelliği `preserve_order` gerekmez: fixture karşılaştırması `serde_json::Value` eşitliğiyle yapılır. Gövdeye `content` ya da `timestamp` eklenmez.

`format_isk` 1e3 altında `Math.round(v).toLocaleString('en-US')` taklidi: binlik ayırıcısız tam sayı (değer < 1000 olduğundan ayırıcı hiç gerekmez), `Math.round` yarımda +∞'a yuvarlar (`-0.5 → -0`, yazımı `"0"`; `(x + 0.5).floor()` kullan, `-0` ise `0` yaz). Üstünde `toFixed(2)` = `format!("{:.2}")`.

- [ ] **Step 1: Fixture üret.** Geçici bir betikle (scratchpad'de, repoya girmez) Node `buildKillmailEmbed`'i her vaka için çalıştırıp `{ "input": …, "output": … }` JSON'unu fixture'a yaz: `cd backend && yarn tsx <scratchpad>/gen-embed-fixtures.ts`. Vakalar:
  - `full_kill` (tüm isimler, alliance var, sec 0.9)
  - `loss_no_alliance` (sec -0.4)
  - `structure_victim` (victim isim null → corp yazar)
  - `all_unknown_names` (tüm isimler/değerler null, sistem ve bölge null)
  - `markdown_and_long_names` (isimde `*_[](<>)|~\``, 300 karakterlik gemi adı, emoji içeren 120 karakterlik isim)
  - `security_rounding` (sec 0.05, -0.04, 0.45)
  - `small_isk` (total 999.5, destroyed 0, dropped 12_345_678_901_234)
  - `two_entities_footer` (entities iki öğe, ikincinin adı null)
    Girdi JSON'u `EmbedInput` alan adlarıyla (snake_case) yazılır; test bunu okuyup `EmbedInput` kurar.
- [ ] **Step 2: Testleri yaz** (`tests/embed.rs`): `fixtures_match_node` her fixture için `assert_eq!(build_killmail_embed(&input), output, "{name}")`. Birim testler (`embed.rs` içinde): `cap_counts_utf16_units` (`cap("a😀b", 2) == "a\u{FFFD}"`, `cap("😀", 2) == "😀"`), `escape_md_escapes_inline_chars`, `format_isk_units` (`1_500_000.0 → "1.50M ISK"`, `999.0 → "999 ISK"`, `1e12 → "1.00T ISK"`, `-2_500.0 → "-2.50K ISK"`), `security_status_formatting`.
- [ ] **Step 3: Çalıştır** `cargo test -p worker-discord-webhook embed` → FAIL.
- [ ] **Step 4: Uygula.**
- [ ] **Step 5: Çalıştır** → PASS. Herhangi bir fixture farkı Rust'ta düzeltilir, fixture'a dokunulmaz.
- [ ] **Step 6: Commit:** `feat(rust): discord embed identical to the Node card`

### Task 3: `client.rs` — Discord HTTP

**Files:**

- Create: `backend-rs/workers/worker-discord-webhook/src/client.rs`
- Create: `backend-rs/workers/worker-discord-webhook/tests/client.rs`
- Modify: `Cargo.toml` (`reqwest`, `tracing`; dev: `wiremock`)

**Interfaces — Produces:**

```rust
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PostOutcome { Ok, Disable, Drop, Transient }
pub struct PostResult { pub outcome: PostOutcome, pub status: Option<u16>, pub body: Option<String> }
pub struct DiscordClient { /* reqwest::Client, sleep fn, budget */ }
impl DiscordClient {
    pub fn new() -> anyhow::Result<Self>;                      // 10 sn timeout
    pub fn with_budget(budget: Duration) -> anyhow::Result<Self>; // testler için
    pub async fn post(&self, url: &str, payload: &serde_json::Value) -> PostResult; // asla Err, asla panik
}
```

Durum eşlemesi spec'teki gibi (200/204 ok; 401/403/404 disable; 429 bekle; diğer 4xx drop + gövdenin ilk 500 karakteri; 5xx ve ağ/timeout hatası transient, `status: None`). `reqwest` hatası URL içerdiği için hiçbir yerde `to_string` edilmez; `tokio::time::sleep` ile beklenir.

- [ ] **Step 1: Testleri yaz** (wiremock, yol `/api/webhooks/1/tok`, sorgu `wait=false` eşleşmeli):
  - `no_content_is_ok`, `not_found_is_disable` (401 ve 403 de), `bad_request_is_drop_with_body` (gövde 600 karakter → `body.len() == 500`), `server_error_is_transient`
  - `rate_limited_then_ok` — ilk yanıt 429 `{"retry_after":0.3}`, sonra 204 → `Ok`, iki istek
  - `rate_limit_over_budget_is_transient` — `with_budget(200ms)`, 429 `{"retry_after":1}` → `Transient`, `status == Some(429)`, tek istek
  - `unreachable_is_transient` — kapalı porta istek → `Transient`, `status == None`
  - `sends_json_payload` — gövde `payload` ile aynı, `Content-Type: application/json`
- [ ] **Step 2: Çalıştır** `cargo test -p worker-discord-webhook --test client` → FAIL.
- [ ] **Step 3: Uygula.**
- [ ] **Step 4: Çalıştır** → PASS.
- [ ] **Step 5: Commit:** `feat(rust): discord webhook client with 429 budget`

### Task 4: `deliver.rs`, `Worker` ve binary

**Files:**

- Create: `src/deliver.rs`, `src/sent.rs`, `src/main.rs`; Modify: `src/lib.rs`
- Create: `tests/deliver.rs`, `tests/sent_redis.rs`
- Modify: `Cargo.toml` (`redis`, `sha2`; dev: `sqlx` `migrate` özelliği, `wiremock`)
- Modify: `backend/package.json` (yeni satır `worker:discord-webhook:rs`, `worker:backfill-values:rs` düzeninde, `-p worker-discord-webhook`)

**Interfaces — Consumes:** Task 1 `plan_deliveries`, Task 2 `build_killmail_embed`, Task 3 `DiscordClient::post`.
**Produces:**

```rust
// sent.rs
pub fn sent_key(killmail_id: i32, url: &str) -> String; // "discord:sent:{id}:{hex16}"
pub trait SentStore: Send + Sync {
    fn is_sent(&self, key: &str) -> impl Future<Output = anyhow::Result<bool>> + Send;
    fn mark_sent(&self, key: &str) -> impl Future<Output = anyhow::Result<()>> + Send; // SET 1 EX 86400 NX
}
pub struct RedisSent { /* ConnectionManager */ }
impl RedisSent { pub async fn connect(url: &str) -> anyhow::Result<Self>; }

// deliver.rs
pub enum Delivered { NotFound, TooOld, NoVictim, NoMatch, Done { sent: usize, skipped: usize, disabled: usize, dropped: usize } }
pub async fn deliver_killmail<S: SentStore>(pool: &PgPool, sent: &S, client: &DiscordClient, frontend_url: &str, killmail_id: i32, now: NaiveDateTime) -> anyhow::Result<Delivered>;

// lib.rs
pub struct DiscordWorker<S: SentStore> { pub pool: PgPool, pub sent: S, pub client: DiscordClient, pub frontend_url: String }
// impl Worker: QUEUE_NAME "discord_webhook_queue", CONSUMER_TAG "worker-discord-webhook-rs",
// STARTED "🔔 discord webhook worker started", WAITING_FOR "killmails", ENTITY "killmail".
// NotFound/TooOld/NoVictim/NoMatch → Outcome::Unchanged; Done{sent>0} → Outcome::Updated.
```

SQL (her biri tek sorgu): killmail (`killmail_time, total_value, destroyed_value, dropped_value, attacker_count, solar_system_id`); kurban; saldırganlar (`final_blow` dahil); webhook'lar `SELECT id, url, entity_type::text, entity_id, active_since FROM discord_webhooks WHERE disabled_at IS NULL AND ((entity_type = 'CHARACTER' AND entity_id = ANY($1)) OR (… 'CORPORATION' … $2) OR (… 'ALLIANCE' … $3)) ORDER BY id`; isimler `types`, `characters`, `corporations`, `alliances` için `WHERE id = ANY($1)`; konum tek sorgu `solar_systems s LEFT JOIN constellations c ON c.constellation_id = s.constellation_id LEFT JOIN regions r ON r.region_id = c.region_id WHERE s.system_id = $1` (eşlenmiş PK adları `database` ajanıyla ya da `prisma/schema/` ile doğrulanır). `attacker_count` NULL ise saldırgan satır sayısı. Final blow: `final_blow = true` olan ilk saldırgan.

Sonuçlar: `ok` → `mark_sent`, hata olursa `tracing::error!` (killmail ID + webhook ID'leri) ve devam; `disable` → `UPDATE discord_webhooks SET disabled_at = $1 WHERE url = $2` + uyarı; `drop` → hata logu (durum + gövde) + `mark_sent` (aynı hata kuralı); `transient` → sayaç + uyarı. Döngü bitince sayaç > 0 ise `bail!("discord delivery incomplete for killmail {id}: {n} webhook(s) pending")`. `is_sent` hatası `?` ile hemen döner.

`main.rs`: `runner::run(|r| …)` kurucusu senkron olduğundan `RedisSent` ve `DiscordClient` `run`'dan önce kurulur (`REDIS_URL`, varsayılan `esi::DEFAULT_REDIS_URL`), `FRONTEND_URL` okunur; `runner::init()`'in `.env` yüklemesi önce çağrılmalıysa `run`'ın içinde tekrar çağrılması zararsızdır — yükleme sırasını kurucu belirler.

- [ ] **Step 1: Testleri yaz** (`tests/deliver.rs`, `#[sqlx::test(migrations = false)]` + backfill-values testlerinin tablo kurulum düzeni, bellek içi `FakeSent { set: Mutex<HashSet>, fail_get: bool, fail_set: bool }`, wiremock webhook URL'si `{server}/api/webhooks/N/tok`):
  - `not_found`, `too_old_posts_nothing`, `no_match_posts_nothing`
  - `posts_once_and_marks_sent` — 1 istek, `FakeSent` anahtarı `sent_key(id, url)` içeriyor, `Done { sent: 1, .. }`
  - `already_sent_is_skipped` — 0 istek
  - `transient_returns_err_after_trying_all` — iki URL, biri 500 biri 204 → `Err`, 204 olanın anahtarı işaretli, iki istek
  - `disable_marks_every_row_with_that_url` — aynı URL iki kullanıcıda, 404 → iki satırın `disabled_at == now`
  - `drop_marks_sent_and_returns_ok`
  - `get_error_fails_before_posting` — `fail_get` → `Err`, 0 istek
  - `set_error_after_ok_is_not_retried` — `fail_set` → `Ok(Done{sent:1,..})`
  - `card_names_resolved` — gönderilen gövdenin `embeds[0].title` gemi adı, `author.name` kurban adı, footer ilgili corp adı
  - `sent_key_format` (birim, `sent.rs`): `sent_key(123, "https://discord.com/api/webhooks/1/SECRETTOKENA")` Node `webhookUrlHash` ile aynı 16 hex (değeri `cd backend && yarn tsx -e` ile bir kez hesaplayıp sabit olarak yaz).
  - `tests/sent_redis.rs`: `REDIS_URL` yoksa erken dön; benzersiz anahtar → `is_sent == false`, `mark_sent`, `is_sent == true`, TTL 86300–86400 arası, sonda `DEL`.
- [ ] **Step 2: Çalıştır** `cargo test -p worker-discord-webhook` → FAIL.
- [ ] **Step 3: Uygula** `sent.rs`, `deliver.rs`, `lib.rs` `Worker` impl'i, `main.rs`, `package.json` satırı.
- [ ] **Step 4: Çalıştır** `cargo test -p worker-discord-webhook` → PASS; `cargo clippy --workspace --all-targets -- -D warnings` temiz; `cargo build --release -p worker-discord-webhook`.
- [ ] **Step 5: Commit:** `feat(rust): worker-discord-webhook delivers killmails to Discord`

### Task 5: Node düzeltmesi — `SET` hatası yeniden denemeye yol açmaz

**Files:**

- Modify: `backend/src/services/discord-webhook/discord-delivery.ts:217-236` (`ok` ve `drop` dalları)
- Test: `backend/src/services/discord-webhook/discord-delivery.spec.ts`

- [ ] **Step 1: Testleri yaz:**
  - `does not throw when marking sent fails after a successful post` — `post` → `{outcome:'ok', status:204}`, `redisMock.set.mockRejectedValue(new Error('down'))` → `await expect(deliverKillmail(123, NOW)).resolves.toBeUndefined()`, `logger.error` çağrıldı, mesajında `SECRETTOKEN` yok.
  - `throws when reading sent state fails, before posting` — `redisMock.get.mockRejectedValue(...)` → rejects, `post` çağrılmadı.
- [ ] **Step 2: Çalıştır** `yarn workspace backend test discord-delivery` → ilk test FAIL.
- [ ] **Step 3: Uygula:** `ok`/`drop` dallarındaki `redis.set`'i `markSent(key, killmailId, delivery.webhookIds)` yardımcısına al; `try/catch`, hata `logger.error('discord sent-mark failed: killmail …, webhook(s) …', error)`.
- [ ] **Step 4: Çalıştır** → PASS; `yarn workspace backend build`.
- [ ] **Step 5: Commit:** `fix(discord): a failed sent-mark no longer re-posts the card`

### Task 6: Dokümanlar

**Files:**

- Modify: `backend/docs/workers/discord-webhook.md` (Rust karşılığı bölümü: script, crate yolu, Node ile ortak anahtar, prefetch farkı, `SET` düzeltmesi)
- Modify: `backend-rs/README.md` ya da crate listesi varsa oraya bir satır (killmail-detail'in nasıl eklendiğine bak)
- Modify: `backend/docs/ops/systemd.md` yalnızca Rust binary listesi orada sayılıyorsa (birim değişmez)

- [ ] **Step 1: Yaz.** Bağlantılar dosyaya göre göreli (CLAUDE.md _Markdown links_).
- [ ] **Step 2: Doğrula:** `npx prettier --check` düzenlenen dosyalar üzerinde; bağlantı grep'i (CLAUDE.md'deki komut) yeni bağlantıların çözüldüğünü gösterir.
- [ ] **Step 3: Commit:** `docs: Rust discord webhook worker`

### Son doğrulama (qa ajanı, arka planda)

`cargo test --workspace`, `cargo clippy --workspace --all-targets -- -D warnings`, `yarn workspace backend test`, `yarn workspace backend build`, `npx prettier --check` değişen dosyalarda. Sonra tek final reviewer; sonra kullanıcının elle denemesi (`yarn worker:discord-webhook:rs` + test webhook'u), sonra merge ve #315 satırının işaretlenmesi.
