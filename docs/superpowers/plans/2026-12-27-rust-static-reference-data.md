# Rust statik veri 1: uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eşya, dogma ve ırk/fraksiyon verisinin 14 Node script'inin Rust karşılığı; Node'daki dört hatanın iki tarafta da düzelmesi.

**Architecture:** Script başına bir crate. Yayıncılar `mq::publish_entities`, info worker'ları ve `type-dogma` `runner::Worker`, tek seferlik işler `worker-sovereignty-structures` kalıbı. Ortak crate'ler değişmez.

**Tech Stack:** Rust (sqlx, lapin, wiremock), TypeScript (Vitest).

**Spec:** `docs/superpowers/specs/2026-12-27-rust-static-reference-data-design.md`

## Global Constraints

- Kuyruk adları, `source` ve mesaj biçimi Node ile aynı; `queue-missing-groups` önceliği 5.
- Gelmeyen boolean `false`; 0 sayı 0; `""` metin NULL.
- `runner`, `mq`, `esi` değişmez. SQL çalışma zamanı sorgularıyla (`sqlx::query*` fonksiyonları), `.sqlx` dosyası eklenmez.
- Her crate `killreport-rs`'in `Cargo.toml` ve `COMMANDS` listesine, `backend/package.json`'a `:rs` script'iyle girer; Node script'leri kalır.
- Her crate'in testleri tek binary: `tests/all.rs`, `autotests = false`.
- Fixture'lar `pg_dump` çıktısıdır, elle yazılmaz.
- Commit ve kod İngilizce; Claude atfı yok.

## Review Focus

- `type-dogma` ESI hatası alırsa eşyanın mevcut satırları durur.
- ESI bir eşya için artık dogma döndürmüyorsa eski satırlar silinir.
- ESI aynı attribute'u iki kez listelerse mesaj hataya düşmez.
- Grup listesinin 2. sayfası alınamazsa kısmi liste dönmez.
- Boş ırk/bloodline/fraksiyon listesi hatadır, tabloya dokunulmaz.

### Task 1: Category ve item group

**Files:** Create `backend-rs/queues/{queue-categories,queue-item-groups,queue-missing-groups}`, `backend-rs/workers/{worker-info-categories,worker-info-item-groups}`; Modify `backend-rs/killreport-rs/{Cargo.toml,src/main.rs}`, `backend/package.json`

**Interfaces (Produces):**

- `queue_categories::fetch_category_ids(&EsiClient) -> Result<Vec<i32>, EsiError>`, `queue_item_groups::fetch_item_group_ids(&EsiClient)` (aynı tip, `get_paged("/universe/groups/")`), `queue_missing_groups::missing_group_ids(&PgPool) -> sqlx::Result<Vec<i32>>`
- `worker_info_categories::{CategoryWorker, CategoryInfo, upsert}`, `worker_info_item_groups::{ItemGroupWorker, ItemGroupInfo, upsert}`; `upsert(&PgPool, i32, &Info) -> sqlx::Result<bool>` (`true` = yeni)

- [ ] **Step 1: Testler:** `fetches_every_page`, `a_failed_page_is_an_error`; `missing_groups_are_the_ones_types_name` (grup 25 var, 26 iki eşyada yok → `[26]`); worker başına `handle_inserts_then_updates` (`Created`, sonra `Updated`; `created_at` aynı) ve `an_absent_published_is_false`.
- [ ] **Step 2:** `cargo test -p …` → derlenmez / FAIL.
- [ ] **Step 3:** Beş crate'i yaz, `COMMANDS` ve `package.json`'a ekle.
- [ ] **Step 4:** Testler ve `cargo test -p killreport-rs` PASS.
- [ ] **Step 5: Commit** — `feat(backend-rs): port the category and item group scripts to Rust`

### Task 2: Dogma attribute ve effect

**Files:** Create `backend-rs/queues/{queue-dogma-attributes,queue-dogma-effects}`, `backend-rs/workers/{worker-info-dogma-attributes,worker-info-dogma-effects}`; Modify aynı üç kayıt dosyası

**Interfaces (Produces):** `fetch_attribute_ids`, `fetch_effect_ids`; `worker_info_dogma_attributes::{AttributeWorker, AttributeInfo, upsert}`, `worker_info_dogma_effects::{EffectWorker, EffectInfo, upsert}`

