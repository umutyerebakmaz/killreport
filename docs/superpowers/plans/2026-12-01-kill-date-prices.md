# Kill tarihindeki fiyatlar — uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Hedef:** Her killmail'in değeri, EVE Ref Jita geçmişinden kill tarihinin
fiyatıyla hesaplansın; killmail sayfasındaki satırlar aynı fiyatı göstersin.

**Mimari:** Kural ve "hangi (gün, eşya) gerekli" sorusu iki PostgreSQL
fonksiyonunda yaşar (`kill_date_prices`, `market_history_needs`). Rust
`queue-market-history` eksik günleri kuyruğa koyar, `worker-market-history`
EVE Ref dosyasını indirip `market_history`'ye yazar. Değeri yazan her yol
(Rust/Node writer ve backfill) `kill_date_prices`'ı çağırır ve
`killmails.values_settled`'ı yazar; `queue-backfill-values --unsettled`
kesinleşmemişleri yeniden hesaplatır.

**Teknoloji:** Rust (sqlx, lapin, reqwest, `bzip2` 0.6 — varsayılan özelliği
saf Rust `libbz2-rs-sys`), PostgreSQL SQL fonksiyonları, Prisma, GraphQL Yoga,
Next.js.

**Spec:** `docs/superpowers/specs/2026-12-01-kill-date-prices-design.md`

## Genel kısıtlar

- Fiyat kuralı: `fiyat = min(son, medyan)`; `son` = gün `D` veya öncesindeki
  en son `average`, `medyan` = `[D-30, D]` içindeki NULL olmayan
  `average`'ların `percentile_cont(0.5)`'i.
- Pencere 31 satırın tamamı yüklü ve hepsi NULL → `[D-365, D-31]` içindeki en
  son değer; o da yoksa ve aralık tamamen yüklüyse 0.
- Kesinleşmemiş (pencere eksik ya da geri arama eksik) → `market_prices.sell`,
  yoksa 0; `settled = false`.
- `D` = `killmail_time::date` (`killmail_time` saat dilimsiz UTC; oturum saat
  dilimine bakılmaz).
- Kapsül (grup 29) gövdesi **10000**, blueprint kopyası (`singleton = 2`,
  kategori adı `blueprint`) **0.01**.
- Jita = `region_id = 10000002`; yalnızca `average` sütunu.
- URL: `https://data.everef.net/market-history/{yyyy}/market-history-{yyyy-mm-dd}.csv.bz2`.
- Kuyruk `everef_market_history_queue`, mesaj `{"entityId": YYYYMMDD, "queuedAt", "source"}`
  (gün sekiz haneli tam sayı olarak; runner mesaj şekli değişmez).
- 404: `D >= bugün(UTC) - 3` → hiçbir şey yazılmaz; daha eski → gereken
  eşyalar için NULL satırları.
- `prisma migrate dev` yasak; migration `backend/prisma/CLAUDE.md`
  prosedürüyle, `database` agent'ıyla.
- Commit mesajları İngilizce, Claude imzası yok. Yalnızca Yarn.
- systemd unit'leri bu planın kapsamı dışında: üretimdeki tüm unit'ler hâlâ
  Node script'lerini çalıştırıyor; Rust işlerinin unit'lere geçişi ayrı iş.
  Günlük zincir `package.json` script'i olarak tanımlanır.

## Dikkat edilecekler (review focus)

1. **Gün sınırı:** `2025-03-10T23:59:59` kill'i 10 Mart'ın fiyatını, `2025-03-11T00:00:00` 11 Mart'ınkini alır → Task 4 (writer) ve Task 5 (Node, UTC gün) testleri.
2. **Belirlenimcilik:** kesinleşmiş bir kill, `market_prices.sell` değişse de aynı değeri alır → Task 1 ve Task 4 testleri.
3. **`types`'ta olmayan eşya** yine fiyatlanır (`market_history`'de FK yok) → Task 4 testi.
4. **Son günlerin 404'ü** satır yazmaz, eski günün 404'ü NULL yazar ve gün bir daha kuyruğa girmez → Task 3 testi.
5. **CSV sütun sırası** sabit varsayılmaz; başlık adına göre okunur, başka bölge satırları atlanır → Task 3 testi.

---

### Task 1: Şema, migration'lar ve `kill_date_prices`

**Files:**

