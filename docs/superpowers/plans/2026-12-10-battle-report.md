# Battle Report — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Amaç:** Sistem + zaman aralıklarından kalıcı, paylaşılabilir bir Battle
Report oluşturmak; tarafları otomatik ayırmak; takım özetini, pilotları,
gemileri ve zaman çizelgesini göstermek.

**Mimari:** `battle_reports` tablosu yalnızca kanonik aralıkları ve
oluşturma anındaki takım ayrımını tutar. Backend, aralıklardaki killmail'leri
**birim** (alliance / corp / NPC-corp pilotu) düzeyinde toplanmış ham veriye
çevirir ve Redis'te tutar. Takım toplamları istemcide, birim toplamlarının
toplamı olarak hesaplanır; böylece kullanıcı bir birimi taşıdığında sunucuya
gidilmez ve takım-toplam mantığı tek yerde (frontend) yaşar. Takım ayrımı
algoritması yalnızca backend'dedir.

**Teknoloji:** GraphQL Yoga, Prisma `$queryRaw`, Redis, DataLoader, Next.js
App Router, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-10-battle-report-design.md`

## Genel Kısıtlar

- Bütün saatler UTC. Girdi ISO 8601 ve `Z` ile bitmek zorunda; SQL'e
  `Date` olarak bağlanır, `now()`'a güvenilmez.
- Sınırlar: 1–5 aralık; her aralıkta `start < end`; kanonik aralıkların toplam
  süresi ≤ 24 saat; kill sayısı 1–5000. Aşım → `BAD_USER_INPUT`.
- NPC corp: `1_000_000 ≤ corporation_id ≤ 1_999_999`.
- Birim anahtarı: `alliance:{id}` | `corporation:{id}` | `character:{id}`
  (alliance'sız NPC-corp pilotu).
- Ham veri önbelleği: anahtar `battle-report:raw:{ranges_hash}`; son aralığın
  bitişi şimdiden 24 saatten yeniyse 300 s, değilse 3600 s.
- Response cache: `'Query.battleReport': 0`.
- Oluşturmanın istek sınırı: `server.ts:104`'teki genel `createRateLimitPlugin`
  her isteğe zaten uygulanıyor; ek kod yok.
- `prisma migrate dev` yok; migration `backend/prisma/CLAUDE.md` yöntemiyle.
- Resolver'da veritabanı sorgusu yok; okuma yolu düz `async function` service.
- `::BIGINT` → `Number()`; önbellekten önce.
- `rounded-*` yok. Bileşenlerde iş mantığı yok, `utils/`'te.
- Commit mesajları İngilizce, Claude imzası yok.

## İnceleme Odağı

1. **Kayıtta olmayan birim:** oluşturmadan sonra gelen bir kill yeni bir
   alliance getirir → rapor açılır, alliance bir takımda görünür, kayıt
   değişmez. (Görev 3 ve Görev 6'da test.)
2. **Yalnızca yapı kaybı olan çatışma:** victim'ı `character_id` boş, oyuncu
   corp'lu bir Astrahus → kill sayılır, kaybı corp'un birimine yazılır; pilot
   listesinde victim satırı yok. (Görev 4'te test.)
3. **Aynı sistem, çakışan iki aralık:** 13:00–14:00 ve 13:30–15:00 → tek
   aralığa birleşir, kill iki kez sayılmaz, aynı hash. (Görev 2'de test.)
4. **Bir taraf hiç kayıp vermemiş:** verimlilik %100 / %0, sıfıra bölme yok;
   iki takımın da kaybı 0 → verimlilik `null`. (Görev 7'de test.)
5. **`Z`'siz saat:** `2026-12-08T12:00` → `BAD_USER_INPUT`, yerel saat
   olarak yorumlanmaz. (Görev 2'de test.)

---

### Görev 1: `battle_reports` tablosu

**Dosyalar:**

- Oluştur: `backend/prisma/schema/battleReport.prisma`
- Oluştur: `backend/prisma/migrations/<UTC zaman>_battle_reports/migration.sql`

**Arayüzler:**

- Üretir: Prisma modeli `BattleReport { id String @id; ranges Json; ranges_hash String @unique; teams Json; created_at DateTime @default(now()) @db.Timestamptz }`, `@@map("battle_reports")`.

- [ ] **Adım 1:** Modeli yaz.
- [ ] **Adım 2:** `database` agent'ına ver: `backend/prisma/CLAUDE.md`
      yöntemiyle (satır sayıları → `migrate diff` → beş tablonun `DROP`'ları
      silinir → `migrate deploy` → `prisma generate` → satır sayıları tekrar).
      Beklenen: migration yalnızca `CREATE TABLE "battle_reports"` ve unique
      index içerir; beş tablonun sayıları düşmemiş.
- [ ] **Adım 3:** `yarn workspace backend build` → hata yok.
- [ ] **Adım 4: Commit** — `feat(battle-report): add battle_reports table`

### Görev 2: Aralık doğrulama, kanonik biçim, hash ve rapor ID'si

**Dosyalar:**

- Oluştur: `backend/src/services/battle-report/ranges.ts`
- Test: `backend/src/services/battle-report/ranges.spec.ts`
- Oluştur: `backend/src/services/report-id.ts` (Intel'deki `newReportId`
  buraya taşınır; `intel-share.service.ts` buradan import eder, davranış aynı)

**Arayüzler:**

- Üretir:
  - `interface BattleRange { systemId: number; start: Date; end: Date }`
  - `parseRanges(input: { systemId: number; start: string; end: string }[]): BattleRange[]`
    — kanonik dizi döner, kural ihlalinde `GraphQLError` (`BAD_USER_INPUT`).
  - `rangesHash(ranges: BattleRange[]): string` — kanonik JSON'un sha256 hex'i.
  - `serializeRanges(ranges): { systemId: number; start: string; end: string }[]` ve tersi `deserializeRanges`.
  - `newReportId(): string` (10 karakter base62).

Kanonik biçim: `systemId`, sonra `start` sırasına dizilir; aynı sistemde
çakışan ya da uç uca değen aralıklar birleşir. Süre sınırı birleşmiş
aralıklara uygulanır. Sistemin varlığı burada değil, Görev 5'te kontrol edilir.

- [ ] **Adım 1: Başarısız testleri yaz** —
  - `merges overlapping ranges in one system`: `[{30004798, 13:00, 14:00}, {30004798, 13:30, 15:00}]` → tek aralık 13:00–15:00.
  - `keeps the same system at separate times apart`: 12:00–13:00 ve 14:00–15:00 → iki aralık.
  - `orders by system then start` ve aynı girdinin farklı sıralamaları için `rangesHash` eşit.
  - `rejects`: 0 aralık, 6 aralık, `start >= end`, `Z`'siz saat, geçersiz tarih, birleşik toplam 24 saat + 1 dakika — hepsi `extensions.code === 'BAD_USER_INPUT'`.
  - `accepts exactly 24 hours`.
- [ ] **Adım 2:** `yarn workspace backend test src/services/battle-report/ranges.spec.ts` → FAIL.
- [ ] **Adım 3:** Uygula; `newReportId`'yi taşı.
- [ ] **Adım 4:** Aynı test + `yarn workspace backend test src/services/intel` → PASS.
- [ ] **Adım 5: Commit** — `feat(battle-report): validate and canonicalise ranges`

### Görev 3: Takım ayrımı algoritması

**Dosyalar:**

- Oluştur: `backend/src/services/battle-report/team-split.ts`
- Test: `backend/src/services/battle-report/team-split.spec.ts`
- Oluştur: `backend/docs/battle-report/rules.md` (birim, NPC ve ayrım
  kuralları; kodla birlikte değişir — `docs/intel/pilot-flags.md` gibi)

**Arayüzler:**

- Üretir:
  - `interface Teams { a: string[]; b: string[] }`
  - `interface HostilityEdge { a: string; b: string; weight: number }`
  - `splitTeams(units: { key: string; size: number }[], edges: HostilityEdge[], fixed?: Teams): Teams`

Algoritma (spec'teki gibi):

```
fixed varsa: fixed'teki birimler yerinde kalır, hiçbir turda taşınmaz.
sıra = fixed'te olmayan birimler, size azalan, eşitlikte key artan
her birim u için:
  h(T) = u ile T takımındaki birimler arasındaki kenar ağırlıkları toplamı
  d = h(A) - h(B)
  d > 0 → B;  d < 0 → A;  d = 0 → A boşsa A, değilse size toplamı küçük olan
