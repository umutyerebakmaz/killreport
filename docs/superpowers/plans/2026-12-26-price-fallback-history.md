# Kesinleşmemiş kill'lerin geçici fiyatı: uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kesinleşmemiş fiyat önce yüklü piyasa geçmişinden, yoksa `market_prices.sell`'den gelsin.

**Architecture:** Kural `kill_date_prices` SQL fonksiyonunda yaşıyor; yeni bir migration fonksiyonu `CREATE OR REPLACE` ile değiştirir. Rust, Node ve resolver'lar aynı fonksiyonu çağırdığı için onların mantığı değişmez.

**Tech Stack:** PostgreSQL, Prisma `migrate deploy`, Rust `sqlx::test`.

**Spec:** `docs/superpowers/specs/2026-12-26-price-fallback-history-design.md`

## Global Constraints

- `settled` hesabı ve kesin fiyatlar değişmez.
- `prisma migrate dev`, `migrate reset` ve satır silen hiçbir şey yok. Eski migration dosyaları düzenlenmez.
- Migration dosyasında yalnızca fonksiyon bulunur (Rust testleri `include_str!` ile yükler).
- Commit mesajları ve kod İngilizce; Claude atfı yok.

## Review Focus

- Kısmi pencerede tek uçuk gün son günse medyan onu keser.
- Kısmi pencere tamamen NULL, geri aramada değer var: o değer, `settled = false`.
- Hiç geçmiş yok: `sell`; o da yok: 0.
- Kill gününden sonraki satırlar geçici fiyata karışmaz.
- 365 günden eski ortalama kullanılmaz.

### Task 1: Fonksiyon ve testleri

**Files:**

- Create: `backend/prisma/migrations/<UTC zaman>_kill_date_prices_history_fallback/migration.sql`
- Modify: `backend-rs/crates/killmail-value/tests/{kill_date_prices,type_info}.rs`, `backend-rs/crates/killmail-writer/tests/save.rs`, `backend-rs/workers/worker-{backfill-values,killmail-detail,killmail-items}/tests/handle.rs`, `backend-rs/workers/worker-redisq/tests/common/mod.rs`, `backend-rs/workers/worker-zkillboard/tests/{import,page}.rs` (yalnızca migration yolu)

**Interfaces:**

- Produces: `kill_date_prices(p_type_ids int[], p_kill_date date) RETURNS TABLE (type_id int, price double precision, settled boolean)`; imza aynı.

- [ ] **Step 1: Testleri yaz** (`kill_date_prices.rs`, mevcut `fill` / `sell` / `price_34` ile)

| Test                                                                 | Veri                           | Beklenen        |
| -------------------------------------------------------------------- | ------------------------------ | --------------- |
| `incomplete_window_uses_loaded_history` (eski `…falls_back_to_sell`) | -30…-1 = 10; sell 99           | `(10.0, false)` |
| `lookback_gap_is_unsettled` (güncelle)                               | mevcut veri; sell 42           | `(3.0, false)`  |
| `incomplete_window_median_cuts_a_spiked_last_day`                    | -30…-5 = 10, -4 = 500; sell 99 | `(10.0, false)` |
| `incomplete_null_window_uses_the_lookback`                           | -40 = 3, -30…-4 NULL; sell 99  | `(3.0, false)`  |
| `no_history_falls_back_to_sell`                                      | yalnızca sell 99               | `(99.0, false)` |
| `fallback_ignores_days_outside_the_year`                             | -366 = 3 ve +1 = 7; sell 99    | `(99.0, false)` |

- [ ] **Step 2: Başarısız olduklarını gör**

`backend-rs` içinde, `DATABASE_URL` ile: `cargo test -p killmail-value --test kill_date_prices`. Beklenen: `no_history_falls_back_to_sell` ve `fallback_ignores_days_outside_the_year` dışındaki beş satırdan geçmişe dayanan dördü FAIL.

- [ ] **Step 3: Migration'ı yaz**

`20261130222219_kill_date_prices/migration.sql` gövdesinin kopyası; son `SELECT` şu olur, baştaki yorum yeni sırayı anlatır:

```sql
  SELECT
    w.tid,
    coalesce(
      r.price,
      least(w.last, w.median),
      (SELECT h.average
       FROM market_history h
       WHERE h.type_id = w.tid
         AND h.date BETWEEN p_kill_date - 365 AND p_kill_date - 31
         AND h.average IS NOT NULL
       ORDER BY h.date DESC
       LIMIT 1),
      mp.sell,
      0),
    r.tid IS NOT NULL
  FROM win w
  LEFT JOIN rule r ON r.tid = w.tid
  LEFT JOIN market_prices mp ON mp.type_id = w.tid
```

- [ ] **Step 4: Dokuz test dosyasındaki yolu yeni migration'a çevir ve geçtiklerini gör**

`cargo test -p killmail-value -p killmail-writer -p worker-backfill-values -p worker-killmail-detail -p worker-killmail-items -p worker-redisq -p worker-zkillboard`. Beklenen: hepsi PASS. Bir test geçmiş varken `sell` bekliyorsa beklentisi yeni kurala göre düzeltilir.

- [ ] **Step 5: Commit** — `feat(prices): value unsettled killmails from loaded market history first`

### Task 2: Yerel veritabanı ve belgeler

**Files:**

- Modify: `backend-rs/crates/killmail-value/src/lib.rs` (modül yorumu), `backend/docs/guides/en/prices.md`, `backend/docs/guides/tr/prices.md`, `backend/docs/workers/market-history.md`, `CLAUDE.md` (_Kill-date prices_)

- [ ] **Step 1: Migration öncesi** beş elle yönetilen tablonun, `killmails` ve `market_history`'nin satır sayılarını kaydet; 2026-12-10 için tüm eşyaların `kill_date_prices` kesin fiyat toplamını ve sayısını al.
- [ ] **Step 2:** `cd backend && npx prisma migrate deploy`. Beklenen: yalnızca bu migration uygulanır.
- [ ] **Step 3:** Aynı sorguları tekrarla. Beklenen: satır sayıları düşmemiş, kesin toplam ve sayı birebir aynı. 140513660'taki Shining Loparite (46317) için `price` 34M değil.
- [ ] **Step 4:** Belgelerde "geçici değer = `market_prices.sell`" anlatımını spec'teki dört adımlık sırayla değiştir; `npx prettier --check` temiz.
- [ ] **Step 5: Commit** — `docs(prices): describe the history-first fallback`

### Task 3: Son kontrol

- [ ] `qa` ajanı tam seti arka planda çalıştırır; yanında `cargo test`, `cargo clippy --all-targets -- -D warnings`, `cargo fmt --check`.
- [ ] Bütün dalı tek bir taze inceleyici gözden geçirir; bulgular tek turda düzeltilir.
- [ ] Kullanıcıya bırakılan: iki worker açıkken bir kez `yarn prices:kill-date:rs`.
