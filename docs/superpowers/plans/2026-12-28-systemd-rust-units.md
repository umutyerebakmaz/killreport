# systemd birimlerini Rust'a geçirme planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `deploy/systemd/` altındaki kuyruk ve worker birimleri `killreport-rs` çalıştırır, günlük fiyat zinciri zamanlanır.

**Architecture:** Envanterin tek denetçisi `systemd-units.guard.spec.ts`. Önce o yeni envantere çevrilir ve kırmızı görülür, sonra birim dosyaları değişir. `.env` uyarısı `runner` crate'inde ayrı bir iştir.

**Tech Stack:** systemd, Vitest, Rust (`dotenvy` 0.15, `tracing`).

**Spec:** [2026-12-28-systemd-rust-units-design.md](../specs/2026-12-28-systemd-rust-units-design.md)

## Global Constraints

- Birim adları, mevcut `OnCalendar` değerleri, bellek sınırları ve üç `backfill-values` kopyası değişmez.
- `killreport-backend`, `killreport-frontend` ve `killreport-backup-db` dosyalarına dokunulmaz.
- Node dosyaları ve `package.json` script'leri silinmez.
- Rust birimi: `Environment=NO_COLOR=1`; `NODE_ENV`, `LOG_LEVEL`, `KillSignal`, `SuccessExitStatus` yok; `WorkingDirectory=/var/www/killreport/backend`.
- `.env` uyarısı satırın içeriğini yazmaz.
- Birim dosyaları LF. Depodaki metin İngilizce; spec ve plan Türkçe.
- `.env` dosyası düzenlenmez, sunucuya dokunulmaz.

## Review Focus