iyileştirme: en fazla 10 tur; her turda fixed olmayan her birim için
  karşı takıma geçince takım içi düşmanlık azalıyorsa geçir; tur değişiklik
  yapmazsa dur.
a == b kenarları yok sayılır. Çıktıdaki diziler key'e göre sıralı.
```

- [ ] **Adım 1: Başarısız testleri yaz** —
  - `separates two alliances that shoot each other`.
  - `puts allies who share targets together`: X↔Z ve Y↔Z kenarları → X ve Y aynı takım, Z karşıda.
  - `third party joins the side it fought less`.
  - `ignores self edges` (awox).
  - `units without edges go to the smaller team`.
  - `refinement fixes a greedy mistake`: sırayla yerleşince yanlış düşen bir birimin iyileştirmeyle doğru tarafa geçtiği bir fixture.
  - `keeps fixed units in place and only places new ones`.
  - `is deterministic`: aynı girdi, karışık sırada → aynı çıktı.
- [ ] **Adım 2:** `yarn workspace backend test src/services/battle-report/team-split.spec.ts` → FAIL.
- [ ] **Adım 3:** Uygula; `rules.md`'yi yaz.
- [ ] **Adım 4:** Aynı test → PASS.
- [ ] **Adım 5: Commit** — `feat(battle-report): split units into two teams`

### Görev 4: Ham veri service'i

**Dosyalar:**

- Oluştur: `backend/src/services/battle-report/battle-report-data.service.ts`
- Oluştur: `backend/src/services/battle-report/types.ts`
- Test: `backend/src/services/battle-report/battle-report-data.service.spec.ts`

**Arayüzler:**

- Tüketir: `BattleRange`, `rangesHash` (Görev 2), `HostilityEdge` (Görev 3).
- Üretir (`types.ts`):

```ts
interface BattleUnit {
  key: string;
  allianceId: number | null;
  corporationId: number | null;
  characterId: number | null;
  pilots: number;
  iskLost: number;
  shipsLost: number;
  damageDealt: number;
}
interface BattlePilotShip {
  shipTypeId: number;
  damageDealt: number;
  kills: number;
  lossValue: number | null;
  lossKillmailId: number | null;
}
interface BattlePilot {
  characterId: number;
  unitKey: string;
  corporationId: number;
  allianceId: number | null;
  ships: BattlePilotShip[];
}
interface BattleShip {
  unitKey: string;
  shipTypeId: number;
  pilots: number;
  lost: number;
  iskLost: number;
}
interface BattleLoss {
  killmailId: number;
  time: string;
  unitKey: string;
  characterId: number | null;
  corporationId: number;
  allianceId: number | null;
  shipTypeId: number;
  value: number;
}
interface BattleRaw {
  killCount: number;
  firstKillAt: string | null;
  lastKillAt: string | null;
  systemIds: number[];
  units: BattleUnit[];
  pilots: BattlePilot[];
  ships: BattleShip[];
  losses: BattleLoss[];
  edges: HostilityEdge[];
}
```

- Üretir (service): `getBattleRaw(ranges: BattleRange[], now: Date): Promise<BattleRaw>` ve `countBattleKills(ranges: BattleRange[]): Promise<number>`.

Sorgu: kill kümesi `killmails` üzerinde, her aralık için
`(solar_system_id = $s AND killmail_time >= $start AND killmail_time < $end)`
koşullarının `OR`'u (`Prisma.join`), index `(solar_system_id, killmail_time)`
kullanılır. Victim'ı `character_id IS NULL` ve NPC corp olan kill'ler kümeden
çıkar. Saldırganlardan `character_id IS NULL` ve NPC corp (ya da corp'u boş)
olanlar yok sayılır. `character_id IS NULL` oyuncu-corp saldırganı birimin
`damageDealt`'ine girer, `pilots`'a ve pilot listesine girmez. Victim'ın
`character_id`'si boşsa (yapı) kayıp birime ve `losses`'a girer, pilot listesine
girmez. Kayıp değeri `killmails.total_value`. Kenar: her kill'de victim birimi
ile her farklı saldırgan birimi arasında ağırlık 1. Gruplamayı SQL'de mi
JS'te mi yapacağın serbest; birden fazla sorgu da olur, ama kill başına sorgu
olmaz. Önbellek Genel Kısıtlar'daki anahtar ve TTL'le; `now` TTL kararında kullanılır.

- [ ] **Adım 1: Başarısız testleri yaz** (`$queryRaw` ve `redis` mock'lu, `intel-pilot-stats.service.spec.ts` kalıbı) —
  - `unit key`: alliance'lı → `alliance:`; alliance'sız oyuncu corp → `corporation:`; alliance'sız NPC corp pilotu → `character:`.
  - `structure loss counts for the corp but adds no pilot`.
  - `npc attackers are ignored, structure attackers add damage only`.
  - `pilot flying two ships has two ship entries`.
  - `edges skip same-unit pairs`.
  - `bigint columns become numbers` (`JSON.stringify` atmaz).
  - `serves from cache`; `ttl 300 when last range ended within 24h, else 3600`.
- [ ] **Adım 2:** `yarn workspace backend test src/services/battle-report/battle-report-data.service.spec.ts` → FAIL.
- [ ] **Adım 3:** Uygula.
- [ ] **Adım 4:** `database` agent'ına, gerçek bir sistem ve 2 saatlik
      aralıkta service'in kill-kümesi SQL'ini ve düz bir
      `SELECT COUNT(*) FROM killmails …` sorgusunu (NPC victim hariç) çalıştırt.
      Beklenen: iki sayı eşit.
- [ ] **Adım 5:** Aynı test → PASS; `yarn workspace backend build` → temiz.
- [ ] **Adım 6: Commit** — `feat(battle-report): aggregate a battle's killmails per unit`

