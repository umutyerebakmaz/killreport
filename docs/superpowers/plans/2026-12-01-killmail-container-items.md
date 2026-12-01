# Killmail konteyner içerikleri — uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ESI'nin iç içe verdiği konteyner ve hangar gemisi içeriklerini
`killmail_items`'a konteynerine bağlı yazmak, değere katmak, sayfada
konteynerin altında göstermek ve eski kayıtları onarmak.

**Architecture:** `killmail_items.parent_item_id` öz-referansı. İki yazıcı
(Rust `crates/killmail-writer`, Node `services/killmail-writer.ts`) iç
seviyeyi yazar ve değere katar. Değer formülü (`killmail-value`, Node
`calculate-killmail-values.ts`, `fields.ts`) düz bir eşya listesi üzerinde
çalıştığı için değişmez; yalnızca içerikler de listeye girer. Fit yalnızca
üst seviye eşyalarla kurulur, içerikler `contents` olarak bağlanır. Onarım,
yeni Rust `queue-killmail-items` / `worker-killmail-items` çifti.

**Tech Stack:** Rust (sqlx, runner, esi), TypeScript (Prisma 7, GraphQL
Yoga, Vitest), Next.js.

**Spec:** `docs/superpowers/specs/2026-12-01-killmail-container-items-design.md`

## Global Constraints

- Satır kaybı yok; `prisma migrate dev` / `reset` yok. Migration
  `backend/prisma/CLAUDE.md` prosedürüyle, `database` ajanıyla.
- Her ESI isteği `esiClient` / Rust `esi` crate'i üzerinden; resolver ESI
  çağırmaz.
- Her `assertQueue` `x-max-priority: 10` ile; yeni kuyruk adı
  `esi_killmail_items_queue`, `queue-names.ts`'e eklenir.
- Bir Rust script'ine bayrak `--` ile verilir (`yarn x:rs -- --flag`).
- Üretilmiş dosyalar elle düzenlenmez; `.graphql` değişince önce backend,
  sonra frontend codegen.
- Commit ve PR İngilizce, Claude imzası yok.
- Tarih/saat UTC bağlanır.

## Review Focus

1. Ship Hangar'daki (flag 90) bir geminin slot flag'li (11–34) içerikleri
   kurbanın high/mid/low slotlarında **görünmemeli** → Görev 5 testi.
2. `item_type_id`'si null olan bir iç eşya atlanmalı, konteyneri yine de
   yazılmalı → Görev 2 ve 4 testleri.
3. Kargoda aynı tipte iki konteyner, farklı içeriklerle: sayfada
   birleştirilmemeli → Görev 6 testi.
4. Onarımda ESI 404/422: killmail'in satırlarına dokunulmamalı → Görev 3
   testi.
5. Onarım aynı killmail'de iki kez çalışınca aynı satırlar ve aynı değerler
   → Görev 3 testi.

---

### Görev 1: Şema ve migration

**Files:**

- Modify: `backend/prisma/schema/killmailItem.prisma`
- Create: `backend/prisma/migrations/<timestamp>_killmail_item_parent/migration.sql`
- Modify: her `killmail_items.sql` fixture'ı (9 adet:
  `backend-rs/{crates/killmail-writer,queues/queue-killmail-types,queues/queue-market-history,queues/queue-prices,workers/worker-backfill-values,workers/worker-killmail-detail,workers/worker-market-history,workers/worker-redisq,workers/worker-zkillboard}/tests/fixtures/killmail_items.sql`)

**Interfaces:**

- Produces: `killmail_items.parent_item_id BIGINT NULL REFERENCES killmail_items(id) ON DELETE CASCADE`,
  indeks `killmail_items_parent_item_id_idx`; Prisma `KillmailItem.parent_item_id BigInt?`,
  ilişki adı `"KillmailItemContents"`, alanlar `parent KillmailItem?` ve `contents KillmailItem[]`.

