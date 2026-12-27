# Rust statik veri 2: uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Evren zincirinin 18 Node script'inin Rust karşılığı; Node'daki üç hatanın iki tarafta da düzelmesi.

**Architecture:** Script başına bir crate. Mesaj tipleri ve yayıncıların ortak çalıştırma kodu yeni `crates/universe-topology`'de; `runner` ve `mq` varsayılanı olan küçük ekler alır.

**Tech Stack:** Rust (sqlx, lapin, wiremock), TypeScript (Vitest).

**Spec:** `docs/superpowers/specs/2026-12-27-rust-universe-chain-design.md`

## Global Constraints

- Kuyruk adları, `source` ve JSON alan adları Node ile aynı; kök kuyrukların gövdesi düz tamsayı.
- Değişmeyen satıra yazılmaz (`IS DISTINCT FROM`), `Unchanged` bildirilir. `name` zorunlu.
- `position_2d_x` / `position_2d_y` hiçbir sorguda geçmez.
- Alt mesajlar broker onayı gelmeden ana mesaj ack'lenmez.
- SQL çalışma zamanı sorgularıyla; fixture `pg_dump` çıktısı, tek dosya: `crates/universe-topology/tests/fixtures/universe.sql`.
- Her crate `killreport-rs`'in `Cargo.toml` ve `COMMANDS` listesine, `backend/package.json`'a `:rs` script'iyle girer; Node script'leri kalır.
- Commit ve kod İngilizce; Claude atfı yok. Kullanıcının çalışan `killreport-rs.exe`'sine dokunulmaz.

## Review Focus

- Yayın ortasında kanal koparsa solar system / planet mesajı ack'lenmez.
- ESI adsız ya da `{}` yanıt verirse var olan satır değişmez.
- 404 alan bir gök cisminin var olan adı ve konumu durur.
- Yanıtta `stargates`, `stations`, `planets` anahtarı hiç yoksa sistem yine yazılır.
- Onarım mesajı bir gezegenin aylarını yeniden numaralamaz.

### Task 1: Ortak parçalar

**Files:** Modify `backend-rs/crates/mq/src/{publish,lib}.rs`, `backend-rs/crates/runner/src/{lib,message,process,publisher,run}.rs`, `OUTPUT_QUEUE` kullanan üç worker; Create `backend-rs/crates/universe-topology`

**Interfaces (Produces):**

- `mq::publish_bodies(&Channel, queue: &str, bodies: &[Vec<u8>], priority: Option<u8>) -> anyhow::Result<u64>`; kanal önceden confirm kipinde olmalı
- `Publisher::publish_bodies(&self, queue, bodies: &[Vec<u8>])`, varsayılanı hata
- `Worker::OUTPUT_QUEUES: &'static [&'static str]`; `Worker::handle_body(&self, body: &[u8], message, ctx)`, varsayılanı `handle_message`
- `EntityQueueMessage::from_id(i32)`, `EntityQueueMessage::parse_plain_id(&[u8])`
- `Row { Created, Updated, Unchanged }`, `Row::from_upsert(Option<bool>)`, `Outcome::from(Row)`, `Outcome::Chained { row: Row, queued: u64 }`
- `universe_topology::{StarMessage, StargateMessage, StationMessage, PlanetMessage, MoonMessage, AsteroidBeltMessage, TopologyMessage, parse, bodies}`; `TopologyMessage { const QUEUE; fn id() }`
- `universe_topology::cli::{root_scan, repair}`