### Görev 5: Rapor oluşturma ve okuma service'i

**Dosyalar:**

- Oluştur: `backend/src/services/battle-report/battle-report.service.ts`
- Test: `backend/src/services/battle-report/battle-report.service.spec.ts`

**Arayüzler:**

- Tüketir: Görev 2, 3, 4.
- Üretir:
  - `interface StoredBattleReport { id: string; createdAt: Date; ranges: BattleRange[]; rangesHash: string; teams: Teams }`
  - `createBattleReport(input: { systemId: number; start: string; end: string }[], now: Date): Promise<StoredBattleReport>`
  - `loadBattleReport(id: string): Promise<StoredBattleReport | null>` — ID kalıbı tutmazsa sorgusuz `null`.
  - `resolveTeams(saved: Teams, raw: BattleRaw): Teams` — `splitTeams(raw.units, raw.edges, saved)`; ham veride olmayan kayıtlı birimler çıktıdan düşer.

`createBattleReport` sırası: `parseRanges` → sistemler `solar_systems`'ta mı
(yoksa `BAD_USER_INPUT`, mesajda eksik ID) → `rangesHash` ile mevcut kayıt
varsa onu dön → `countBattleKills` (0 ya da > 5000 → `BAD_USER_INPUT`) →
`getBattleRaw` → `splitTeams` → `prisma.battleReport.upsert` (`where:
{ ranges_hash }`, `update: {}`), yarışta da tek satır kalır.