- [ ] **Adım 1:** Prisma modeline alanı, öz-ilişkiyi (`onDelete: Cascade`)
      ve `@@index([parent_item_id])` ekle. Spec kısmi indeks diyordu; Prisma
      bunu drift sayacağı için düz indeks (benim kararım, satırların çoğu NULL,
      zararsız).
- [ ] **Adım 2:** `database` ajanına ver: satır sayılarını kaydet,
      `migrate diff` ile DDL üret, beş el yazısı tablonun `DROP`'larını ayıkla,
      `migrate deploy` ile uygula.
- [ ] **Adım 3:** Doğrula: `psql "$U" -c "\d killmail_items"` sütunu, FK'yı
      ve indeksi gösterir; `killmail_items` satır sayısı öncekiyle aynı.
- [ ] **Adım 4:** Dokuz fixture'ı her dosyanın başındaki `pg_dump` komutuyla
      yeniden üret. `cd backend-rs && cargo test --workspace` (DATABASE_URL
      ile) geçer.
- [ ] **Adım 5:** `yarn workspace backend prisma generate`, sonra
      `yarn workspace backend build` geçer.
- [ ] **Adım 6: Commit** — `feat(db): killmail_items.parent_item_id for container contents`

### Görev 2: Rust yazıcısı iç içe eşyaları yazar ve değere katar; `replace_items`

**Files:**

- Modify: `backend-rs/crates/killmail-writer/src/detail.rs:55-62`
- Modify: `backend-rs/crates/killmail-writer/src/lib.rs`
- Test: `backend-rs/crates/killmail-writer/tests/save.rs`

**Interfaces:**

- Consumes: Görev 1'in sütunu.
- Produces:
  - `DetailItem.items: Vec<DetailItem>` (`#[serde(default)]`).
  - `pub fn value_items(items: &[DetailItem]) -> Vec<killmail_value::Item>`:
    üst seviye ve içerikler, null tipliler atlanır.
  - `pub async fn write_items(tx: &mut Transaction<'_, Postgres>, killmail_id: i32, items: &[DetailItem]) -> sqlx::Result<usize>`:
    yazar, atlanan null tipli eşya sayısını döner.
  - `pub enum Replaced { Written { items: usize }, NoKillmail }`
  - `pub async fn replace_items(pool: &PgPool, detail: &KillmailDetail, now: NaiveDateTime) -> anyhow::Result<Replaced>`:
    tek transaction'da o killmail'in `killmail_items`'ını siler, `write_items`
    ile yazar, değerleri `value_items` + `type_info` + `compute` ile hesaplar,
    `killmails` (değerler, `values_settled`, `updated_at`) ve
    `killmail_filters.total_value`'yu günceller. Killmail yoksa `NoKillmail`,
    hiçbir şey yazmaz. Kurban, saldırgan, stats tablolarına dokunmaz.

- [ ] **Adım 1: Başarısız testleri yaz** (`save.rs`, mevcut `seed` ve
      fixture'larla):
  - `writes_container_contents_under_their_parent`: detail'e flag 5'te
    bir konteyner (`quantity_destroyed 1`) ve içinde flag 0'da
    `quantity_destroyed 16` bir eşya. Sonra
    `SELECT count(*) FROM killmail_items c JOIN killmail_items p ON p.id = c.parent_item_id WHERE c.killmail_id = $id`
    = 1, içerik satırının flag'i 0, miktarı 16.
  - `contents_count_in_the_value`: içeriğin tipine fiyat ver; `destroyed_value`
    = gövde + konteyner + 16 × içerik fiyatı.
  - `dropped_contents_use_their_own_quantities`: konteyner `destroyed 1`,
    içerik `dropped 4` → içerik `dropped_value`'ya girer.
  - `null_type_child_is_skipped`: içeriklerden biri `item_type_id: null`;
    konteyner ve diğer içerik yazılır, null olan yazılmaz.
  - `replace_items_rewrites_items_and_values`: önce içeriksiz `save`, sonra
    içerikli detail ile `replace_items` → `Written`, içerik satırı var,
    `total_value` arttı, `killmail_filters.total_value` aynı değer; ikinci
    `replace_items` aynı satır sayısı ve aynı değerler.
  - `replace_items_without_killmail`: kayıtsız id → `NoKillmail`, satır yok.
- [ ] **Adım 2:** `cargo test -p killmail-writer` — yeni testler FAIL.
- [ ] **Adım 3:** Uygula. Kimlik eşlemesi `RETURNING` satır sırasına
      güvenmez: içeriği olmayan üst eşyalar bugünkü tek `UNNEST` insert'iyle,
      içeriği olan her üst eşya tek başına `INSERT ... RETURNING id`, ardından
      içerikleri tek `UNNEST` insert'iyle `parent_item_id` ile. İçeriğin kendi
      `items`'ı (ESI'de yok) yok sayılır ve `warn!` loglanır. `save`,
      değer için `value_items(&detail.victim.items)` kullanır.
