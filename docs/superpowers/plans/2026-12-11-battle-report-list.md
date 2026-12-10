# Battle Report listesi — uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kaydedilmiş Battle Report'ları listeleyen `/battle-reports` sayfası
ve menüden doğrudan bağlantı.

**Architecture:** `battle_reports`'a üç nullable istatistik kolonu eklenir;
oluşturmada yazılır, rapor okundukça güncellenir. Liste yalnızca bu tabloyu
okuyan, Redis'te 60 s önbelleklenen bir service'ten gelir; takım birimleri
kayıtlı `teams` JSON'undan, adlar DataLoader'larla çözülür.

**Tech Stack:** Prisma + PostgreSQL, GraphQL Yoga, Redis, Next.js App
Router, Apollo, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-11-battle-report-list-design.md`

## Global Constraints

- Branch: `feat/battle-report`. Commit mesajları İngilizce, Claude
  attribution yok.
- Yarn, asla npm. Generated dosyalar elle düzenlenmez; codegen çalıştırılır
  (önce backend, sonra frontend).
- `prisma migrate dev` / `migrate reset` / `db push --force-reset` yasak.
  Migration `backend/prisma/CLAUDE.md` prosedürüyle; satır sayıları öncesi
  ve sonrası.
- Kolonlar: `kills INTEGER`, `pilots INTEGER`, `isk_destroyed DOUBLE
PRECISION`, hepsi nullable.
- Sayfa boyutu sabit 25; `page < 1` → 1. Sıra `created_at DESC, id`.
- Önbellek anahtarı `battle-report:list:{page}`, TTL 60 s.
- Tanımlar rapor sayfasının `summary`'siyle aynı: kills = `raw.killCount`,
  pilots = `raw.pilots.length`, iskDestroyed = birimlerin `iskLost`
  toplamı.
- Tüm saatler UTC. Flat tasarım: `rounded-*` yok. UI metinleri İngilizce.
- Resolver'lar yalnızca service çağırır; ilişki alanları DataLoader ile.

## Review Focus

1. Hiç raporu olmayan veritabanı → boş liste, `totalPages` 0 ya da 1 ve
   sayfa "No battle reports yet" gösterir (Görev 2 ve 4'te test).
2. İstatistikleri `null` olan eski satır → liste "—" gösterir, hata vermez
   (Görev 3 ve 4'te test).
3. Son sayfadan büyük `page` → boş `items`, doğru `pageInfo`, hata yok
   (Görev 2'de test).
4. Rapor okunduğunda değerler değişmemişse veritabanına yazma olmaz
   (`IS DISTINCT FROM` koşulu; Görev 2'de test).
5. Bir takımda 4'ten fazla birim → 4 logo ve `+N` (Görev 4'te test).

---

### Görev 1: Migration ve Prisma modeli

**Files:**

- Modify: `backend/prisma/schema/battleReport.prisma`
- Create: `backend/prisma/migrations/<timestamp>_battle_report_stats/migration.sql`

**Interfaces:**

- Produces: `BattleReport` modelinde `kills Int?`, `pilots Int?`,
  `isk_destroyed Float?`.

- [ ] **Step 1:** Modele üç alanı ekle, yorumla (oluşturmada yazılır, okumada
      güncellenir; liste içindir).
- [ ] **Step 2:** `database` agent'ı ile `backend/prisma/CLAUDE.md`
      prosedürü: satır sayıları kaydı, `migrate diff`, yalnızca üç
      `ALTER TABLE "battle_reports" ADD COLUMN` kalacak şekilde SQL,
      `migrate deploy`, satır sayıları yeniden.
      Beklenen: hiçbir tablonun satır sayısı düşmemiş.
- [ ] **Step 3:** `yarn workspace backend prisma generate` ve
      `yarn workspace backend build` geçer.
- [ ] **Step 4: Commit** — `feat(battle-report): store kill, pilot and ISK totals on reports`

### Görev 2: Service — istatistik yazma, güncelleme, liste

**Files:**

- Modify: `backend/src/services/battle-report/battle-report.service.ts`
- Create: `backend/src/services/battle-report/battle-report-list.service.ts`
- Test: `backend/src/services/battle-report/battle-report.service.spec.ts`,
  `backend/src/services/battle-report/battle-report-list.service.spec.ts`

**Interfaces:**

- Consumes: Görev 1'in kolonları.
- Produces:
  - `battleStats(raw: BattleRaw): { kills: number; pilots: number; iskDestroyed: number }`
  - `syncBattleReportStats(id: string, raw: BattleRaw): Promise<void>`
  - `listBattleReports(page: number): Promise<BattleReportListPage>`
  - `interface BattleReportListItem { id: string; createdAt: Date; ranges: BattleRange[]; teams: Teams; kills: number | null; pilots: number | null; iskDestroyed: number | null }`
  - `interface BattleReportListPage { items: BattleReportListItem[]; currentPage: number; totalPages: number; totalCount: number }`
  - `BATTLE_REPORT_PAGE_SIZE = 25`

- [ ] **Step 1: Failing testler**
  - `battleStats`: `killCount: 3`, iki pilot, birim `iskLost` 100 ve 250 →
    `{ kills: 3, pilots: 2, iskDestroyed: 350 }`.
  - `createBattleReport` upsert'ün `create`'i `kills`, `pilots`,
    `isk_destroyed`'ı içerir.
  - `syncBattleReportStats('abc', raw)` `$executeRaw`'ı bir kez çağırır;
    SQL `IS DISTINCT FROM` içerir (değişmeyen satıra yazmama koşulu).
  - `listBattleReports(0)` sayfa 1'i ister (`skip: 0, take: 25`).
  - `listBattleReports(3)`, `count` 30 iken → `items: []`,
    `currentPage: 3`, `totalPages: 2`, `totalCount: 30`.
  - Önbellekte değer varsa Prisma çağrılmaz; yoksa
    `redis.setex('battle-report:list:1', 60, …)`.
  - `null` istatistikli satır `kills: null` olarak döner.
- [ ] **Step 2:** `yarn workspace backend vitest run src/services/battle-report` → yeni testler FAIL.
- [ ] **Step 3:** Uygula. `listBattleReports`: `findMany` (`orderBy:
[{ created_at: 'desc' }, { id: 'asc' }]`) ve `count` paralel; satırlar
      `deserializeRanges` ile; `createdAt` önbellekte ISO string olarak
      saklanıp `Date`'e çevrilir. `syncBattleReportStats`: tek
      `UPDATE … WHERE id = $1 AND (kills IS DISTINCT FROM $2 OR …)`.
- [ ] **Step 4:** Testler PASS, `yarn workspace backend build` geçer.
- [ ] **Step 5: Commit** — `feat(battle-report): list saved reports and keep their totals current`

### Görev 3: GraphQL

**Files:**

- Modify: `backend/src/schemas/BattleReport.graphql`,
  `backend/src/resolvers/battle-report/{queries,fields,index}.ts`,
  `backend/src/resolvers/index.ts`, `backend/codegen.ts`,
  `backend/src/config/cache.ts`
- Test: `backend/src/resolvers/battle-report/fields.spec.ts`

**Interfaces:**

- Consumes: Görev 2.
- Produces (schema):

```graphql
extend type Query {
  battleReports(page: Int): BattleReportList!
}
type BattleReportList {
  items: [BattleReportListItem!]!
  pageInfo: PageInfo!
}
type BattleReportListItem {
  id: ID!
  createdAt: String!
  start: String! # en erken aralık başlangıcı
  end: String! # en geç aralık bitişi
  solarSystems: [SolarSystem!]! # tekrarsız, kayıttaki sırayla
  teamA: [BattleReportTeamUnit!]!
  teamB: [BattleReportTeamUnit!]!
  kills: Int
  pilots: Int
  iskDestroyed: Float
}
type BattleReportTeamUnit {
  key: String!
  alliance: Alliance
  corporation: Corporation
  character: Character
}
```

- [ ] **Step 1: Failing testler** (`fields.spec.ts`)
  - `start`/`end`: iki aralık (10:00–11:00 ve 09:30–10:30) →
    `09:30…Z` ve `11:00…Z`.
  - `teamA`: `['alliance:1', 'corporation:2', 'character:3']` →
    sırasıyla yalnızca ilgili id'si dolu birimler; `alliance` alanı
    DataLoader'dan gelir.
  - `summary` alanı `syncBattleReportStats`'ı raporun id'si ve ham veriyle
    çağırır.
- [ ] **Step 2:** Testler FAIL.
- [ ] **Step 3:** Şema + resolver'lar; `pageInfo`'da `hasNextPage =
currentPage < totalPages`, `hasPreviousPage = currentPage > 1`.
      Birim anahtarı ayrıştırması `team-split`/rules ile aynı biçim
      (`tür:id`). `cache.ts`'e `'Query.battleReports': 0` (önbellek
      service'te). `yarn workspace backend codegen`.
- [ ] **Step 4:** Testler PASS, `build` geçer. Çalışan backend'e
      `{ battleReports(page: 1) { items { id kills } pageInfo { totalCount } } }`
      sorgusu ile doğrula.
- [ ] **Step 5: Commit** — `feat(battle-report): battleReports query`

### Görev 4: Frontend — liste sayfası ve menü

**Files:**

- Modify: `frontend/src/graphql/BattleReport.graphql`,
  `frontend/src/components/Header/navItems.ts`,
  `frontend/src/components/Header/navItems.spec.ts`,
  `frontend/src/components/Footer/Footer.tsx`,
  `frontend/src/components/BattleReport/index.ts`
- Create: `frontend/src/app/battle-reports/page.tsx`,
  `frontend/src/components/BattleReport/ReportListRow.tsx` (+ spec)

**Interfaces:**

- Consumes: Görev 3'ün şeması (`yarn workspace frontend codegen` sonrası
  `useBattleReportsQuery`).

- [ ] **Step 1: Failing testler**
  - `ReportListRow`: sistem adları virgülle; `Dec 5, 15:00–17:00 UTC (2h)`
    biçimi (mevcut `battleReport` yardımcıları); 6 birimli takımda 4 logo
    ve `+2`; `kills: null` → `—`; satır `/battle-reports/{id}`'e bağlanır.
  - `navItems.spec.ts`: `INTEL` yerine `TOOLS` grubu, öğeler
    `/intel` ve `/battle-reports`, `match` ikisini de kapsar.
- [ ] **Step 2:** Testler FAIL.
- [ ] **Step 3:** Uygula.
  - Sayfa: `?page=` URL'de (alliances sayfasıyla aynı desen), `Paginator`,
    başlıkta `New battle report` düğmesi, boşken `No battle reports yet`.
  - Footer'ın `tools` kolonuna `Intel` ve `Battle Reports`.
  - Logolar sitedeki mevcut EVE görsel bileşeniyle; `rounded-*` yok.
- [ ] **Step 4:** İlgili testler PASS; `codegen`, `lint` (sayı 124'ü
      geçmez, yeni dosya yok listede) ve `build` geçer.
- [ ] **Step 5: Commit** — `feat(battle-report): list page and nav link`