- [ ] **Adım 1: Başarısız testleri yaz** —
  - `returns the existing report for the same ranges` (insert çağrılmaz).
  - `rejects an unknown system`, `rejects zero kills`, `rejects 5001 kills`.
  - `stores the automatic split`.
  - `loadBattleReport returns null for a malformed id without querying`.
  - `resolveTeams places a unit the saved teams do not know` ve `drops saved units missing from the data`.
- [ ] **Adım 2:** `yarn workspace backend test src/services/battle-report/battle-report.service.spec.ts` → FAIL.
- [ ] **Adım 3:** Uygula.
- [ ] **Adım 4:** Aynı test → PASS.
- [ ] **Adım 5: Commit** — `feat(battle-report): create and load battle reports`

### Görev 6: GraphQL şeması ve resolver'lar

**Dosyalar:**

- Oluştur: `backend/src/schemas/BattleReport.graphql`
- Oluştur: `backend/src/resolvers/battle-report/{index,queries,mutations,fields}.ts`
- Test: `backend/src/resolvers/battle-report/fields.spec.ts`
- Değiştir: `backend/src/resolvers/index.ts` (Query, Mutation, tip resolver'ları)
- Değiştir: `backend/src/services/dataloaders.ts` (`battleReportRaw` loader)
- Değiştir: `backend/src/config/cache.ts` (`'Query.battleReport': 0`, Intel satırlarının yanına, aynı gerekçe yorumu)

**Arayüzler:**

- Tüketir: Görev 4, 5.
- Üretir (şema; her tip ve alana açıklama):

```graphql
extend type Query {
  battleReport(id: ID!): BattleReport
}
extend type Mutation {
  createBattleReport(ranges: [BattleReportRangeInput!]!): BattleReport!
}
input BattleReportRangeInput {
  solarSystemId: Int!
  start: String!
  end: String!
}
type BattleReport {
  id: ID!
  createdAt: String!
  ranges: [BattleReportRange!]!
  summary: BattleReportSummary!
  teams: BattleReportTeams!
  units: [BattleReportUnit!]!
  pilots: [BattleReportPilot!]!
  ships: [BattleReportShip!]!
  losses: [BattleReportLoss!]!
}
type BattleReportRange {
  solarSystem: SolarSystem!
  start: String!
  end: String!
}
type BattleReportSummary {
  killCount: Int!
  pilotCount: Int!
  iskLost: Float!
  firstKillAt: String
  lastKillAt: String
}
type BattleReportTeams {
  a: [String!]!
  b: [String!]!
}
type BattleReportUnit {
  key: String!
  alliance: Alliance
  corporation: Corporation
  character: Character
  pilots: Int!
  iskLost: Float!
  shipsLost: Int!
  damageDealt: Int!
}
type BattleReportPilot {
  character: Character!
  unitKey: String!
  corporation: Corporation!
  alliance: Alliance
  ships: [BattleReportPilotShip!]!
}
type BattleReportPilotShip {
  shipType: Type!
  damageDealt: Int!
  kills: Int!
  lossValue: Float
  lossKillmailId: Int
}
type BattleReportShip {
  unitKey: String!
  shipType: Type!
  pilots: Int!
  lost: Int!
  iskLost: Float!
}
type BattleReportLoss {
  killmailId: Int!
  time: String!
  unitKey: String!
  character: Character
  corporation: Corporation!
  alliance: Alliance
  shipType: Type!
  value: Float!
}
```

Resolver'lar: `battleReport` → `loadBattleReport`; `createBattleReport` →
`createBattleReport(ranges, new Date())`. `summary`, `teams`, `units`,
`pilots`, `ships`, `losses` alan resolver'larıdır; hepsi
`context.loaders.battleReportRaw.load(report)` üzerinden ham veriyi alır
(loader `cacheKeyFn: r => r.rangesHash`, istek başına bir hesaplama).
`teams` → `resolveTeams`. İsimler mevcut `alliance`, `corporation`,
`character`, `type`, `solarSystem` loader'larıyla; tarih alanları
`intel/fields.ts`'teki gibi string'e çevrilir. `summary.pilotCount` =
`pilots.length`.

- [ ] **Adım 1:** Şemayı yaz; `yarn workspace backend codegen` → başarılı.
- [ ] **Adım 2: Başarısız testleri yaz** — `fields.spec.ts`: alanlar ham veriyi loader'dan bir kez alır; `teams` yeni birimi yerleştirir; `character` boş kayıpta `null`.
- [ ] **Adım 3:** `yarn workspace backend test src/resolvers/battle-report` → FAIL.
- [ ] **Adım 4:** Resolver'ları, loader'ı ve cache satırını yaz; `index.ts`'e bağla.
- [ ] **Adım 5:** Test → PASS; `yarn workspace backend build` → temiz.
- [ ] **Adım 6:** Arka uç çalışırken gerçek bir sistem ve saatle
      `createBattleReport`, ardından dönen ID ile `battleReport { summary teams units { key pilots iskLost } }` sorgusu. Beklenen: iki takım dolu, `killCount` Görev 4'ün sayısıyla aynı; aynı mutation tekrarı aynı ID'yi döner.
- [ ] **Adım 7: Commit** — `feat(battle-report): battleReport query and createBattleReport mutation`

### Görev 7: Frontend belgeleri ve takım hesapları

**Dosyalar:**

- Oluştur: `frontend/src/graphql/BattleReport.graphql` (`BattleReport(id)` sorgusu, sayfanın kullandığı bütün alanlar; `CreateBattleReport` mutation'ı yalnızca `id` döner)
- Oluştur: `frontend/src/utils/battleReport.ts`
- Test: `frontend/src/utils/battleReport.spec.ts`

**Arayüzler:**

- Tüketir: Görev 6 şeması (`yarn workspace frontend codegen` ile tipler).
- Üretir:
  - `type Side = 'a' | 'b'`
  - `moveUnit(teams: Teams, key: string): Teams` — birimi karşı takıma taşır.
  - `sideOf(teams: Teams, key: string): Side`
  - `teamTotals(units, teams): Record<Side, { pilots: number; iskLost: number; shipsLost: number; damageDealt: number; efficiency: number | null }>` — verimlilik `karşı kayıp / (kendi + karşı)`, ikisi de 0 ise `null`.
  - `bySide<T extends { unitKey: string }>(rows: T[], teams: Teams): Record<Side, T[]>`
  - `battleReportNewUrl(systemId: number, killmailTime: string): string` — `/battle-reports/new?system=…&start=…&end=…`, kill saatinin −1 / +1 saati, UTC ISO.
  - `rangeFromSearchParams(params: URLSearchParams): { systemId: number; start: string; end: string } | null`

- [ ] **Adım 1:** Belgeyi yaz; `yarn workspace backend codegen` ardından `yarn workspace frontend codegen` → başarılı.
- [ ] **Adım 2: Başarısız testleri yaz** — takım toplamları birimlerin toplamı; `moveUnit` iki kez → başa döner; verimlilik: bir taraf 0 kayıp → 1 ve 0, ikisi 0 → `null`; `battleReportNewUrl('…T13:19:07Z')` → start `12:19:07Z`, end `14:19:07Z`; `rangeFromSearchParams` eksik parametrede `null`.
- [ ] **Adım 3:** `yarn workspace frontend test src/utils/battleReport.spec.ts` → FAIL.
- [ ] **Adım 4:** Uygula.
- [ ] **Adım 5:** Test → PASS.
- [ ] **Adım 6: Commit** — `feat(battle-report): frontend documents and team totals`

### Görev 8: Oluşturma sayfası

**Dosyalar:**

- Oluştur: `frontend/src/app/battle-reports/new/page.tsx`
- Oluştur: `frontend/src/components/BattleReport/RangeRowsForm.tsx`
- Test: `frontend/src/components/BattleReport/RangeRowsForm.spec.tsx`

**Arayüzler:**

- Tüketir: `rangeFromSearchParams`, `CreateBattleReport` mutation hook'u.
- Üretir: `RangeRowsForm({ initial, onSubmit, submitting, error })`; `onSubmit(rows: { systemId: number; start: string; end: string }[])`.

Her satır: sistem seçici (mevcut `solarSystems(filter: { search })`
sorgusuyla; `SolarSystemFilterForm.tsx` başlangıç noktası), başlangıç ve
bitiş (UTC, kullanıcı `YYYY-MM-DD HH:mm` görür), sil düğmesi. "+" 5 satırda
pasif. Sunucunun `BAD_USER_INPUT` mesajı formun altında gösterilir. Başarıda
`/battle-reports/{id}`'ye yönlenir.

- [ ] **Adım 1: Başarısız testleri yaz** — "+" yeni satır ekler ve 5'te pasifleşir; satır silinir (son satır silinemez); `initial` ile ön dolu açılır; gönderimde saatler `Z`'li ISO olur.
- [ ] **Adım 2:** `yarn workspace frontend test src/components/BattleReport` → FAIL.
- [ ] **Adım 3:** Uygula.
- [ ] **Adım 4:** Test → PASS; `yarn workspace frontend build` → başarılı.
- [ ] **Adım 5: Commit** — `feat(battle-report): create page with multiple system and time rows`

### Görev 9: Rapor sayfası

**Dosyalar:**

- Oluştur: `frontend/src/app/battle-reports/[id]/page.tsx`
- Oluştur: `frontend/src/components/BattleReport/{TeamCard,PilotsTab,ShipsTab,TimelineTab}.tsx` ve `index.ts`
- Test: `frontend/src/components/BattleReport/TeamCard.spec.tsx`

**Arayüzler:**

- Tüketir: `useBattleReportQuery`, Görev 7'deki fonksiyonlar.
- Üretir: `TeamCard({ side, totals, units, onMove })`.

Sayfa `teams`'i yerel state'e alır; `onMove` → `moveUnit`; hiçbir şey
kaydedilmez. Başlık: aralıklar (sistem adı, güvenlik, bölge, UTC saatler),
gerçek süre (`firstKillAt`–`lastKillAt`), toplam kayıp, pilot, kill. İki
takım kartı yan yana; altta üç sekme. Pilotlar: kayıp değeri azalan, sonra
hasar azalan. Gemiler: (takım, gemi tipi) başına pilot, kayıp, ISK.
Zaman çizelgesi: kayıplar zamana göre, iki sütun, her satır killmail'e link.
Rapor yoksa "bulunamadı" mesajı. Görsel düzen mevcut tasarım diliyle,
`rounded-*` yok.

- [ ] **Adım 1: Başarısız test yaz** — `TeamCard` okla `onMove(key)` çağırır; toplamları ve birim adlarını gösterir.
- [ ] **Adım 2:** `yarn workspace frontend test src/components/BattleReport` → FAIL.
- [ ] **Adım 3:** Uygula.
- [ ] **Adım 4:** Test → PASS; `yarn workspace frontend lint` (sayı main'deki 141'i geçmez, dokunulan dosya listede yok); `yarn workspace frontend build` → başarılı.
- [ ] **Adım 5: Commit** — `feat(battle-report): report page with teams, pilots, ships and timeline`

### Görev 10: Killmail sayfasından kısayol

**Dosyalar:**

- Değiştir: `frontend/src/app/killmails/[id]/page.tsx`
- Test: `frontend/src/app/killmails/[id]/page.spec.tsx` (mevcut)

**Arayüzler:**

- Tüketir: `battleReportNewUrl`.

- [ ] **Adım 1: Başarısız test yaz** — sayfa `battleReportNewUrl(systemId, killmailTime)` adresine giden "Battle Report" linkini gösterir.
- [ ] **Adım 2:** `yarn workspace frontend test src/app/killmails` → FAIL.
- [ ] **Adım 3:** Linki ekle (gerekirse belgeye sistem ID'si).
- [ ] **Adım 4:** Test → PASS; `yarn workspace frontend build` → başarılı.
- [ ] **Adım 5:** Tam set `qa` agent'ında: `yarn test`, backend `build`, iki codegen, frontend `lint` ve `build`, değişen dosyalarda `prettier --check`.
- [ ] **Adım 6: Commit** — `feat(battle-report): link killmail pages to a new battle report`