- [ ] **Adım 4:** `cargo test -p killmail-writer` geçer;
      `cargo clippy -p killmail-writer --all-targets` ve `cargo fmt --check` temiz.
- [ ] **Adım 5:** `cargo test --workspace` geçer (killmail-detail, redisq,
      zkillboard yazıcıyı kullanır).
- [ ] **Adım 6: Commit** — `feat(rust): write and value items nested in containers`

### Görev 3: Rust onarım kuyruğu ve worker'ı

**Files:**

- Create: `backend-rs/queues/queue-killmail-items/{Cargo.toml,src/lib.rs,src/main.rs,tests/candidates.rs,tests/fixtures/*}`
- Create: `backend-rs/workers/worker-killmail-items/{Cargo.toml,src/lib.rs,src/main.rs,tests/handle.rs,tests/fixtures/*}`
- Modify: `backend-rs/Cargo.toml` (workspace members)
- Modify: `backend/src/services/queue-names.ts`, `backend/src/resolvers/worker/helpers.ts`, `backend/package.json`

**Interfaces:**

- Consumes: Görev 2'nin `replace_items`, `Replaced`.
- Produces: `queue_killmail_items::QUEUE_NAME = "esi_killmail_items_queue"`;
  `pub async fn candidates(pool: &PgPool) -> sqlx::Result<Vec<i32>>`;
  scriptler `queue:killmail-items:rs`, `worker:killmail-items:rs`.
  Mesaj biçimi `queue-backfill-values` ile aynı (`mq::KillmailMessage`,
  `{killmailId, queuedAt, source}`), confirmed publish.

- [ ] **Adım 1: Aday listesini doğrula.** Yerel veritabanında üst eşya
      olabilecek tipleri bul: konteyner grupları 12, 340, 448, 649 ve flag
      90/155'teki kategori 6 (gemi). Başka bir grup var mı diye
      `SELECT g.id, g.name, count(*) FROM killmail_items ki JOIN types t ON t.id = ki.item_type_id JOIN item_groups g ON g.id = t.group_id WHERE g.category_id = 2 AND ki.flag IN (5, 90, 155) GROUP BY 1, 2`
      ile bak; bulunanları SQL'e ekle, listeyi `lib.rs`'te yorumla belgele.
- [ ] **Adım 2: Başarısız testleri yaz.**
  - `candidates.rs`: `container_in_cargo_is_a_candidate`,
    `ship_in_ship_hangar_is_a_candidate`,
    `killmail_with_contents_is_not_a_candidate` (bir satırı
    `parent_item_id` dolu), `plain_killmail_is_not_a_candidate`.
  - `handle.rs` (wiremock ESI + gerçek PostgreSQL, `worker-killmail-detail`
    testleri gibi):
    `refetches_and_writes_contents` → `Outcome::Saved`, içerik satırı var;
    `esi_404_leaves_rows_untouched` ve `esi_422_leaves_rows_untouched` →
    satır sayısı ve `total_value` aynı; sonuç, `worker-killmail-detail`in
    404/422 için kullandığı yolla aynı (runner kuralı);
    `unknown_killmail_is_skipped` → `NoKillmail`, `Outcome::Unchanged`;
    `rerun_is_stable` → iki çalıştırma, aynı satırlar ve değer.