- Create: `backend/prisma/schema/marketHistory.prisma`
- Modify: `backend/prisma/schema/killmail.prisma` (yeni sütun + indeks)
- Create: `backend/prisma/migrations/<ts>_market_history/migration.sql` (Prisma diff çıktısı)
- Create: `backend/prisma/migrations/<ts+1>_kill_date_prices/migration.sql` (el yazımı, yalnızca fonksiyonlar)
- Create: `backend-rs/crates/killmail-value/tests/fixtures/market_history.sql`
- Create: `backend-rs/crates/killmail-value/tests/kill_date_prices.rs`

**Interfaces:**

- Produces:
  - Tablo `market_history(type_id int, date date, average double precision NULL, PRIMARY KEY (type_id, date))`, FK yok.
  - `killmails.values_settled boolean NOT NULL DEFAULT false`, `@@index([values_settled])`.
  - `kill_date_prices(p_type_ids int[], p_kill_date date) RETURNS TABLE (type_id int, price double precision, settled boolean)` — girdi dizisindeki her benzersiz ID için tam bir satır, `STABLE`.
  - Fonksiyon migration dosyası Rust testlerinde `include_str!` ile yüklenir (tek kaynak).

- [ ] **Step 1: Prisma modelleri**

`MarketHistory` modeli (`@@id([type_id, date])`, `date DateTime @db.Date`,
`average Float?`, `@@map("market_history")`); `Killmail`'e
`values_settled Boolean @default(false)` ve `@@index([values_settled])`.

- [ ] **Step 2: Migration A — `database` agent'ı, prosedürle**

Satır sayıları önce/sonra kaydedilir; diff'te beş korumalı tablonun
`DROP`'u silinir; `npx prisma migrate deploy` + `npx prisma generate`.
Beklenen: `migrate deploy` "applied", satır sayıları düşmemiş.

- [ ] **Step 3: Başarısız testleri yaz** (`kill_date_prices.rs`)

Fixture'lar: `market_history` tablosu (fixture SQL) +
`sqlx::raw_sql(include_str!("../../../../backend/prisma/migrations/<ts+1>_kill_date_prices/migration.sql"))`

