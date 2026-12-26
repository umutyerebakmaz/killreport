# Intel rozetleri, 90 gün ve yeni rozetler: uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rozetler 90 güne baksın; `AWOX`, `GANKER`, `SUPER` ve `TITAN` eklensin.

**Architecture:** `getPilotStats`'ın tek sorgusu 90 günü okur; 30 günlük alanlar `recent` bayrağıyla süzülür. Yeni rozetler aynı sorguya sayaç olarak eklenir ve mevcut `flagCounts` yolundan arayüze gider.

**Tech Stack:** Prisma `$queryRaw`, GraphQL codegen, React, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-26-intel-flags-90-days-design.md`

## Global Constraints

- `kills30d`, `losses30d`, ISK, solo oranı, son aktivite, üyelik ve `topShips` 30 günde kalır.
- `CAPITAL_GROUP_IDS` değişmez (D-scan kullanıyor).
- NPC corp sınırı 2.000.000; highsec ≥ 0,45; CONCORD corp 1000125; elenen kurban grupları 29, 31, 237.
- Üretilen dosyalar elle düzenlenmez; önce backend, sonra frontend codegen.
- Rozetler köşeli, ipuçları tek satır. Commit ve kod İngilizce; Claude atfı yok.

## Review Focus

- 30–90 gün arası tek killmail'i olan pilot: rozet var, `kills30d` 0, `lastActivity` null.
- Aynı killmail'de pilotun iki saldırgan satırı: son vuruşlu olan seçilir, tek kez sayılır.
- Pilotsuz kurban (yapı) `AWOX` saymaz.
- Lowsec'te CONCORD'lu kayıp `GANKER` saymaz.
- Super pilotu yalnız `SUPER` taşır, `CAPITAL` taşımaz.

### Task 1: Backend

**Files:**

- Modify: `backend/src/services/intel/{constants,types,intel-pilot-stats.service,character-flags.service}.ts`, `backend/src/schemas/Intel.graphql`, `backend/docs/intel/pilot-flags.md`
- Test: `backend/src/services/intel/intel-pilot-stats.service.spec.ts`

**Interfaces:**

- Produces: `IntelPilotFlag` GraphQL ve TS değerleri `AWOX`, `GANKER`, `SUPER`, `TITAN`; satır sütunları `awox_count`, `ganker_count`, `super_count`, `titan_count`.
- Sabitler: `INTEL_FLAG_WINDOW_DAYS = 90`, `CAPITAL_FLAG_GROUP_IDS = [485, 547, 883, 902, 1538, 4594, 5120]`, `SUPERCARRIER_GROUP_ID = 659`, `TITAN_GROUP_ID = 30`, `CONCORD_CORPORATION_ID = 1000125`, `FIRST_PLAYER_CORPORATION_ID = 2_000_000`, `HIGHSEC_MIN_SECURITY = 0.45`, `AWOX_IGNORED_GROUP_IDS = [29, 31, 237]`.

- [ ] **Step 1: Testleri yaz**
  - `row()`'a dört yeni sütun, `0n`.
  - `flags titan, super, awox and ganker`: dördü `1n` iken `flags` = `['TITAN', 'SUPER', 'AWOX', 'GANKER']`.
  - Tam sıra: FC, LINKS, TITAN, SUPER, CAPITAL, BLACK_OPS, LOGISTICS, CYNO, AWOX, GANKER.
  - `reads flags over 90 days and the statistics over 30`: sorgudaki tarihler kümesi `{2026-09-09T12:00:00.000Z, 2026-11-08T12:00:00.000Z}`; "30-day window" ve "same 30 days" testlerinin yerini alır.
  - `keeps supercarriers and titans out of CAPITAL`: değerler `CAPITAL_FLAG_GROUP_IDS`'i içerir, `CAPITAL_GROUP_IDS`'i içermez.
- [ ] **Step 2:** `yarn workspace backend test src/services/intel` → yeni testler FAIL.
- [ ] **Step 3: Sorguyu değiştir**
  - `queryStats(characterIds, flagSince, statsSince)`; `events` `flagSince`'ten okur, `recent` = `killmail_time >= statsSince`.
  - Saldırgan dalı `ORDER BY a.character_id, a.killmail_id, a.final_blow DESC`; ayrıca `final_blow` ve kurbanın karakter, corp ve gemi grubu.
  - Kill, loss, ISK, solo, son aktivite, son üyelik `FILTER (… recent)`; `ships` `WHERE recent`.
  - `awox_count`: `is_kill`, `final_blow`, corp = kurban corp'u, corp ≥ sınır, kurban karakteri dolu ve farklı, kurban grubu elenenlerde değil.
  - `ganker` CTE'si (`cyno` kalıbında): kendi kaybı, sistem güvenliği ≥ 0,45, killmail'de CONCORD corp'lu saldırgan.
- [ ] **Step 4:** Şemada enum değerleri ve "90 days" açıklamaları; `yarn workspace backend codegen`; testler PASS, `yarn workspace backend build` temiz.
- [ ] **Step 5: Gerçek veriyle karşılaştır.** En aktif 187 pilotta eski ve yeni sorgunun 30 günlük alanları birebir aynı; süre 1 saniyenin altında. Review Focus'taki beş durum için veritabanından birer örnek pilot denenir.
- [ ] **Step 6:** `pilot-flags.md`: pencere, dört satır, bilinen sınırlar.
- [ ] **Step 7: Commit** — `feat(intel): read pilot flags over 90 days, add AWOX, GANKER, SUPER and TITAN`

### Task 2: Frontend

**Files:**

- Modify: `frontend/src/components/PilotFlagBadges/PilotFlagBadges.tsx`
- Test: `PilotFlagBadges.spec.tsx`, `frontend/src/components/Intel/IntelLocalPanel.spec.tsx`

- [ ] **Step 1: Testler:** iki dosyada "30 days" ipuçları "90 days" olur; yeni test `AWOX` için `Killed a corpmate · 2 times · 90 days` bekler.
- [ ] **Step 2:** `yarn workspace frontend codegen`, sonra testler FAIL.
- [ ] **Step 3: Rozetler**

| Rozet    | Stil                                         | İpucu                             |
| -------- | -------------------------------------------- | --------------------------------- |
| `TITAN`  | `text-white bg-destroyed-fill font-semibold` | Flew a titan                      |
| `SUPER`  | `text-destroyed border border-destroyed/60`  | Flew a supercarrier               |
| `AWOX`   | `text-yellow-400 bg-yellow-400/15`           | Killed a corpmate                 |
| `GANKER` | `text-purple-400 bg-purple-400/15`           | Lost a ship to CONCORD in highsec |

- [ ] **Step 4:** `yarn workspace frontend test PilotFlagBadges IntelLocalPanel` PASS; frontend build temiz.
- [ ] **Step 5: Commit** — `feat(intel): badges for the new pilot flags`

### Task 3: Son kontrol

- [ ] `qa` ajanı tam seti arka planda çalıştırır; tek bir taze inceleyici dalı gözden geçirir; bulgular tek turda düzeltilir.
- [ ] Kullanıcı bakar: `/intel` Local raporu ve bir killmail sayfasındaki kurban rozetleri.
