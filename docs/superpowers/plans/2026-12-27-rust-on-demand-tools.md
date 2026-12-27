# On-Demand Tools Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** `fetch:killmail` ve `doctor:topology` Rust'ta çalışır, gereksiz dört komut kalkar, #315 kapanır.

**Spec:** `docs/superpowers/specs/2026-12-27-rust-on-demand-tools-design.md`

## Global Constraints

- Kuyruk, worker, 10 dakikalık sync ve veritabanı şeması değişmez.
- Her ESI isteği `esi::EsiClient` üzerinden gider.
- `doctor` hiçbir şey yazmaz ve kuyruk tanımlamaz.

## Review Focus

- Büyük harfli hash: geçerli sayılır.
- `i32`'ye sığmayan ID: kullanım hatası, panic değil.
- `killreport.parking` yok (404) ile broker kapalı: ayrı satırlar.
- `RABBITMQ_URL` yok: veritabanı raporu yine basılır.
- ESI 200 ama attacker listesi boş: yazılmaz, hata kodu 1.

### Task 1: `workers/fetch-killmail`

- [ ] Testler: `parse_args(&[String]) -> Result<Request, String>` geçerli/geçersiz girdiler; `fetch(&PgPool, &EsiClient, &Request, now) -> Result<Fetched, FetchError>` kaydeder, ikinci kez `AlreadyStored`, 404 → `NotFound`, 422 → `WrongHash`, hiçbirinde satır yazılmaz.
- [ ] Kod, `killreport-rs` kaydı, `fetch:killmail:rs`.
- [ ] Node script'inde aynı girdi kuralı.
- [ ] Commit.

### Task 2: `workers/doctor-topology`

- [ ] Testler: `inspect(&PgPool) -> sqlx::Result<Report>` her kontrolü ayrı sayar ve NULL referansları saymaz; `lines(&Report, &Parking) -> Vec<String>` sıfır/sıfır değil, `:rs` önerileri, `Parking::{Messages(u32), NotDeclared, Unreachable(String)}`.
- [ ] Kod, kayıt, `doctor:topology:rs`; Node'daki "not declared yet" ifadesi.
- [ ] Yerelde iki çıktının karşılaştırılması. Commit.

### Task 3: Silme ve belgeler

- [ ] Dört script, repair spec'i, `publish-killmail-details.ts` + spec, `services/zkillboard.ts`, `package.json` satırları ve kalan yorumlar.
- [ ] Belgeler; `git grep` ile kalan ad yok.
- [ ] `yarn test`, `build`, Prettier; Rust tüm testler, clippy, fmt. Commit.