- [ ] **Adım 3:** `cargo test -p queue-killmail-items -p worker-killmail-items` — FAIL.
- [ ] **Adım 4:** Uygula. Kuyruk `queue-backfill-values`'un desenini izler
      (keyset sayfalama, confirmed publish). Worker `runner` üzerinde;
      `handle` hash'i `killmails`'ten okur, `/killmails/{id}/{hash}/`'i `esi`
      ile çeker, `replace_items`'ı çağırır. Prefetch runner kuralı.
- [ ] **Adım 5:** Kayıt: kuyruk adı `queue-names.ts`'e,
      `resolvers/worker/helpers.ts`'deki eşlemeye; `package.json`'a iki `:rs`
      script'i (`cargo run --release --manifest-path ../backend-rs/Cargo.toml -p ...`).
- [ ] **Adım 6:** Testler geçer; clippy, fmt temiz;
      `yarn workspace backend test` geçer (kuyruk listesi testleri).
- [ ] **Adım 7: Commit** — `feat(rust): queue and worker to refetch killmails with container items`

### Görev 4: Node yazıcısı

**Files:**

- Modify: `backend/src/services/killmail-writer.ts:56-145`
- Test: `backend/src/services/killmail-writer.spec.ts`

**Interfaces:**

- Consumes: Görev 1'in Prisma alanı; ESI tipi `services/killmail/killmail.service.ts:28-40`
  (iç `items` zaten tipli).
- Produces: davranış Görev 2 ile aynı.

- [ ] **Adım 1: Başarısız testleri yaz**, Görev 2'nin fixture'ıyla ve
      `// Mirrors backend-rs/crates/killmail-writer/tests/save.rs` yorumuyla:
  - `writes container contents with parent_item_id`: konteyner
    `tx.killmailItem.create` ile yazılır, içerikleri
    `createMany` ile `parent_item_id: <create'in döndüğü id>`.
  - `passes contents to calculateKillmailValues`: değer hesabına giden
    `items` içerikleri de içerir.
  - `skips a null-type child`.
- [ ] **Adım 2:** `yarn workspace backend vitest run src/services/killmail-writer.spec.ts` — FAIL.
- [ ] **Adım 3:** Uygula: içeriksiz üst eşyalar bugünkü `createMany`;
      içerikli her üst eşya `create` (id döner), içerikleri `createMany`.
      `calculateKillmailValues`'a üst seviye + içerikler düz liste olarak.
- [ ] **Adım 4:** Test geçer; `yarn workspace backend build` geçer.
- [ ] **Adım 5: Commit** — `feat(backend): Node writer stores and values container contents`

### Görev 5: GraphQL ve fit

**Files:**

- Modify: `backend/src/schemas/Killmail.graphql`, `backend/src/schemas/Fitting.graphql`
- Modify: `backend/src/helpers/type.d.ts`, `backend/src/helpers/fitting-helper.ts`
- Modify: `backend/src/resolvers/killmail/fields.ts` (`items`, `fitting`, `toModule`)
- Test: `backend/src/helpers/fitting-helper.spec.ts`, `backend/src/resolvers/killmail/fields.spec.ts`

**Interfaces:**

- Consumes: `items` loader (`services/dataloaders.ts:768`) zaten bir
  killmail'in tüm satırlarını, içerikler dahil, tek sorguda getirir; yeni
  DataLoader gerekmez, N+1 yok.
- Produces:
  - GraphQL: `FittingModule.contents: [FittingModule!]!`,
    `KillmailItem.contents: [KillmailItem!]!`, `Fitting.shipHangar: [FittingModule!]!`
    (flag 90; bugün bu bölüm yok ve hangardaki gemiler sayfada hiç
    görünmüyor).
  - `RawKillmailItem` += `id: bigint | number`, `parent_item_id: bigint | number | null`;
    `FittingModule` += `contents: FittingModule[]`.
  - `organizeFitting` aynı imza; içeride yalnızca `parent_item_id == null`
    satırlarla kurar, her modülün `contents`'ini kendi satır id'sine bağlı
    çocuklardan doldurur (çocukların `charge`'ı yok, `contents`'i boş).
  - `Killmail.items` yalnızca üst seviye satırları döner, her biri
    `contents` ile.
  - Değer (`killmailValuesOf`, `fields.ts:41`) tüm satırları toplamaya devam
    eder; içerikler böylece sayılır.