- [ ] **Step 1: Testler:** `handle_body_gets_the_raw_body`, `the_default_handle_body_is_handle_message`, `a_chained_outcome_counts_the_row_and_the_messages`, `a_plain_integer_body_parses`, `every_output_queue_is_declared`; `messages_match_the_node_contract` (altı tipin tam JSON'u), `a_missing_parent_id_is_refused`, `absent_child_lists_are_empty`; `publishes_raw_bodies` (gerçek broker, ignored).
- [ ] **Step 2:** FAIL. **Step 3:** Yaz. **Step 4:** `cargo test -p mq -p runner -p universe-topology` ve üç worker PASS.
- [ ] **Step 5: Commit** — `feat(backend-rs): carry topology messages through the runner`

### Task 2: Kök yayıncı ve worker'lar

**Files:** Create `backend-rs/queues/{queue-regions,queue-constellations,queue-solar-systems}`, `backend-rs/workers/{worker-regions,worker-constellations,worker-solar-systems}`; Modify `backend-rs/killreport-rs/{Cargo.toml,src/main.rs}`, `backend/package.json`

**Interfaces (Produces):** `fetch_region_ids`, `fetch_constellation_ids`, `fetch_solar_system_ids` (`&EsiClient -> Result<Vec<i32>, EsiError>`); worker başına `upsert(&PgPool, i32, &Info) -> sqlx::Result<Row>`

- [ ] **Step 1: Testler:** liste ve hata; worker başına `inserts_updates_and_leaves_alone` (`Created`, `Updated`, `Unchanged`), `a_nameless_answer_changes_nothing`; solar system'de `publishes_to_four_queues`, `absent_keys_publish_nothing`, `the_2d_position_survives`, `an_unchanged_system_still_publishes`, `a_lost_publisher_is_reported`.
- [ ] **Step 2:** FAIL. **Step 3:** Yaz. **Step 4:** testler ve `cargo test -p killreport-rs` PASS.
- [ ] **Step 5: Commit** — `feat(backend-rs): port the region, constellation and solar system scripts to Rust`

### Task 3: Planet ve yaprak worker'lar

**Files:** Create `backend-rs/workers/{worker-planets,worker-stars,worker-stargates,worker-stations,worker-moons,worker-asteroid-belts}`; Modify aynı üç kayıt dosyası

**Interfaces (Consumes):** Task 1 mesajları, `parse`, `Row`.

- [ ] **Step 1: Testler:** yaprak başına `inserts_updates_and_leaves_alone`, `not_found_writes_a_nameless_row`, `not_found_keeps_an_existing_name`, `an_esi_error_writes_nothing`; station'da `absent_services_are_empty`; planet'te `writes_publishes_then_enriches`, `an_esi_error_keeps_the_row_and_the_children`, `not_found_keeps_the_row`, `a_lost_publisher_stops_before_esi`.
- [ ] **Step 2:** FAIL. **Step 3:** Yaz. **Step 4:** PASS.
- [ ] **Step 5: Commit** — `feat(backend-rs): port the celestial workers to Rust`

### Task 4: Onarım yayıncıları

**Files:** Create `backend-rs/queues/{queue-stars,queue-stargates,queue-stations,queue-planets,queue-moons,queue-asteroid-belts}`; Modify aynı üç kayıt dosyası

**Interfaces (Produces):** crate başına `nameless(&PgPool) -> sqlx::Result<Vec<Message>>`

- [ ] **Step 1: Testler:** `only_nameless_rows_in_id_order`; planet'te `the_child_lists_are_empty`; `orbit_index` NULL → 0.
- [ ] **Step 2:** FAIL. **Step 3:** Yaz. **Step 4:** PASS.
- [ ] **Step 5: Commit** — `feat(backend-rs): port the topology repair queues to Rust`

### Task 5: Node düzeltmeleri

**Files:** Modify `backend/src/workers/{worker-regions,worker-constellations,worker-solar-systems,worker-planets}.ts`, `backend/src/queues/{topology-messages,queue-planets}.ts`; Test `backend/src/workers/worker-universe.spec.ts`

**Interfaces (Produces):** `publishTopologyConfirmed(channel: ConfirmChannel, items: { queue, payload }[]): Promise<void>`

- [ ] **Step 1: Testler:** var olan region ve constellation güncellenir; solar system ve planet onaydan önce ack'lemez, nack'te ack'lemez.
- [ ] **Step 2:** FAIL. **Step 3:** Yaz. **Step 4:** testler ve `yarn workspace backend build` PASS.
- [ ] **Step 5: Commit** — `fix(workers): confirm topology messages and refresh regions and constellations`

### Task 6: Belge ve son kontrol

- [ ] `universe-topology-chain.md`, `universe-topology-run.md`: Rust komutları, kapanmama, onarım.
- [ ] Geçici veritabanı ve ayrı vhost'ta birkaç sistemle bütün zincir; sonuç yerel veriyle karşılaştırılır; ikisi de silinir.
- [ ] `cargo fmt --check`, `clippy -D warnings`, bütün Rust testleri, `qa` ajanı JS seti; tek taze inceleyici; bulgular tek turda.
- [ ] **Commit** — `docs(workers): describe the Rust universe chain commands`
