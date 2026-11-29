# zKillboard geçmiş aktarımı — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Giriş yapan kullanıcının karakterinin zKillboard'daki bütün geçmişini, eksik ayları bularak ve ESI'ye gitmeden kaydetmek; `worker:zkillboard`'u Rust'a taşımak.

**Architecture:** Login `zkillboard_character_queue`'ya karakteri koyar. Worker (`runner` üzerinde Rust, aynı davranışla Node) `/api/stats/` ile zKillboard'un aylık sayılarını bizimkilerle (oyuncu attacker'ı olmayan killmail'ler hariç, kapsüller dahil) karşılaştırır, eksik ayları `year/month/page` ile gezer, sayfadaki gömülü killmail'i `killmail-writer` ile yazar, yazılamayanı `killmail_refs`'e, bilinmeyen varlıkları info kuyruklarına koyar. zKillboard'a giden her istek Redis'teki ortak 10 sn aralığından geçer; karakter kilidi, 20 dakikalık bütçe ve 7 günlük "gezildi" işareti Redis'tedir.

**Tech Stack:** Rust (tokio, sqlx, reqwest, redis 1.8, lapin, wiremock), TypeScript (vitest, Prisma, ioredis, amqplib), PostgreSQL, RabbitMQ, Redis.

**Spec:** `docs/superpowers/specs/2026-11-29-zkillboard-history-import-design.md`

## Global Constraints

- Kuyruk `zkillboard_character_queue`, `x-max-priority: 10`, login yayını priority `1`.
- Mesaj `{userId, characterId, characterName, queuedAt}`; worker yalnızca `characterId` okur, yeniden yayında `entityId` de kabul edilir.
- zKillboard tabanı `https://zkillboard.com/api`; URL `/` ile biter, query string yok.
- User-Agent `Killreport - github.com/umutyerebakmaz/killreport`, `Accept-Encoding: gzip`, zaman aşımı 30 sn.
- Ortak aralık: Redis `SET zkillboard:api:next <token> NX PX 10000`; alınamazsa `PTTL` kadar bekle; Redis yoksa süreç içi 10 sn.
- Karakter kilidi `zkillboard:import:{characterId}`, `PX 1800000` (30 dk, bir teslimin tamamından uzun; düşmüş kilit yenilemeyle geri gelmez), istatistikten ve her sayfadan sonra yenilenir, yalnızca kendi token'ıyla silinir.
- Gezildi işareti `zkillboard:walked:{characterId}:{YYYYMM}`, `EX 604800` (7 gün).
- Bütçe: mesaj başına 20 dakika; dolunca o ayın o anki sayfası biter, karakter yeniden yayınlanır (priority 1), ack.
- Devam imleci `zkillboard:resume:{characterId}` = `{YYYYMM}:{all|kills|losses}:{sıradaki sayfa}`, `EX 604800`; bütçe ayın ortasında dolunca yazılır, sonraki mesaj o ayı önce oradan sürdürür, ay bitince silinir; ay artık eksik değilse yok sayılıp silinir; Redis yoksa imleç yok.
- Aralık beklemesi bütçe sonuna kadar: slot sonra gelecekse istek atılmaz, bütçe durması gibi biter (istatistik dahil); istatistiği alan mesajın ilk sayfası en fazla sert tavana (teslimden 25 dk, `HARD_CEILING`) kadar bekler; tavanı geçecekse bütçe durması gibi biter (imleç yok, kilit bırakılır, yeniden yayın).
- Sayfa 200 eleman, en fazla 100 sayfa; 100 tam sayfada ay `kills/` ve `losses/` ile yeniden gezilir.
- Aylık sayım = en az bir attacker'ı `character_id IS NOT NULL` olan killmail'ler (zKillboard'un `npc`'si hariç); kapsüller sayılır, `types` join'i yok. (Önceki "kapsül hariç" kuralı 2026-11-29 canlı ölçümüyle düzeltildi; spec, "doğrulananlar" 5.)
- `killmail_refs.source = 'zkillboard'`; duyuru yok (`NEW_KILLMAIL` yok, Discord yok).
- ISK değeri bizim hesabımız (`killmail-writer`), `zkb.*Value` kullanılmaz.
- Hata: 403, 429 ve `Location`'ı `blocked.json` olan 302 → 429 durumlu hata; 5xx, `error` anahtarlı 200, JSON olmayan ya da dizi olmayan gövde → sıradan hata. Worker içinde tekrar deneme yok.
- Saatler UTC. Yarn, npm değil. Üretilmiş dosyalara dokunulmaz.
- Commit'lerde Claude imzası yok.