- [ ] **Adım 1: Başarısız testleri yaz.**
  - `fitting-helper.spec.ts`: `hangar ship contents never reach the victim's slots`
    (flag 90 gemi, çocukları flag 27 ve 19 → `highSlots`/`midSlots`
    boş, `shipHangar[0].contents` iki eleman);
    `cargo container carries its contents`;
    `two containers of one type keep their own contents`.
  - `fields.spec.ts`: `items returns top-level rows with contents`;
    `values include contents` (içerikli satırlarla `totalValue`).
- [ ] **Adım 2:** Testler FAIL.
- [ ] **Adım 3:** Şemayı değiştir; `yarn workspace backend codegen`.
- [ ] **Adım 4:** Uygula; `toModule` `contents`'i özyinelemeli eşler
      (`withCharge` false).
- [ ] **Adım 5:** `yarn workspace backend test` ve `yarn workspace backend build` geçer.
- [ ] **Adım 6: Commit** — `feat(graphql): container contents and the ship hangar on the fitting`

### Görev 6: Killmail sayfası

**Files:**

- Modify: `frontend/src/graphql/Killmail.graphql` (cargo, fleetHangar,
  infrastructureHangar ve yeni shipHangar'a `contents { ... }`, liste
  alanlarıyla aynı alanlar)
- Modify: `frontend/src/components/KillmailSummaryCard/FittingSection.tsx`,
  `KillmailSummaryCard.tsx` (Ship Hangar bölümü, Fleet Hangar'ın yanında)
- Test: `frontend/src/components/KillmailSummaryCard/FittingSection.spec.tsx`

**Interfaces:**

- Consumes: Görev 5'in GraphQL alanları.

- [ ] **Adım 1: Başarısız testleri yaz** (`FittingSection.spec.tsx`):
  - `renders contents right under their container, indented`
  - `does not merge two containers that have contents`
  - `scope dropped keeps a container whose child dropped` (konteyner yok
    oldu, çocuğu düştü → `dropped` görünümünde konteyner ve çocuğu görünür).
- [ ] **Adım 2:** `yarn workspace frontend vitest run FittingSection` — FAIL.
- [ ] **Adım 3:** `yarn workspace frontend codegen`; uygula. İçeriği olan bir
      eşya `groupItems`'ta başkasıyla birleşmez; içerikler kendi aralarında
      `groupItems` ile gruplanır ve konteynerin hemen altında girintili satır
      olarak, aynı düştü/yok oldu rengi ve birim fiyatla çizilir.
- [ ] **Adım 4:** `yarn workspace frontend test`, `lint` (sayı main ile
      karşılaştırılır, dokunulan dosya yok), `build` geçer.
- [ ] **Adım 5: Commit** — `feat(killmail): show container contents under their container`

### Görev 7: Belgeler

**Files:**

- Create: `backend/docs/workers/killmail-items.md`
- Modify: `backend/docs/guides/en/prices.md`, `backend/docs/guides/tr/prices.md`
  (değer içerikleri kapsar; bir satır)

- [ ] **Adım 1:** Runbook: ne yaptığı, aday tanımı, çalıştırma
      (`yarn worker:killmail-items:rs`, `yarn queue:killmail-items:rs`), içi
      boş konteynerlerin her çalıştırmada yeniden kuyruğa girdiği, önbelleğin
      TTL ile yenilendiği.
- [ ] **Adım 2:** `npx prettier --check` ve CLAUDE.md'deki link kontrolü.
- [ ] **Adım 3: Commit** — `docs: killmail items repair runbook`

## Sonrası (kullanıcı)

Yerel onarım: iki `:rs` script'i; ardından birkaç bilinen killmail'in
(ör. 19123869 benzeri) sayfasına bakmak.