- `.env` içinde bozuk satırda şifre var: uyarıda şifre görünmemeli (Task 1).
- `.env` hiç yok (bütün ortam systemd'den geliyor): uyarı çıkmamalı (Task 1).
- Birimde yanlış ya da fazla argüman (`--unsettled` eksik): 08:00 işi bütün killmail'leri kuyruğa sokar, test kırılmalı (Task 2).
- Yeni bir birim `yarn` ile eklenir: test kırılmalı (Task 2).
- İlk kurulumu baştan sona izleyen biri: binary yokken birimleri başlatmamalı, 19 timer görmeli (Task 3).

---

### Task 1: Okunamayan `.env` için uyarı

**Files:**

- Modify: `backend-rs/crates/runner/src/run.rs` (`init`, testler aynı dosyada)

**Interfaces:**

- Produces: `fn dotenv_warning(result: &Result<PathBuf, dotenvy::Error>) -> Option<String>` (crate içi)

- [ ] **Step 1: Kırmızı testler** (`run.rs`, `mod tests`)

```rust
#[test]
fn a_broken_env_line_warns_without_its_content() {
    let error = dotenvy::from_read("DATABASE_URL=hunter2 secret\n".as_bytes()).unwrap_err();
    let warning = dotenv_warning(&Err(error)).expect("a warning");
    assert!(warning.contains(".env"));
    assert!(!warning.contains("hunter2") && !warning.contains("secret"));
}

#[test]
fn a_missing_or_good_env_file_is_silent() {
    let missing = dotenvy::Error::Io(std::io::ErrorKind::NotFound.into());
    assert_eq!(dotenv_warning(&Err(missing)), None);
    assert_eq!(dotenv_warning(&Ok(".env".into())), None);
}

#[test]
fn an_unreadable_env_file_warns() {
    let denied = dotenvy::Error::Io(std::io::ErrorKind::PermissionDenied.into());
    assert!(dotenv_warning(&Err(denied)).is_some());
}
```

- [ ] **Step 2:** `cargo test -p runner` → `dotenv_warning` bulunamadı hatası.
- [ ] **Step 3: Uygula.** `not_found()` ise `None`. `LineParse` için: `.env has a line that cannot be parsed; it and every setting after it were not loaded. Quote values that contain spaces`. Başka hatada `could not read .env: <hata>`. `init`, sonucu `tracing_subscriber` kurulduktan **sonra** `warn!` ile yazar.
- [ ] **Step 4:** `cargo test -p runner`, `cargo clippy -p runner --all-targets -- -D warnings`, `cargo fmt --check` → temiz.
- [ ] **Step 5: Commit** `feat(backend-rs): warn when .env cannot be parsed`

### Task 2: Envanter ve birimler

**Files:**

- Modify: `backend/src/ops/systemd-units.guard.spec.ts`
- Modify: spec'teki 31 `deploy/systemd/killreport-*.service`
- Create: `deploy/systemd/killreport-worker-market-history.service`, `killreport-queue-market-history.{service,timer}`, `killreport-queue-backfill-values-unsettled.{service,timer}`
- Modify: `backend/docs/ops/systemd.md` (yalnızca _Enable_ satırı; aynı test okuyor)

**Interfaces:**

- Produces: `type Exec = { script: string; crate?: never } | { crate: string; args?: string[]; script?: never }`; `rustUnitProblems(u: Unit, crate: string, args: string[] = []): string[]`; `worker(crate: string): Continuous`; `job(crate: string, onCalendar: string, opts?: { env?: Record<string, string>; args?: string[] }): Scheduled`

- [ ] **Step 1: Guard spec'i yeni envantere çevir.**
  - `worker` ve `job` crate üretir: `env: { NO_COLOR: '1' }`, `job` ayrıca `opts.env`. `backend` ve `frontend` girişleri `script` olarak kalır.
  - 31 girişin crate adları spec'teki tablodan; yeni üç giriş:

```ts
'killreport-worker-market-history.service': worker('worker-market-history'),
'killreport-queue-market-history.service': job('queue-market-history', '*-*-* 07:00:00 UTC'),
'killreport-queue-backfill-values-unsettled.service': job(
  'queue-backfill-values',
  '*-*-* 08:00:00 UTC',
  { args: ['--unsettled'] },
),
```

- Elle çalışan backfill testi: `rustUnitProblems(u, 'queue-backfill-values')` boş, `env` `{ NO_COLOR: '1' }`.
- "a Rust ExecStart names an existing crate" testi argümanları da `exec.split(' ').slice(2)` ile geçirir; değerleri envanter testleri sabitler.
- Yeni testler:

```ts
it('only the API and the frontend run yarn', () => {
  const units = loadUnits();
  const yarn = serviceFiles().filter((f) =>
    value(units[f], 'Service', 'ExecStart')?.startsWith('/usr/bin/yarn'),
  );
  expect(yarn).toEqual([
    'killreport-backend.service',
    'killreport-frontend.service',
  ]);
});

it('checks the arguments of a Rust unit', () => {
  const u = unit(`${RUST_BIN} queue-backfill-values --unsettled`);
  expect(rustUnitProblems(u, 'queue-backfill-values', ['--unsettled'])).toEqual(
    [],
  );
  expect(rustUnitProblems(u, 'queue-backfill-values')).not.toEqual([]);
});
```

- [ ] **Step 2:** `yarn workspace backend vitest run src/ops/systemd-units.guard.spec.ts` → çevrilen birimler ve eksik yeni dosyalar için FAIL; `backend`, `frontend`, `backup-db` PASS.
- [ ] **Step 3: 31 birimi çevir** (spec'teki diff). `USE_REDIS_PUBSUB=true` iki sov biriminde kalır.
- [ ] **Step 4: Yeni dosyaları yaz.** `worker-market-history` `worker-prices` kalıbıyla; iki iş ve timer'ları `queue-prices` kalıbıyla (`Persistent=true`, `AccuracySec=1s`).
- [ ] **Step 5:** _Enable_ satırına `killreport-worker-market-history.service`, `killreport-queue-market-history.timer`, `killreport-queue-backfill-values-unsettled.timer` ekle.
- [ ] **Step 6:** Aynı test → PASS. `git diff --stat -- deploy/systemd` → 31 değişen dosya, 5 yeni dosya; `backend`, `frontend`, `backup-db` listede yok.
- [ ] **Step 7: Commit** `feat(deploy): run the queue and worker units on Rust and schedule kill-date prices`

### Task 3: Dokümanlar

**Files:**

- Modify: `backend/docs/ops/systemd.md`, `backend/docs/workers/market-history.md`, `backend/docs/workers/backfill-values-guide.md`, `backend/docs/guides/en/prices.md`, `backend/docs/guides/tr/prices.md`, `CLAUDE.md`, `.gitignore`

- [ ] **Step 1: `systemd.md`**
  - Tablolarda `yarn` script sütunu yerine komut sütunu; `LOG_LEVEL` sütunu kalkar; üç yeni birim eklenir.
  - _Deploy an update_: yeni binary'nin kurulması, `restart`'tan önce.
  - _Moving a unit to Rust_ → _The Rust binary_: indirme, kurma (`mktemp -d` içinde), `.env` kuralları (`$` için tek tırnak, boşluk için tırnak), bir birimi Node'a döndürme; yalnızca Rust'ta olan iki komut belirtilir.
  - _Server setup_: klasör ve binary kurulumu birimlerden önce; ardından `cd /var/www/killreport/backend && sudo -u killreport ../backend-rs/bin/killreport-rs doctor-topology`; timer sayısı 19.
  - _Memory and shutdown_: SIGINT/130 yalnızca API ve frontend için.
- [ ] **Step 2: Diğerleri.** Zincirin saatleri (07:00 ve 08:00 UTC) dört dokümana ve `CLAUDE.md`'nin zamanlama bölümüne yazılır; "no unit", "Node worker" cümleleri düzeltilir. `.gitignore`: `backend-rs/bin/`.
- [ ] **Step 3: Kontrol.** `npx prettier --check .` temiz; değişen dokümanlardaki göreli bağlantılar var olan dosyalara gider; `grep -rn "every unit still runs the Node\|no systemd timer" backend/docs CLAUDE.md` boş; guard spec PASS.
- [ ] **Step 4: Commit** `docs: describe the Rust units and their install order`

### Son kontrol

- [ ] `yarn workspace backend test`, `yarn workspace backend build`, `cargo test` (runner ve `killreport-rs`), clippy, fmt.
- [ ] CI'ın son Linux binary'si üretilen commit'te bütün birim komutlarını tanıyor: `COMMANDS` listesi ile birimlerdeki crate'ler karşılaştırılır (`commands_match_the_crates` + guard spec'in crate kontrolü).
- [ ] Bağımsız bir gözden geçirme, tek düzeltme turu, sonra PR. Birleştirme kullanıcının onayıyla.
- [ ] Birleştikten sonra #315 metnine: birimler Rust'ta, redisq için yan yana deneme şartı kaldırıldı, kalan iş Node dosyalarını silmek.