## Review Focus

1. Bir karakterin zKillboard'da hiç killmail'i yok (`months` yok ya da boş) → log, ack; sonsuz döngü ya da hata yok. → Task 6 testi.
2. Ayın tam 200'ün katı killmail'i var: son dolu sayfadan sonra `[]` gelir → gezinme orada biter, 101. sayfa istenmez. → Task 6 testi.
3. Victim gemi tipi `types`'ta yok → sayım tipe bakmaz, killmail sayılır; yalnızca NPC'lerin vurduğu kayıp sayılmaz. → Task 4 testi (`our_counts_counts_unknown_ship_type`, `our_counts_excludes_npc_only`).
4. Aynı sayfada aynı killmail iki kez (ya da önceki sayfada da) → bir kez yazılır, hata yok. → Task 5 testi.
5. Bütçe tam bir ayın ortasında dolar → ay işaretlenmez, karakter yeniden yayınlanır, sonraki mesaj aynı ayı devam imlecinden sürdürür (yazılmışlar atlanır). → Task 6 testi, final düzeltmeleri.

---

### Task 1: `runner` — mesaj ayrıştırma kancası

**Files:**

- Modify: `backend-rs/crates/runner/src/lib.rs` (`Worker` trait'i)
- Modify: `backend-rs/crates/runner/src/process.rs:41`
- Test: `backend-rs/crates/runner/tests/parse_message.rs`

**Interfaces:**

- Produces: `Worker::parse_message(body: &[u8]) -> Result<EntityQueueMessage, serde_json::Error>`; varsayılan gövde `EntityQueueMessage::parse(body)`. `process_one` `W::parse_message` çağırır.

- [ ] **Step 1: Failing test** `custom_parse_message_is_used`: `parse_message`'ı `{"characterId":7}` → `entity_id: 7` yapan sahte bir worker `process_one`'a verilir; `handle` 7'yi görür ve mesaj ack'lenir. İkinci test `default_parse_message_unchanged`: varsayılan worker `{"entityId":5}`'i 5 olarak işler, `{"userId":null}` park yoluna gider (bugünkü davranış).
- [ ] **Step 2:** `cargo test -p runner --test parse_message` → derleme hatası (`parse_message` yok).
- [ ] **Step 3:** Trait'e varsayılan metodu ekle, `process.rs:41`'i `W::parse_message(settle.body())` yap.
- [ ] **Step 4:** `cargo test -p runner` → PASS (mevcut testler dahil).
- [ ] **Step 5: Commit** `feat(runner): let a worker parse its own queue message`

### Task 2: zKillboard istemcisi ve ortak aralık (Rust)

**Files:**

- Create: `backend-rs/workers/worker-zkillboard/Cargo.toml`, `src/lib.rs`, `src/zkill.rs`, `src/spacer.rs`
- Test: `backend-rs/workers/worker-zkillboard/tests/zkill_client.rs`, `tests/spacer.rs`

**Interfaces:**

- Produces:
  - `pub const BASE_URL: &str = "https://zkillboard.com/api";`
  - `pub struct Spacer` — `Spacer::new(redis: Option<redis::aio::ConnectionManager>, gap: Duration)`, `async fn wait(&self)`. `gap` üretimde 10 sn.
  - `pub enum Slice { All, Kills, Losses }` — yol parçası `""`, `"kills/"`, `"losses/"`.
  - `pub struct MonthStats { pub year: i32, pub month: u32, pub ships_destroyed: i64, pub ships_lost: i64 }`
  - `pub struct ZkillClient` — `ZkillClient::new(base_url: &str, spacer: Spacer)`;
    `async fn stats(&self, character_id: i32) -> anyhow::Result<Vec<MonthStats>>` (`months` yoksa boş);
    `async fn month_page(&self, character_id: i32, year: i32, month: u32, slice: Slice, page: u32) -> anyhow::Result<Vec<serde_json::Value>>`.
  - Yol: `characterID/{id}/{slice}year/{Y}/month/{M}/page/{n}/`; istatistik `stats/characterID/{id}/`.
  - reqwest yönlendirme izlemez (`redirect::Policy::none()`); istatistikte 302'nin `Location`'ı `blocked.json` değilse bir kez izlenir (zKillboard `stats/.../` için `kills/`'e 302 veriyor, 2026-11-29 gözlemi).
  - Hata: 403/429/`blocked.json` 302 → `mq::HttpStatusError { status: 429, .. }`; diğerleri `anyhow` hatası.
  - Her istekten önce `spacer.wait().await`.

- [ ] **Step 1: Failing tests (wiremock)** `tests/zkill_client.rs`:
  - `month_page_builds_path`: `GET /characterID/7/losses/year/2015/month/3/page/2/` 200 `[{"killmail_id":1}]` → 1 eleman; isteğin User-Agent'ı spec'teki değer.
  - `stats_reads_months`: `{"months":{"201503":{"year":2015,"month":3,"shipsDestroyed":4,"shipsLost":2}}}` → `[MonthStats{2015,3,4,2}]`; `{}` → boş.
  - `error_body_is_failure`: 200 `{"error":"page value > 100 not allowed"}` → `Err`, `HttpStatusError` değil.
  - `throttles_are_429`: 403, 429 ve `Location: /api/blocked.json` ile 302 → her biri `HttpStatusError{status:429}`.
  - `server_error_and_bad_json_fail`: 503 ve `<html>` gövdesi → `Err`.
- [ ] **Step 2: Failing test** `tests/spacer.rs` (`REDIS_URL` yoksa kendini atlar): iki `Spacer` (aynı Redis, `gap` 300 ms) art arda `wait` → ikincisi ≥ 300 ms sonra döner; `None` Redis ile aynı davranış süreç içinde.
- [ ] **Step 3:** `cargo test -p worker-zkillboard` → FAIL.
- [ ] **Step 4:** Uygula. Spacer: `SET key token NX PX gap`; başarısızsa `PTTL` (≤0 ise 50 ms) bekle, tekrar; Redis hatasında yerel `Mutex<Option<Instant>>`'a düş.
- [ ] **Step 5:** `cargo test -p worker-zkillboard` → PASS.
- [ ] **Step 6: Commit** `feat(rust): zKillboard client with a shared 10 s spacer`

### Task 3: Sayfa elemanını çözmek ve eksik varlıkları paylaşmak

**Files:**

- Create: `backend-rs/workers/worker-zkillboard/src/element.rs`
- Modify: `backend-rs/crates/killmail-writer/src/lib.rs` (yeni `pub mod missing`), `backend-rs/workers/worker-redisq/src/enrich.rs` (`missing`, `Missing`, `ids` buradan taşınır, import edilir)
- Test: `backend-rs/workers/worker-zkillboard/tests/element.rs`; redisq'in mevcut enrich testleri

**Interfaces:**

- Produces:
  - `pub enum Element { Killmail { id: i32, hash: String, detail: KillmailDetail }, Ref { id: i32, hash: String }, Invalid(String) }`
  - `pub fn parse_element(value: &serde_json::Value) -> Element` — ID ve `zkb.hash` yoksa `Invalid`; eleman `KillmailDetail` olarak çözülmüyor ya da `attackers` boşsa `Ref`.
  - `killmail_writer::missing::{Missing, missing(pool, detail) -> sqlx::Result<Missing>}` (davranış redisq'tekiyle aynı).

- [ ] **Step 1: Failing tests** `tests/element.rs`: tam eleman (fixture: `tests/fixtures/zkill_page_element.json`, spec'teki anahtarlar ve `victim.items`) → `Killmail`; `zkb` yok → `Invalid("... no hash")`; `attackers: []` → `Ref`; `victim` yok → `Ref`.
- [ ] **Step 2:** `cargo test -p worker-zkillboard --test element` → FAIL.
- [ ] **Step 3:** `parse_element`'i yaz; `missing`'i `killmail-writer`'a taşı, redisq'i ona bağla.
- [ ] **Step 4:** `cargo test -p worker-zkillboard -p worker-redisq -p killmail-writer` → PASS.
- [ ] **Step 5: Commit** `feat(rust): decode a zKillboard page element; share the missing-entity lookup`

### Task 4: Eksik aylar

**Files:**

- Create: `backend-rs/workers/worker-zkillboard/src/months.rs`
- Test: `backend-rs/workers/worker-zkillboard/tests/months.rs` (sqlx test veritabanı, diğer crate'lerin `#[sqlx::test]` deseni)

**Interfaces:**

- Consumes: `MonthStats` (Task 2).
- Produces:
  - `pub struct Ours { pub kills: i64, pub losses: i64 }`
  - `pub async fn our_counts(pool: &PgPool, character_id: i32) -> sqlx::Result<HashMap<(i32, u32), Ours>>` — tek sorgu; `killmail_time`'ın UTC yılı/ayı; oyuncu attacker'ı olmayan (yalnızca NPC) killmail'ler hariç, kapsüller dahil, `types` join'i yok; kill = karakter attacker ve victim değil (killmail başına bir), kayıp = victim karakter.
  - `pub fn missing_months(stats: &[MonthStats], ours: &HashMap<(i32, u32), Ours>) -> Vec<(i32, u32)>` — bizdeki kill < `ships_destroyed` ya da kayıp < `ships_lost`; yeniden eskiye.

- [ ] **Step 1: Failing tests:**
  - `missing_months_rule`: stats `[(2015,3,4,2),(2016,1,1,0),(2026,7,15,15)]`, ours `{(2015,3):(4,2),(2016,1):(0,0),(2026,7):(15,14)}` → `[(2026,7),(2016,1)]`.
  - `our_counts_excludes_npc_only` (DB): yalnızca NPC'lerin vurduğu kayıp sayılmaz (kural yalnızca kayıpları etkiler: bir kill'de karakter zaten oyuncu attacker'dır); oyuncu attacker'lı kapsül kaybı sayılır; aynı killmail'de iki attacker satırı bir kill.
  - `our_counts_counts_unknown_ship_type` (DB): victim `ship_type_id` `types`'ta yok → yine sayılır.
- [ ] **Step 2:** `cargo test -p worker-zkillboard --test months` → FAIL.
- [ ] **Step 3:** Uygula.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5: Commit** `feat(rust): find a character's months missing against zKillboard stats`

### Task 5: Bir sayfayı kaydetmek

**Files:**

- Create: `backend-rs/workers/worker-zkillboard/src/page.rs`
- Test: `backend-rs/workers/worker-zkillboard/tests/page.rs` (DB + sahte `Publisher`)

**Interfaces:**

- Consumes: `Element`, `parse_element` (Task 3), `killmail_writer::{save, Saved, missing::missing}`, `killmail_refs::{record, Ref}`, `runner::Publisher`.
- Produces:
  - `pub const REF_SOURCE: &str = "zkillboard";`
  - `pub struct PageTally { pub saved: u64, pub stored: u64, pub deferred: u64, pub invalid: u64, pub queued_entities: u64 }`
  - `pub async fn save_page(pool: &PgPool, publisher: &dyn Publisher, elements: &[serde_json::Value], now: NaiveDateTime) -> anyhow::Result<PageTally>`
  - Sıra: çöz → sayfadaki ID'lerden `killmails`'te olanları tek sorguyla düş (sayfa içi tekrarlar da düşer) → her `Killmail` için `save`; `Err` ise ref'e → `Ref`'ler ve `save` hatası verenler tek `record` çağrısıyla → yazılanların eksik varlıkları birleştirilip tekilleştirilir ve `esi_{alliance,corporation,character,type}_info_queue`'ya `EntityMessage` (source `worker-zkillboard`) olarak yayınlanır. `record` hatası `Err`.

- [ ] **Step 1: Failing tests:**
  - `saves_new_skips_stored`: 3 eleman, biri `killmails`'te var → `saved:2, stored:1`; `killmail_refs`'e satır yok; publisher `NEW_KILLMAIL`/Discord kuyruğuna hiçbir şey almaz.
  - `duplicate_in_page_saved_once`: aynı eleman iki kez → `saved:1, stored:1`.
  - `bad_detail_goes_to_refs`: `attackers: []` → `killmail_refs`'te `source='zkillboard'` satırı, `deferred:1`.
  - `unknown_entities_queued_once`: iki killmail aynı bilinmeyen kurumu anar → `esi_corporation_info_queue`'ya tek mesaj.
  - `invalid_element_counted`: hash'siz eleman → `invalid:1`, başka hiçbir şey.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** Uygula.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5: Commit** `feat(rust): save a zKillboard page through the killmail writer`

### Task 6: Worker, ikili ve script

**Files:**

- Create: `backend-rs/workers/worker-zkillboard/src/import.rs` (kilit, bütçe, ay gezinmesi, doğrulama), `src/message.rs`, `src/main.rs`
- Modify: `backend/package.json` (`worker:zkillboard:rs`, diğer `:rs` script'leriyle aynı biçim)
- Test: `backend-rs/workers/worker-zkillboard/tests/import.rs` (wiremock + DB + Redis; Redis yoksa atlanır)

**Interfaces:**

- Consumes: Task 1–5.
- Produces:
  - `message::parse(body: &[u8]) -> Result<EntityQueueMessage, serde_json::Error>` — `characterId` ya da `entityId` → `entity_id`; `userId`, `characterName`, `queuedAt` yok sayılır. `Worker::parse_message` bunu döndürür.
  - `pub struct ZkillboardWorker { pub pool: PgPool, pub client: ZkillClient, pub redis: Option<ConnectionManager>, pub budget: Duration }` — `impl runner::Worker`: `QUEUE_NAME = "zkillboard_character_queue"`, `ENTITY = "character"`.
  - `pub enum Imported { Locked, NoHistory, Done { months: usize, tally: PageTally, short: Vec<(i32, u32)> }, OutOfBudget { months: usize } }`
  - `pub async fn import_character(w: &ZkillboardWorker, character_id: i32, ctx: &Context<'_>, started: Instant) -> anyhow::Result<Imported>`
  - Akış: `characterId ≤ 0` → `NoHistory`. Kilit al (yoksa `Locked`). `stats` → `our_counts` → `missing_months` → `zkillboard:walked:` işaretli olanları çıkar. Her ay: `Slice::All` sayfa 1…; `[]` ya da < 200 → ay bitti; 100 tam sayfa → `Kills` ve `Losses` ile baştan, onlar da 100 doluysa `warn!`. Her sayfadan sonra kilidi yenile; bütçe dolduysa ay bitmeden dur, `EntityMessage::new(character_id, "worker-zkillboard")`'ı priority 1 ile yeniden yayınla → `OutOfBudget`. Biten ay işaretlenir. Sonda gezilen aylar için `our_counts` yeniden, tutmayanlar `short`'ta ve `warn!` satırında (`ay | zkill kill/kayıp | bizde kill/kayıp`). Kilit her yolda kendi token'ıyla bırakılır.
  - `main.rs`: `runner::run`; `Spacer`'a `REDIS_URL`'den `ConnectionManager` (bağlanamazsa `None` ve uyarı), `budget = 20 dk`.
  - Redis `None` ya da bir Redis çağrısı hata verirse: kilit alınmış sayılır, işaretler okunmaz ve yazılmaz (bütün eksik aylar gezilir), uyarı logu. Aktarım Redis yüzünden durmaz; yalnızca tekrar gezinme koruması kaybolur.

- [ ] **Step 1: Failing tests** (`tests/import.rs`, sahte zKillboard):
  - `walks_only_missing_months_newest_first`: stats iki ay, biri bizde tam → yalnızca diğerinin sayfaları istenir; ay `walked` işaretlenir.
  - `stops_on_empty_page_after_full_one`: 200'lük bir sayfa, sonra `[]` → 2 istek, 3. yok.
  - `full_hundred_pages_split_by_kills_and_losses`: `page/100/` dahil 100 tam sayfa → `kills/` ve `losses/` yolları istenir.
  - `no_months_is_no_history`: stats `{}` → `NoHistory`, sayfa isteği yok.
  - `second_message_is_locked`: kilit önceden alınmış → `Locked`, hiç istek yok.
  - `out_of_budget_republishes`: `budget = 0` → ilk sayfadan sonra `OutOfBudget`, publisher'a `zkillboard_character_queue` için bir `EntityMessage{entity_id}` priority 1, ay işaretlenmemiş.
  - `walked_month_skipped`: ay eksik ama `zkillboard:walked:` işaretli → istek yok.
  - `message_parse`: `{"userId":null,"characterId":365974960,"characterName":"x","queuedAt":"…"}` ve `{"entityId":365974960}` → 365974960; `{"userId":1}` → hata.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** Uygula, `main.rs` ve script'i ekle.
- [ ] **Step 4:** `backend-rs/` içinde `cargo clippy --all-targets -- -D warnings && cargo test` (CI'daki Rust adımlarıyla aynı; CI'da Postgres ve Redis var) → PASS.
- [ ] **Step 5: Commit** `feat(rust): worker-zkillboard imports a character's missing months`

### Task 7: Node worker'ı aynı davranışa

**Files:**

- Modify: `backend/src/services/zkillboard.ts` (yeni `ZkillClient` işlevleri; `getCharacterKillmailsFromZKill` ve `getCorporationKillmailsFromZKill` olduğu gibi kalır, `sync:character` onları kullanır)
- Create: `backend/src/services/zkillboard/spacer.ts`, `backend/src/services/zkillboard/history-import.ts`
- Modify: `backend/src/workers/worker-zkillboard-sync.ts`, `backend/src/services/killmail-refs.ts:13` (`'zkillboard'`), `backend/src/services/killmail-writer.ts` (dokunulmaz; `saveKillmail(detail, hash, { publish: false })` kullanılır)
- Modify: kök `CLAUDE.md` "zKillboard sync" bölümü (artık `MAX_PAGES = 100` tek sayfalama değil; ay ay, istatistikle)
- Test: `backend/src/services/zkillboard/spacer.spec.ts`, `history-import.spec.ts`, `backend/src/services/zkillboard.spec.ts`

**Interfaces:**

- Produces (TypeScript, Rust ile aynı kurallar ve sabitler):
  - `getCharacterStats(characterId: number): Promise<MonthStats[]>`, `getCharacterMonthPage(characterId, year, month, slice: 'all' | 'kills' | 'losses', page): Promise<unknown[]>` — 403/429/`blocked.json` 302 → `{ response: { status: 429 } }` biçimli hata (`worker-error.ts:79` bunu kısıtlama sayar).
  - `waitForZkillSlot(): Promise<void>` — aynı Redis anahtarı, aynı yerel geri dönüş.
  - `importCharacterHistory(characterId: number, startedAt: number): Promise<ImportResult>` — Rust `Imported` ile aynı dört sonuç; mesaj yeniden yayını `{ entityId, queuedAt, source: 'worker-zkillboard' }`, priority 1.
  - Worker mesajı `characterId ?? entityId` okur; `users`'a bakmaz.

- [ ] **Step 1: Failing tests** — Task 2, 4 (yalnızca `missingMonths` saf kural), 5 ve 6'daki testlerin TypeScript karşılıkları, `fetch` ve Prisma/Redis mock'lu (`leaderboard/queries.spec.ts` deseni); `@config/config` mock'lanır (`date-counts.spec.ts` gibi).
- [ ] **Step 2:** `yarn workspace backend vitest run src/services/zkillboard` → FAIL.
- [ ] **Step 3:** Uygula; eski token kontrolü ve `publishKillmailDetails` kullanımı worker'dan çıkar.
- [ ] **Step 4:** `yarn workspace backend test && yarn workspace backend build` → PASS.
- [ ] **Step 5: Commit** `fix(zkillboard): Node worker imports missing months with the same rules`

### Task 8: Girişte tetikleme

**Files:**

- Create: `backend/src/services/zkillboard/queue-history-on-login.ts`
- Modify: `backend/src/handlers/auth-callback.handler.ts:110` (yanına çağrı)
- Test: `backend/src/services/zkillboard/queue-history-on-login.spec.ts`, `backend/src/handlers/auth-callback.handler.spec.ts`

**Interfaces:**

- Produces: `queueHistoryImportOnLogin(user: { id: number; character_id: number; character_name: string }): Promise<void>` — `zkillboard_character_queue`'ya `{userId, characterId, characterName, queuedAt}`, `persistent: true`, `priority: 1`; asla fırlatmaz (`queueOwnCharacterIfMissing` gibi).

- [ ] **Step 1: Failing tests:** yayın gövdesi ve seçenekleri; kanal hatasında fırlatmaz ve loglar; `auth-callback` başarılı girişte bir kez çağırır, yayın hatası girişi bozmaz.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** Uygula.
- [ ] **Step 4:** `yarn workspace backend test && yarn workspace backend build` → PASS; `npx prettier --check` değişen dosyalarda.
- [ ] **Step 5: Commit** `feat(auth): queue the zKillboard history import on login`

### Task 9: Gerçek bir karakterle doğrulama

- [ ] **Step 1:** `yarn workspace backend` dizininden `yarn worker:zkillboard:rs` çalıştır, ayrı terminalde `yarn queue:character 365974960`.
- [ ] **Step 2:** Log: istatistik isteği, eksik ayların listesi, sayfalar arası ≥ 10 sn, sonda doğrulama satırı. Beklenen: bütün aylar ya tutuyor ya da `short` satırında gerekçesiyle.
- [ ] **Step 3:** psql: General XAN'ın NPC-only hariç (kapsül dahil) ay ay kill/kayıp sayıları zKillboard istatistiğiyle; `killmail_refs WHERE source='zkillboard'` sayısı; hiçbir killmail'in `attackers` sayısı `attacker_count`'tan farklı değil.
- [ ] **Step 4:** Worker'ı aktarım sürerken durdurup yeniden başlat; kaldığı yerden devam ettiğini (bitmiş aylar istenmiyor) logda gör.