- [ ] **Step 1: Testler:** `handle_inserts_then_updates`; `absent_booleans_are_false` (attribute 6312'nin gerçek yanıtı: `published` yok); `zero_stays_zero` (`default_value: 0.0`, `effect_category: 0`); `an_empty_text_is_null`.
- [ ] **Step 2:** FAIL. **Step 3:** Yaz. **Step 4:** PASS.
- [ ] **Step 5: Commit** — `feat(backend-rs): port the dogma attribute and effect scripts to Rust`

### Task 3: Type dogma

**Files:** Create `backend-rs/queues/queue-type-dogma`, `backend-rs/workers/worker-type-dogma`; Modify aynı üç kayıt dosyası

**Interfaces (Produces):**

- `queue_type_dogma::type_ids(&PgPool) -> sqlx::Result<Vec<i32>>` (artan sıra)
- `worker_type_dogma::{TypeDogmaWorker, TypeDogma, sync}`; `sync(&PgPool, i32, &TypeDogma) -> sqlx::Result<Synced>`; `Synced { changed: u64, unknown_attributes: Vec<i32>, unknown_effects: Vec<i32> }`

`sync`, tablo başına: `DELETE … WHERE type_id = $1 AND attribute_id <> ALL($2)`, sonra `unnest` + `JOIN dogma_attributes` ile `INSERT … ON CONFLICT DO UPDATE … WHERE value IS DISTINCT FROM EXCLUDED.value`. `changed` ikisinin satır sayısıdır.

- [ ] **Step 1: Testler:** `writes_attributes_and_effects`; `a_second_run_changes_nothing` (`Unchanged`, `updated_at` aynı); `a_changed_value_is_updated`; `a_dropped_attribute_is_deleted`; `an_emptied_type_loses_its_rows`; `another_types_rows_are_untouched`; `unknown_ids_are_skipped_and_reported`; `a_repeated_id_is_written_once`; `an_unknown_type_makes_no_request`; `an_esi_error_keeps_the_rows`.
- [ ] **Step 2:** FAIL. **Step 3:** Yaz. **Step 4:** PASS.
- [ ] **Step 5: Commit** — `feat(backend-rs): port the type dogma scripts to Rust`

### Task 4: Race, bloodline, faction

**Files:** Create `backend-rs/workers/{worker-races,worker-bloodlines,worker-factions}`; Modify aynı üç kayıt dosyası

**Interfaces (Produces):** her crate'te `sync(&EsiClient, &PgPool) -> anyhow::Result<usize>`

- [ ] **Step 1: Testler:** `inserts_and_updates` (`created_at` aynı kalır, listede olmayan satır durur); `an_empty_list_is_an_error`; fraksiyonda `absent_numbers_are_null`.
- [ ] **Step 2:** FAIL. **Step 3:** Yaz. **Step 4:** PASS.
- [ ] **Step 5: Commit** — `feat(backend-rs): port the race, bloodline and faction jobs to Rust`

### Task 5: Node düzeltmeleri

**Files:** Modify `backend/src/services/item-group/item-group.service.ts`, `backend/src/workers/{worker-info-dogma-attributes,worker-info-dogma-effects,worker-type-dogma}.ts`; Create `backend/src/services/dogma/dogma-rows.ts`; Test `item-group.service.spec.ts`, `dogma-rows.spec.ts`

**Interfaces (Produces):** `dogmaAttributeRow(info)`, `dogmaEffectRow(info)`: Prisma satırı, `id`'siz

- [ ] **Step 1: Testler:** iki sayfa birleşir; ikinci sayfa hatası fırlatır; satır fonksiyonları için Task 2'deki üç kural.
- [ ] **Step 2:** FAIL. **Step 3:** Yaz; üç worker'daki "var olanı atla" bloklarını kaldır. **Step 4:** testler ve `yarn workspace backend build` PASS.
- [ ] **Step 5: Commit** — `fix(workers): keep static dogma data and item groups complete and current`

### Task 6: Belge ve son kontrol

- [ ] `backend/docs/workers/type-enrichment-workers.md`: Rust komutları, çalıştırma sırası, atlama anlatımı.
- [ ] Gerçek ESI ile küçük deneme: `queue:missing-groups` ve race/bloodline/faction dışında tam koşular kullanıcıya kalır.
- [ ] `cargo fmt --check`, `clippy -D warnings`, bütün Rust testleri, `qa` ajanı JS seti; tek taze inceleyici; bulgular tek turda.
- [ ] **Commit** — `docs(workers): describe the Rust static data commands`