- `market_prices` (mevcut fixture'ı kopyala). Yardımcı:
  `fill(type, from, to, average: Option<f64>)` gün aralığına satır yazar.

```rust
// D = 2025-03-10, tip 34
window_complete_uses_min_of_last_and_median   // 31 gün 10.0, D günü 4.0 → price 4.0, settled
median_beats_a_spiked_last_day                // 31 gün 10.0, D günü 50.0 → price 10.0, settled
last_is_the_newest_non_null_on_or_before      // D NULL, D-1 7.0, kalan 10.0 → min(7, 10) = 7.0, settled
all_null_window_looks_back                    // pencere NULL, D-31..D-365 yüklü, D-40 = 3.0 → 3.0, settled
all_null_window_and_year_is_zero              // D-365..D tamamı NULL → 0.0, settled
lookback_gap_is_unsettled                     // pencere NULL, D-40 = 3.0, D-35 satırı yok → settled false, price = market_prices.sell
incomplete_window_falls_back_to_sell          // D satırı yok, sell 99.0 → (99.0, false)
no_row_and_no_sell_is_zero_unsettled          // → (0.0, false)
settled_price_ignores_market_prices           // 31 gün 10.0; sell 5.0 iken ve 500.0 iken aynı 10.0
one_row_per_distinct_input_id                 // [34, 34, 35] → 2 satır
```

- [ ] **Step 4: Testlerin başarısız olduğunu gör**

Run: `cd backend-rs && cargo test -p killmail-value --test kill_date_prices`
Expected: FAIL (`function kill_date_prices does not exist`).

- [ ] **Step 5: Migration B — `kill_date_prices`'ı yaz**

`LANGUAGE sql STABLE`; tek sorgu; `unnest(p_type_ids)` DISTINCT, her ID için
pencere sayımı (`count(*)` = 31 tam), NULL olmayan son değer, medyan, geri
arama (yalnızca pencere tam ve tamamen NULL iken). Geri aramada bulunan
değer `settled` sayılır ancak bulunduğu günden `D-31`'e kadar her gün
yüklüyse; bulunamadıysa `[D-365, D-31]` 335 günün tamamı yüklüyse. Migration'ı
`npx prisma migrate deploy` ile uygula.

- [ ] **Step 6: Testler geçer**

Run: `cd backend-rs && cargo test -p killmail-value --test kill_date_prices`
Expected: 10 passed.

- [ ] **Step 7: Commit** — `feat(db): market_history table, killmails.values_settled and kill_date_prices`

---

### Task 2: `market_history_needs` ve `queue-market-history`

**Files:**

- Create: `backend/prisma/migrations/<ts+2>_market_history_needs/migration.sql` (el yazımı; testler Task 1'inkiyle birlikte `include_str!` ile yükler)
- Create: `backend-rs/queues/queue-market-history/{Cargo.toml,src/lib.rs,src/main.rs,tests/needs.rs,tests/fixtures/*.sql}`
- Modify: `backend/package.json` — `"queue:market-history:rs": "cargo run --release --manifest-path ../backend-rs/Cargo.toml -p queue-market-history"`

**Interfaces:**

- Consumes: Task 1 tablo ve migration dosyası.
- Produces:
  - `market_history_needs(p_day date DEFAULT NULL) RETURNS TABLE (day date, type_id int)`: yalnızca `values_settled = false` kill'lerden; her (kill × gemi/eşya tipi) için `[D-30, D]` içinde satırı olmayan günler; pencere tam ve tamamen NULL ise `[D-365, D-31]`'deki satırı olmayan günlerden en yeni 30'u. `day >= current_date` (UTC) elenir. `p_day` verilince yalnızca o gün.
  - `queue_market_history::QUEUE_NAME = "everef_market_history_queue"`, `SOURCE = "queue-market-history"`.
  - `pub fn day_id(d: NaiveDate) -> i32` (YYYYMMDD), `pub fn parse_day_id(id: i32) -> Option<NaiveDate>`.
  - `pub async fn needed_days(pool: &PgPool) -> sqlx::Result<Vec<NaiveDate>>` (artan sıra).

- [ ] **Step 1: Başarısız testler** (`tests/needs.rs`, kill/victim/item yardımcıları `queue-prices/tests/ids.rs` kalıbında)

```rust
unsettled_kill_needs_its_31_days              // 1 kill, D = 2025-03-10, gemi 587 → 31 gün, tip 587
settled_kill_needs_nothing
loaded_days_are_not_needed                     // D-5 satırı (NULL bile) varken 30 gün
all_null_window_asks_next_30_lookback_days    // pencere 31 NULL → D-60..D-31
lookback_stops_once_a_value_is_found
today_is_never_needed                          // killmail_time = now() → bugün yok, D-30..D-1 var
day_filter_returns_only_that_day               // market_history_needs('2025-03-01')
day_id_round_trips                             // 2025-03-10 ↔ 20250310; 20251340 → None
```

- [ ] **Step 2: FAIL gör** — `cargo test -p queue-market-history` → fonksiyon yok / crate derlenmiyor.
- [ ] **Step 3: Fonksiyonu ve crate'i yaz.** `main.rs` `queue-prices/src/main.rs` kalıbında: `needed_days` → `publish_entities(…, &ids, …)` (confirmed), `declare_worker_queue`. Boşsa "✅ no days to load".
- [ ] **Step 4: PASS gör** — `cargo test -p queue-market-history` → 8 passed.
- [ ] **Step 5: Commit** — `feat(rust): queue-market-history`

---

### Task 3: `worker-market-history`

**Files:**

- Create: `backend-rs/workers/worker-market-history/{Cargo.toml,src/lib.rs,src/main.rs,src/everef.rs,tests/parse.rs,tests/handle.rs,tests/fixtures/*}`
- Modify: `backend-rs/Cargo.toml` (`bzip2 = "0.6"` workspace dependency)
- Modify: `backend/package.json` — `"worker:market-history:rs": "cargo run --release --manifest-path ../backend-rs/Cargo.toml -p worker-market-history"`

**Interfaces:**

- Consumes: `market_history_needs(day)` (Task 2); `queue_market_history::{QUEUE_NAME, parse_day_id}` — worker, `queue-market-history` lib crate'ine normal bağımlılık olarak dayanır (tek tanım).
- Produces:
  - `everef::url(day: NaiveDate) -> String`.
  - `everef::jita_averages(bz2: &[u8]) -> anyhow::Result<HashMap<i32, f64>>` — başlıktan `average`, `region_id`, `type_id` sütun indeksleri; `region_id == 10000002` satırları.
  - `MarketHistoryWorker { pool, http: reqwest::Client, base_url: String, today: fn() -> NaiveDate }`, `QUEUE_NAME = "everef_market_history_queue"`, `CONSUMER_TAG = "worker-market-history-rs"`.
  - `pub async fn load_day(pool, http, base_url, day, today) -> anyhow::Result<Loaded>`; `enum Loaded { Written { priced: u64, empty: u64 }, NotYetPublished, Missing { empty: u64 } }`.

- [ ] **Step 1: Başarısız testler**

`parse.rs` (fixture: elle yazılmış küçük CSV, testte `bzip2::write::BzEncoder` ile sıkıştırılır):

```rust
reads_only_jita_rows                  // 10000001 ve 10000002 satırları → yalnızca Jita
columns_are_found_by_header_name      // sütun sırası değişik başlık → aynı sonuç
empty_average_is_skipped
```

`handle.rs` (wiremock + sqlx::test, Task 1/2 migration'ları include_str):

```rust
writes_average_and_null_for_needed_types   // gerekli 34, 35; dosyada yalnız 34 → (34, 4.5), (35, NULL)
ignores_types_nobody_needs                 // dosyada 36 var, gerekmiyor → satır yok
recent_404_writes_nothing                  // day = today-2, 404 → NotYetPublished, 0 satır
old_404_writes_nulls                       // day = today-10, 404 → Missing{empty: 2}, iki NULL satırı
rerun_is_a_no_op                           // aynı gün iki kez → satır sayısı değişmez (ON CONFLICT DO NOTHING)
sends_user_agent                           // wiremock header eşleşmesi: "Killreport - github.com/umutyerebakmaz/killreport"
```

- [ ] **Step 2: FAIL gör** — `cargo test -p worker-market-history`.
- [ ] **Step 3: Uygula.** İndirme `reqwest` (`worker-zkillboard/src/zkill.rs:83` kalıbında `User-Agent`); 200 dışı ve 404 dışı durum `anyhow` hatası → runner'ın ortak hata yolu. Yazma tek `INSERT … SELECT unnest($1::int[]), $2::date, unnest($3::float8[]) ON CONFLICT DO NOTHING`. `handle` → `Outcome::Saved{queued: 0}` (`" 2025-03-10: 812 priced, 14 empty"`), `NotYetPublished` → `Outcome::Unchanged`.
- [ ] **Step 4: PASS + saf Rust kontrolü**

Run: `cargo test -p worker-market-history` → 9 passed.
Run: `cargo tree -p worker-market-history -i bzip2-sys` → "did not match any packages" (C kütüphanesi yok; musl derlemesi bozulmaz).

- [ ] **Step 5: Commit** — `feat(rust): worker-market-history reads EVE Ref daily Jita averages`

---

### Task 4: Rust değer hesabı kill tarihine geçer

**Files:**

- Modify: `backend-rs/crates/killmail-value/src/lib.rs`, `tests/type_info.rs`, `tests/compute.rs`
- Modify: `backend-rs/crates/killmail-writer/src/lib.rs:79-99`, `tests/save.rs`
- Modify: `backend-rs/workers/worker-backfill-values/src/lib.rs:53-130` ve testleri
- Modify: `backend-rs/queues/queue-backfill-values/src/lib.rs` (+ testleri, `main.rs` log)

**Interfaces:**

- Consumes: `kill_date_prices` (Task 1).
- Produces:
  - `TypeInfo { price: f64, settled: bool, group_id: Option<i32>, is_blueprint: bool }` (`sell` alanı `price` olur).
  - `type_info(executor, type_ids: &[i32], kill_date: NaiveDate)` — `kill_date_prices($1, $2)` LEFT JOIN types/groups/categories; `types`'ta olmayan tip de satır alır (`group_id: None`).
  - `Values { total, destroyed, dropped, settled: bool }`; `settled` = gemi ve tüm eşyaların `settled`'ı (haritada olmayan tip → false).
  - `CAPSULE_VALUE = 10000.0`.
  - `queue_backfill_values::Args { …, unsettled: bool }`, bayrak `--unsettled`.

- [ ] **Step 1: Başarısız testler**

```rust
// compute.rs
capsule_hull_is_ten_thousand
settled_only_when_every_type_is_settled
// type_info.rs
type_info_prices_at_the_kill_date            // aynı tip, 2025-03-10 ve 2025-06-10 için farklı fiyat
type_missing_from_types_is_still_priced
// worker-backfill-values
backfill_writes_values_settled
settled_kill_is_stable_when_market_prices_change   // review focus 2
zero_but_settled_marks_settled_without_touching_values
// writer save.rs
written_killmail_carries_values_settled
killmail_at_23_59_59_uses_that_day   // 2025-03-10T23:59:59 → 10 Mart, 2025-03-11T00:00:00 → 11 Mart
// queue-backfill-values
unsettled_flag_queues_only_unsettled_kills
parse_args_accepts_unsettled
```

- [ ] **Step 2: FAIL gör** — `cargo test -p killmail-value -p killmail-writer -p worker-backfill-values -p queue-backfill-values`.
- [ ] **Step 3: Uygula.** Writer ve backfill `detail.killmail_time` / `killmails.killmail_time`'ın `date()`'ini geçirir; `INSERT`/`UPDATE killmails` `values_settled`'ı da yazar. Backfill `Zero` durumunda settled ise yalnızca `values_settled = true` yazar. Kuyrukta `FILTER`'a `AND (NOT $4 OR NOT k.values_settled)`.
- [ ] **Step 4: PASS gör** — aynı komut; ardından `cargo clippy --workspace --all-targets -- -D warnings` temiz.
- [ ] **Step 5: Commit** — `feat(rust): value killmails at kill-date prices and record values_settled`

---

### Task 5: Node değer hesabı aynı kurala geçer

**Files:**

- Create: `backend/src/utils/unit-price.ts`, `backend/src/utils/unit-price.spec.ts`
- Modify: `backend/src/helpers/calculate-killmail-values.ts` (+ spec); `calculateKillmailValuesBatch` silinir (yalnızca testlerde kullanılıyor)
- Modify: `backend/src/services/killmail-writer.ts:56-75` (+ spec)
- Modify: `backend/src/workers/worker-backfill-values.ts` (+ spec), `backend/src/queues/queue-backfill-values.ts` (+ spec)

**Interfaces:**

- Consumes: `kill_date_prices` (Task 1), `values_settled` (Task 1).
- Produces:
  - `utils/unit-price.ts`: `CAPSULE_VALUE = 10000`, `BPC_VALUE = 0.01`, `hullUnitPrice(info: PriceInfo): number`, `itemUnitPrice(info: PriceInfo, singleton: number | null): number`, `type PriceInfo = { price: number; groupId: number | null; isBlueprint: boolean }`. Saf fonksiyonlar; Task 6 de kullanır.
  - `calculateKillmailValues(data: { killmailTime: Date | string; victim; items? }): Promise<{ totalValue; destroyedValue; droppedValue; settled: boolean }>` — fiyatlar `prismaWorker.$queryRaw` ile `kill_date_prices(${ids}::int[], ${day}::date)`, gün `new Date(killmailTime).toISOString().slice(0, 10)` (UTC).
  - `queue-backfill-values` bayrağı `--unsettled`.

- [ ] **Step 1: Başarısız testler** — `unit-price.spec.ts` (kapsül grup 29 → 10000, Genolution grubu da 29; BPC singleton 2 → 0.01; BPO singleton 1 → fiyat); `calculate-killmail-values.spec.ts` mock `$queryRaw`'ın `kill_date_prices` ve UTC günle çağrıldığını (`2025-03-10T23:59:59Z` → `2025-03-10`), `settled`'ın birleşimini doğrular; writer ve backfill spec'leri `values_settled`'ın yazıldığını; queue spec `--unsettled` filtresini.
- [ ] **Step 2: FAIL gör** — `yarn workspace backend test src/utils/unit-price.spec.ts src/helpers/calculate-killmail-values.spec.ts src/services/killmail-writer.spec.ts src/workers/worker-backfill-values.spec.ts src/queues/queue-backfill-values.spec.ts`.
- [ ] **Step 3: Uygula.**
- [ ] **Step 4: PASS gör** — aynı komut; `yarn workspace backend build` temiz.
- [ ] **Step 5: Commit** — `feat(backend): Node killmail values follow kill-date prices`

---

### Task 6: Killmail sayfası kill tarihinin fiyatını gösterir

**Files:**

- Modify: `backend/src/schemas/Killmail.graphql` (`KillmailItem.unitPrice: Float!`, `FittingModule.unitPrice: Float!`), `backend/src/schemas/Victim.graphql` (`shipUnitPrice: Float!`)
- Create: `backend/src/services/killmail/unit-prices.service.ts` (+ spec)
- Modify: `backend/src/services/dataloaders.ts` (`killmailPrices` loader)
- Modify: `backend/src/resolvers/killmail/fields.ts` (yeni alanlar; `fitting` modüllere `killmailId` ekler; `totalValue`/`destroyedValue`/`droppedValue` yedekleri loader'ı ve `unit-price.ts`'yi kullanır; `CAPSULE_TYPE_ID`/`CAPSULE_VALUE` yerelleri silinir)
- (`victimFields` de `backend/src/resolvers/killmail/fields.ts:809`'da)
- Modify: `frontend/src/graphql/Killmail.graphql`, `frontend/src/components/KillmailSummaryCard/KillmailSummaryCard.tsx:79-103,235`, `FittingItem.tsx:30-38,87-90,195` (+ spec'ler)

**Interfaces:**

- Consumes: `kill_date_prices`, `utils/unit-price.ts` (Task 5).
- Produces:
  - `getKillmailPriceInfo(killmailIds: number[]): Promise<Map<number, Map<number, PriceInfo>>>` — tek sorgu: `killmails` × `LATERAL kill_date_prices(<killmail'in gemi+eşya tipleri>, killmail_time::date)` + types/groups/categories. Önbellek yok (benim kararım: kesinleşmemiş değer gün içinde değişir; sayfa başına tek sorgu).
  - Loader `killmailPrices: DataLoader<number, Map<number, PriceInfo>>`.

- [ ] **Step 1: Başarısız testler** — servis spec (iki kill, aynı tip, farklı gün → farklı fiyat; tek `$queryRaw` çağrısı); resolver spec (`unitPrice` BPC'de 0.01, kapsül gövdesinde 10000); frontend spec'leri `jitaPrice` yerine `unitPrice` gösterildiğini doğrular.
- [ ] **Step 2: FAIL gör** — ilgili spec'ler.
- [ ] **Step 3: Uygula**, sonra `yarn workspace backend codegen`, `yarn workspace frontend codegen`.
- [ ] **Step 4: Doğrula** — `yarn workspace backend test`, `yarn workspace backend build`, `yarn workspace frontend test`, `yarn workspace frontend lint` (sayı `main` ile aynı, değişen dosya listede yok), `yarn workspace frontend build`.
- [ ] **Step 5: Veri doğrulama** — backend açıkken bir killmail için `query { killmail(id: …) { totalValue victim { shipUnitPrice } items { unitPrice quantityDropped quantityDestroyed } } }`; kesinleşmiş bir kill'de `shipUnitPrice + Σ unitPrice × adet` = `totalValue` (±0.01).
- [ ] **Step 6: Commit** — `feat(killmail): show kill-date unit prices on the killmail page`

---

### Task 7: Zincir script'i ve belgeler

**Files:**

- Modify: `backend/package.json` — `"prices:kill-date:rs": "yarn queue:market-history:rs && yarn queue:backfill-values:rs --unsettled"` (worker'lar ayrı terminalde çalışır)
- Modify: `CLAUDE.md` (kuyruk önekleri: `everef_*`; _Workers and queues_'a kill tarihli fiyat paragrafı, `market_history` ve `values_settled`)
- Create: `backend/docs/workers/market-history.md` (ilk yükleme sırası: worker'lar açık, `queue:market-history:rs` boşalana kadar tekrar — geri arama dilimleri için —, sonra `queue:backfill-values:rs`; günlük: `prices:kill-date:rs`)
- Modify: `backend-rs/crates/killmail-value/src/lib.rs` modül yorumu (yeni kural, spec yolu)

- [ ] **Step 1: Yaz.**
- [ ] **Step 2: Link ve biçim kontrolü** — CLAUDE.md'deki `grep … '\]\([^)#][^)]*\)'` komutu yeni linklerin çözüldüğünü gösterir; `npx prettier --check` değişen dosyalarda temiz.
- [ ] **Step 3: Commit** — `docs: kill-date prices runbook and queue prefix`
