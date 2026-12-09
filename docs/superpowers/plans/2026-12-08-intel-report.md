# Intel Report Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Amaç:** D-scan ve Local yapıştırmalarını analiz edip pilot başına killmail
istihbaratıyla gösteren, isteğe bağlı olarak Redis'te süreli bir linkle
paylaşılabilen `/intel` sayfası.

**Mimari:** Saf bir parser (`utils/`) metni D-scan satırlarına ve local
isimlerine ayırır. `services/intel/` altındaki düz fonksiyonlar veritabanıyla
eşleştirir ve sonucu üretir. Paylaşımda sonuç Redis'e TTL ile yazılır ve bir
daha değişmez. Yalnızca veritabanımızdaki veri kullanılır: kuyruk, worker ve
ESI çağrısı yok. Sonuç ID'leri saklar, isimler mevcut DataLoader'larla field
resolver'lardan gelir.

**Teknoloji:** TypeScript, GraphQL Yoga, Prisma `$queryRaw`, Redis (ioredis),
Vitest 5, Next.js App Router, Apollo Client.

**Spec:** `docs/superpowers/specs/2026-12-08-intel-report-design.md`

## Global Constraints

- Yarn, asla npm. `prisma migrate dev` yok, migration `backend/prisma/CLAUDE.md` prosedürüyle.
- ESI çağrısı yok. Rapor yalnızca veritabanını okur.
- Generated dosyalar elle düzenlenmez. `.graphql` değişince önce backend, sonra frontend codegen.
- Sınırlar: metin en fazla 200 000 bayt, D-scan en fazla 2000 satır, local en fazla 1500 isim.
- Pilot istatistik penceresi: son 30 gün, `killmail_time >= now - 30 gün`. Zamanlar UTC.
- Capital grup ID'leri: `[30, 485, 547, 659, 883, 902, 1538, 4594]` (Titan, Dreadnought, Carrier, Supercarrier, Capital Industrial Ship, Jump Freighter, Force Auxiliary, Lancer Dreadnought).
- Black Ops grup ID'si: `898`. Cyno modül tip ID'leri: `[21096, 28646, 52694]`.
- Kategoriler: gemi `6`, gök cismi `2`, istasyon `3`, yapı `65` ve `23`.
- Redis anahtarı: `intel:report:{id}`. Rapor ID'si 10 karakter base62, `crypto.randomBytes`.
- Paylaşım TTL'leri: `ONE_HOUR` 3600, `ONE_DAY` 86400 (varsayılan), `ONE_WEEK` 604800 sn.
- Pilot durumları: `FOUND` ve `UNKNOWN` ("Killreport'ta kaydı yok"). `UNKNOWN` pilotlar gruplara girmez.
- D-scan ↔ Local: harf duyarlı, kelime sınırında, 4 karakterden kısa isimler atlanır, en uzun isim kazanır.
- Frontend: `rounded-*` yok, hook/state kullanan dosyada `'use client'`.
- Commit mesajları İngilizce, Claude imzası yok.

## Review Focus

1. **Windows satır sonları (`\r\n`) ve sondaki boşluklar:** EVE istemcisi Windows'ta `\r\n` ile kopyalar. Parser satırları aynı biçimde tanımalı. Test Task 2'de.
2. **Aynı isim local'de iki kez:** iki kez yapıştırılan bir local, pilot sayısını iki katına çıkarmamalı. Test Task 2'de.
3. **Yalnızca D-scan ya da yalnızca local:** diğer yarı `null` gelmeli, sayfa tek sütunla düzgün görünmeli. Test Task 8'de.
4. **Süresi dolmuş ya da uydurma bir rapor ID'si:** `intelReport` hata değil `null` döner, sayfa "süresi dolmuş" mesajı gösterir. Test Task 7'de.
5. **Local'in tamamı kayıtsız isimlerden oluşuyor:** grup listesi boş, not "N pilot … dahil edilmedi" görünür, pilot istatistik sorgusu boş listeyle DB'ye gitmez. Test Task 6 ve 7'de.

---

## Dosya yapısı

| Dosya                                                                                             | Sorumluluk                                             |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `backend/prisma/schema/character.prisma` + yeni migration                                         | `@@index([name])`                                      |
| `backend/src/utils/intel-parser.ts` (+ spec, fixture'lar)                                         | Metni D-scan satırlarına ve local isimlerine ayırmak   |
| `backend/src/utils/intel-pilot-match.ts` (+ spec)                                                 | Gemi adlarını local isimleriyle eşleştirmek            |
| `backend/src/services/intel/types.ts`                                                             | Servislerin ortak sonuç tipleri                        |
| `backend/src/services/intel/intel-dscan.service.ts` (+ spec)                                      | Tip ve grup bilgisi, sayımlar, sistem tespiti          |
| `backend/src/services/intel/intel-names.service.ts` (+ spec)                                      | İsimden karaktere                                      |
| `backend/src/services/intel/intel-pilot-stats.service.ts` (+ spec)                                | 30 günlük pilot istatistikleri ve güncel corp/alliance |
| `backend/src/services/intel/intel-local.service.ts` (+ spec)                                      | Grup dökümü ve pilot listesinin birleştirilmesi        |
| `backend/src/services/intel/intel-share.service.ts` (+ spec)                                      | Redis'e yazma ve okuma                                 |
| `backend/src/services/intel/intel.service.ts` (+ spec)                                            | `analyzeIntel`: hepsini birleştiren tek giriş          |
| `backend/src/schemas/Intel.graphql`, `backend/src/resolvers/intel/`                               | GraphQL katmanı                                        |
| `frontend/src/graphql/Intel.graphql`, `frontend/src/app/intel/`, `frontend/src/components/Intel/` | Sayfalar ve bileşenler                                 |

## Ortak tipler (`backend/src/services/intel/types.ts`)

Task 4'ten itibaren bütün servisler bu tipleri kullanır. GraphQL tipleri
(Task 8) bunlarla birebir eşleşir. İsimler (tip, corp, alliance, sistem) ID
olarak saklanır ve field resolver'lardan DataLoader ile gelir.

```ts
export type IntelPilotStatus = 'FOUND' | 'UNKNOWN';
export type IntelPilotFlag = 'CAPITAL' | 'BLACK_OPS' | 'CYNO';

export interface IntelTypeCount {
  typeId: number;
  count: number;
  onGrid: number;
  possiblePilots: string[];
}
export interface IntelShip {
  typeId: number;
  distanceMeters: number | null;
  possiblePilot: string | null;
}
export interface IntelShipGroup {
  groupId: number;
  groupName: string;
  count: number;
  types: IntelTypeCount[];
}
export interface IntelDscanResult {
  total: number;
  onGrid: number;
  offGrid: number;
  shipCount: number;
  capitalCount: number;
  structureCount: number;
  otherCount: number;
  unknownTypeCount: number;
  solarSystemId: number | null;
  capitals: IntelShip[];
  shipGroups: IntelShipGroup[];
  structures: IntelTypeCount[];
}
export interface IntelShipUse {
  typeId: number;
  count: number;
}
export interface IntelPilotResult {
  name: string;
  status: IntelPilotStatus;
  characterId: number | null;
  corporationId: number | null;
  allianceId: number | null;
  lastActivity: string | null; // ISO, UTC
  kills30d: number;
  losses30d: number;
  iskEfficiency30d: number | null; // 0..1, ISK yoksa null
  soloRatio30d: number | null; // 0..1, kill yoksa null
  topShips: IntelShipUse[]; // en fazla 3
  flags: IntelPilotFlag[];
  dscanShipTypeIds: number[]; // D-scan ↔ Local eşleşmesi
}
export interface IntelLocalGroup {
  allianceId: number | null;
  corporationId: number | null;
  pilotCount: number;
  kills30d: number;
}
export interface IntelLocalResult {
  pilotCount: number;
  unknownCount: number;
  groups: IntelLocalGroup[];
  pilots: IntelPilotResult[];
}
export interface IntelResult {
  dscan: IntelDscanResult | null;
  local: IntelLocalResult | null;
  unrecognizedLines: number;
}
```

---

### Task 1: `characters.name` indeksi

**Files:**

- Modify: `backend/prisma/schema/character.prisma`
- Create: `backend/prisma/migrations/<UTC zaman damgası>_add_character_name_index/migration.sql`

**Interfaces:**

- Produces: `characters(name)` üzerinde btree indeks. Task 5'in `WHERE name = ANY(...)` sorgusu buna dayanır.

- [ ] **Step 1:** `model Character` içine `@@index([name])` ekle.
- [ ] **Step 2:** Migration'ı `backend/prisma/CLAUDE.md` prosedürüyle oluştur (row count → `migrate diff` → beş tablonun `DROP`'larını sil → `migrate deploy` → `prisma generate` → row count). Bu adım `database` agent'ına verilir. Migration yalnızca `CREATE INDEX "characters_name_idx" ON "characters"("name");` içermeli.
- [ ] **Step 3:** Doğrula. Run: `psql "$DB" -c "\d characters"`. Expected: `characters_name_idx` listede. Row count'lar azalmamış.
- [ ] **Step 4:** Commit: `feat(intel): index characters by name`

### Task 2: Parser

**Files:**

- Create: `backend/src/utils/intel-parser.ts`, `backend/src/utils/intel-parser.spec.ts`
- Create: `backend/src/utils/__fixtures__/intel-dscan.txt` (spec Ek A, **sekmeyle** ayrılmış hâli: her satırda dört sütun arası `\t`), `backend/src/utils/__fixtures__/intel-dscan-spaces.txt` (Ek A, olduğu gibi, 4 boşluklu), `backend/src/utils/__fixtures__/intel-local.txt` (spec Ek B)

**Interfaces:**

- Produces:

  ```ts
  export interface DscanLine {
    typeId: number;
    name: string | null;
    distanceMeters: number | null;
  }
  export interface ParsedIntel {
    dscan: DscanLine[];
    local: string[];
    unrecognized: number;
  }
  export class IntelInputError extends Error {}
  export const INTEL_LIMITS = {
    maxBytes: 200_000,
    maxDscanLines: 2000,
    maxLocalNames: 1500,
  } as const;
  export function parseIntel(text: string): ParsedIntel;
  ```

  `name`: sütunlar sekmeyle ya da 2+ boşlukla ayrılabiliyorsa ikinci sütun, yoksa `null`. `distanceMeters`: `-` için `null`. `local`: sırası korunmuş, tekrarları atılmış.

- [ ] **Step 1: Failing testleri yaz** (`intel-parser.spec.ts`):
  - `parses the sample d-scan`: tab fixture → `dscan.length === 53`, `filter(d => d.distanceMeters === null).length === 9`, `filter(d => d.typeId === 95630).length === 10`, `dscan[0]` → `{ typeId: 73790, name: '我是小萌新' }`, `local.length === 0`, `unrecognized === 0`.
  - `reads the ship name when columns are split by two or more spaces`: spaces fixture → `dscan[37].name === '俄洛巴斯级* - Crystal Matilda'` (Erebus satırı, 0 tabanlı 37).
  - `leaves the name null when columns are split by single spaces`: `'626 Some Name Vexor 12 km'` → `{ typeId: 626, name: null, distanceMeters: 12000 }`.
  - `parses distances`: `'1 a b 26.963 km'` → 26_963_000, `'1 a b 26,963 km'` → 26_963_000, `'1 a b 125 km'` → 125_000, `'1 a b 6.549 m'` → 6549, `'1 a b 2,5 AU'` ve `'1 a b 2.5 AU'` → `2.5 * 149_597_870_700`. Kural: `m` ve `km` değerlerinde EVE tam sayı gösterir, bu yüzden `.` ve `,` **binlik ayırıcıdır**. `AU`'da ise **ondalık ayırıcıdır**. (Ek A bunu doğruluyor: satırlar mesafeye göre azalan sırada, `26.963 km` > `6.199 km` > `125 km` … > `17 km` > `6.549 m`.)
  - `parses the sample local`: local fixture → `local.length === 230`, `local[0] === '41401'`, `dscan.length === 0`.
  - `parses a mixed paste`: Ek A + Ek B birleşimi → 53 ve 230.
  - `handles CRLF and trailing spaces` (Review Focus 1): `'626\tA\tVexor\t-\r\nAce Hog  \r\n'` → 1 D-scan, local `['Ace Hog']`.
  - `drops repeated local names` (Review Focus 2): `'Ace Hog\nAce Hog\n'` → `['Ace Hog']`.
  - `counts lines it cannot read`: `'!!\n<html>\nAce Hog'` → `unrecognized === 2`, `local === ['Ace Hog']`.
  - `ignores empty lines`: `'\n\n  \n'` → hepsi boş, `unrecognized === 0`.
  - `rejects input past the limits`: 200 001 bayt, 2001 D-scan satırı ve 1501 isim, her biri `IntelInputError` fırlatır.
- [ ] **Step 2:** Run: `yarn workspace backend vitest run src/utils/intel-parser.spec.ts`. Expected: FAIL, modül yok.
- [ ] **Step 3:** `parseIntel`'i uygula. D-scan satır kalıbı `^(\d+)\s+.*\s+(-|[\d.,]+\s*(m|km|AU))\s*$`. Local kalıbı `^[A-Za-z0-9 '.-]{3,37}$` (trim sonrası). Önce D-scan kalıbı denenir.
- [ ] **Step 4:** Aynı komut. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(intel): parse d-scan and local pastes`

### Task 3: D-scan ↔ Local eşleştirmesi

**Files:**

- Create: `backend/src/utils/intel-pilot-match.ts`, `backend/src/utils/intel-pilot-match.spec.ts`

**Interfaces:**

- Consumes: `DscanLine` (Task 2).
- Produces: `export function matchShipPilots(lines: DscanLine[], localNames: string[]): (string | null)[]`. Sonuç `lines` ile aynı uzunlukta, satır başına olası pilot.
- Kelime sınırı: ismin önündeki ve arkasındaki karakter ya yok ya da `[A-Za-z0-9]` değil.

- [ ] **Step 1: Failing testler:**
  - `matches the samples`: Ek A (spaces fixture) + Ek B → null olmayanlar tam olarak `{37: 'Crystal Matilda', 19: 'imminer1', 30: 'Ahulamumu'}` (Erebus, `短剑级 - imminer1`, `Ahulamumu's Stiletto`; indeksler 0 tabanlı, Ek A sırası).
  - `skips names shorter than four characters`: `['yy9']`, gemi adı `'yy9 boat'` → null.
  - `requires a word boundary`: `['Kosler']`, gemi adı `'Koslerian'` → null. `'x - Kosler'` → `'Kosler'`.
  - `prefers the longest name`: `['ckBo3H9k', 'ckBo3H9k Eto']`, gemi adı `'Raven - ckBo3H9k Eto'` → `'ckBo3H9k Eto'`.
  - `is case-sensitive`: `['Kosler']`, `'kosler'` → null.
  - `returns nulls when the name column is unknown`: `name: null` satırı → null.
- [ ] **Step 2:** Run: `yarn workspace backend vitest run src/utils/intel-pilot-match.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Uygula. İsimleri uzunluğa göre azalan sırada dene, ilk eşleşen kazanır.
- [ ] **Step 4:** Aynı komut. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(intel): match d-scan ship names to local pilots`

### Task 4: D-scan servisi

**Files:**

- Create: `backend/src/services/intel/types.ts` (yukarıdaki "Ortak tipler")
- Create: `backend/src/services/intel/intel-dscan.service.ts`, `.spec.ts`
- Create: `backend/src/services/intel/__fixtures__/intel-dscan-types.csv`

**Interfaces:**

- Consumes: `DscanLine` (Task 2), `matchShipPilots` sonucu (Task 3).
- Produces: `export async function analyzeDscan(lines: DscanLine[], pilots: (string | null)[]): Promise<IntelDscanResult>`

Kurallar (spec "D-scan sonucu"):

- Tek sorgu: `types JOIN item_groups` ile `typeId → (groupId, groupName, categoryId)`.
- Gök cisimleri (kategori 2, 3) hiçbir sayıya girmez. `total = onGrid + offGrid`, yalnızca gök cismi olmayan ve bilinen tiplerle. Bilinmeyen tip yalnızca `unknownTypeCount`'a girer.
- `onGrid`: `distanceMeters !== null`.
- `capitals`: capital grubundaki her gemi tek tek, mesafeye göre artan sırada, `possiblePilot` ile. Capital'ler `shipCount`'a da dahildir.
- `shipGroups`: kategori 6, `count` azalan, eşitlikte `groupName`. Grup içindeki `types` de `count` azalan. `possiblePilots` tekrarsız.
- `structures`: kategori 65 ve 23. Kalan her şey `otherCount`.
- Sistem: `name !== null` olan gök cismi satırlarının isimleri `planets`, `stars`, `stations`, `stargates` tablolarında `name = ANY($1)` ile aranır. En çok oy alan `solar_system_id` seçilir, eşitlikte küçük olan. Hiç yoksa `null`.

- [ ] **Step 1: Failing testler** (`@services/prisma` mock'lanır, mevcut spec'lerdeki `vi.hoisted` deseniyle):
  - `counts the sample`: Ek A satırları ve 38 tipin gerçek grupları mock'ta. Grupları fixture'a çıkarmak için: `psql "$DB" -At -F, -c "SELECT t.id, g.id, g.name, g.category_id FROM types t JOIN item_groups g ON g.id = t.group_id WHERE t.id = ANY('{<Ek A'daki tip ID'leri>}')"` → `__fixtures__/intel-dscan-types.csv`. Beklenen: `total 53, onGrid 44, offGrid 9, shipCount 53, capitalCount 3, structureCount 0, otherCount 0`. `capitals` tip ID'leri mesafe artan sırada `[37604, 671, 73790]` (Apostle 17 km, Erebus 31 km, Revelation Navy Issue 26 963 km). Erebus'un `possiblePilot`'u `'Crystal Matilda'`.
  - `groups ships by group`: `shipGroups[0]` → `{ groupName: 'Attack Battlecruiser', count: 11 }`, içindeki Naga Navy Issue `count 10`.
  - `leaves celestials out of every count and detects the system`: bir planet satırı (`40009077\tJita IV\tPlanet (Temperate)\t1.2 AU`) + bir gemi → `total 1`, mock planets `Jita IV → 30000142`, `solarSystemId 30000142`.
  - `counts unknown types apart`: DB'de olmayan tip → `unknownTypeCount 1`, `total 0`.
- [ ] **Step 2:** Run: `yarn workspace backend vitest run src/services/intel/intel-dscan.service.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Uygula. Okuma için `@services/prisma` (API istemcisi).
- [ ] **Step 4:** Aynı komut. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(intel): analyze d-scan against types and celestials`

### Task 5: İsimden karaktere ve pilot istatistikleri

**Files:**

- Create: `backend/src/services/intel/intel-names.service.ts`, `.spec.ts`
- Create: `backend/src/services/intel/intel-pilot-stats.service.ts`, `.spec.ts`

**Interfaces:**

- Produces:
  ```ts
  export async function findCharacterIds(
    names: string[],
  ): Promise<Map<string, number>>; // bulunamayan isim Map'te yok
  export interface PilotStats {
    characterId: number;
    corporationId: number | null;
    allianceId: number | null;
    lastActivity: string | null;
    kills30d: number;
    losses30d: number;
    iskEfficiency30d: number | null;
    soloRatio30d: number | null;
    topShips: IntelShipUse[];
    flags: IntelPilotFlag[];
  }
  export async function getPilotStats(
    characterIds: number[],
    now: Date,
  ): Promise<Map<number, PilotStats>>;
  ```

`findCharacterIds`: tek sorgu, `SELECT id, name FROM characters WHERE name = ANY($1)`. Boş liste DB'ye gitmez.

`getPilotStats` tanımları spec'teki tablodan. Ek kurallar:

- Tek bir `$queryRaw` (CTE'lerle) ya da istatistik başına bir sorgu, hepsi `character_id = ANY($1)` ve `killmail_time >= $2` ile. Pilot başına sorgu yok. Boş liste DB'ye gitmez.
- Kill ISK'sı her kill'in tam `total_value`'su (zKillboard mantığı), `NULL` 0 sayılır. Kill ve kayıp ISK'sı 0 ise `iskEfficiency30d = null`.
- `topShips`: saldırgan ve kurban satırlarındaki `ship_type_id`'ler birlikte, `NULL` hariç, adet azalan, eşitlikte küçük ID, ilk 3.
- Bayraklar: `CAPITAL` capital grubunda bir gemi (saldırgan ya da kurban), `BLACK_OPS` grup 898, `CYNO` kaybedilen bir gemide `killmail_items.item_type_id` cyno ID'lerinden biri.
- Güncel corp/alliance: pilotun penceredeki en son killmail'i (saldırgan ya da kurban satırı) `characters.updated_at`'ten yeniyse o satırdaki corp/alliance, değilse `characters`'taki. Penceresinde killmail'i olmayan pilot için de `characters`'taki corp/alliance döner (Map'te her ID için bir girdi olur).
- `::BIGINT` değerleri `Number()` ile çevrilir.

- [ ] **Step 1: Failing testler** (`$queryRaw` mock'u satır döner; dönüşüm ve kurallar test edilir):
  - `intel-names.service.spec.ts` → `maps found names to ids`, `leaves unknown names out`, `does not query for an empty list`.
  - `intel-pilot-stats.service.spec.ts` →
    - `maps rows to stats`: kills 41, losses 3, kill ISK 9.3e9, loss ISK 0.7e9 → `iskEfficiency30d` 0.93, solo 4/41.
    - `returns null ratios without data`: kill ve kayıp 0 → `iskEfficiency30d null`, `soloRatio30d null`, `lastActivity null`, corp/alliance `characters`'tan.
    - `prefers the newer killmail affiliation`: killmail satırı `2026-12-07`, `characters.updated_at` `2026-12-01` → killmail'deki corp. Tersi → `characters`'taki.
    - `does not query for an empty list` (Review Focus 5).
    - `passes the 30-day window in UTC`: sorgu parametresi `now - 30 gün`, ISO `Z`.
- [ ] **Step 2:** Run: `yarn workspace backend vitest run src/services/intel/intel-names.service.spec.ts src/services/intel/intel-pilot-stats.service.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Uygula. SQL'deki kolon adları emin olunmazsa `database` agent'ına sorulur.
- [ ] **Step 4:** Aynı komut. Expected: PASS. Ardından gerçek DB'ye karşı bir kez elle doğrula: Ek B'den `findCharacterIds` 185 isim bulur (2026-12-08 verisi, sayı veri değiştikçe değişebilir), `Crystal Matilda` (2113983724) için `getPilotStats`'in kill sayısı `psql` ile hesaplananla aynı.
- [ ] **Step 5:** Commit: `feat(intel): find local pilots and their 30-day stats`

### Task 6: Local servisi

**Files:**

- Create: `backend/src/services/intel/intel-local.service.ts`, `.spec.ts`

**Interfaces:**

- Consumes: `findCharacterIds`, `getPilotStats` (Task 5).
- Produces: `export async function analyzeLocal(names: string[], dscanShipsByPilot: Map<string, number[]>, now: Date): Promise<IntelLocalResult>`

Kurallar:

- Gruplar: `FOUND` pilotlar, alliance'ı olanlar alliance'a, olmayanlar corp'a göre. `kills30d` `alliance_kill_stats` / `corporation_kill_stats`'tan `kill_date >= (now - 30 gün)::date` ile, tek sorgu. `pilotCount` azalan sıra. `UNKNOWN` pilotlar gruplara girmez, sayıları `unknownCount`'ta.
- Pilot sırası: önce bayrağı olanlar, sonra `kills30d` azalan, sonra isim. `UNKNOWN` en sonda, girdi sırasıyla.

- [ ] **Step 1: Failing testler** (Task 5'in fonksiyonları ve prisma mock'lanır):
  - `groups pilots by alliance then corporation`.
  - `orders pilots by flags then kills, unknown last`.
  - `counts unknown pilots apart and keeps them out of groups` (Review Focus 5: hepsi `UNKNOWN` → `groups []`, `unknownCount === names.length`, kill-stats sorgusu yapılmaz).
  - `adds the d-scan ships a pilot was matched to`: Map `'Crystal Matilda' → [671]` → o pilotun `dscanShipTypeIds` `[671]`.
- [ ] **Step 2:** Run: `yarn workspace backend vitest run src/services/intel/intel-local.service.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Uygula.
- [ ] **Step 4:** Aynı komut. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(intel): local breakdown by alliance and corporation`

### Task 7: Paylaşım

**Files:**

- Create: `backend/src/services/intel/intel-share.service.ts`, `.spec.ts`

**Interfaces:**

- Produces:

  ```ts
  export type IntelReportTtl = 'ONE_HOUR' | 'ONE_DAY' | 'ONE_WEEK';
  export interface StoredIntelReport {
    id: string;
    createdAt: string;
    expiresAt: string;
    result: IntelResult;
  }
  export async function saveIntelReport(
    result: IntelResult,
    ttl: IntelReportTtl,
    now: Date,
  ): Promise<StoredIntelReport>;
  export async function loadIntelReport(
    id: string,
  ): Promise<StoredIntelReport | null>;
  ```

  Redis `@services/redis`. Kayıt yazıldıktan sonra değişmez.

- [ ] **Step 1: Failing testler** (redis mock'lanır):
  - `saves with the chosen ttl`: `ONE_HOUR` → `setex('intel:report:<10 karakter base62>', 3600, …)`, `expiresAt = now + 1 saat`.
  - `defaults are applied by the caller`: `ONE_DAY` → 86400, `ONE_WEEK` → 604800.
  - `loads a saved report`: `get` JSON döner → aynı nesne.
  - `returns null for a missing or malformed id` (Review Focus 4): `get` null → `null`. `'../x'` gibi `^[0-9A-Za-z]{10}$`'a uymayan ID → Redis çağrılmadan `null`.
- [ ] **Step 2:** Run: `yarn workspace backend vitest run src/services/intel/intel-share.service.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Uygula.
- [ ] **Step 4:** Aynı komut. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(intel): share reports through redis with a ttl`

### Task 8: `analyzeIntel`, GraphQL ve resolver'lar

**Files:**

- Create: `backend/src/services/intel/intel.service.ts`, `.spec.ts`
- Create: `backend/src/schemas/Intel.graphql`
- Create: `backend/src/resolvers/intel/index.ts`, `queries.ts`, `mutations.ts`, `fields.ts`
- Modify: `backend/src/resolvers/index.ts`
- Modify: `backend/src/config/cache.ts` (`intelAnalysis` ve `intelReport` cache dışı)

**Interfaces:**

- Produces: `export async function analyzeIntel(text: string, now: Date): Promise<IntelResult>`. D-scan satırı yoksa `dscan: null`, local yoksa `local: null`. `IntelInputError` GraphQL'e `BAD_USER_INPUT` kodlu bir `GraphQLError` olarak çıkar.
- GraphQL (spec "GraphQL" bölümü, alan adları "Ortak tipler"le aynı, ID'ler yerine nesneler):
  ```graphql
  extend type Query {
    intelAnalysis(text: String!): IntelResult!
    intelReport(id: ID!): IntelReport
  }
  extend type Mutation {
    shareIntelReport(text: String!, ttl: IntelReportTtl = ONE_DAY): IntelReport!
  }
  enum IntelReportTtl {
    ONE_HOUR
    ONE_DAY
    ONE_WEEK
  }
  enum IntelPilotStatus {
    FOUND
    UNKNOWN
  }
  enum IntelPilotFlag {
    CAPITAL
    BLACK_OPS
    CYNO
  }
  ```
  `IntelTypeCount.type: Type!`, `IntelShip.type: Type!`, `IntelShipUse.type: Type!`, `IntelDscan.solarSystem: SolarSystem`, `IntelLocalGroup.alliance: Alliance` / `corporation: Corporation`, `IntelPilot.character: Character` / `corporation` / `alliance`, `IntelPilot.dscanShips: [Type!]!`, `IntelLocal.unknownCount: Int!`. Hepsi `context.loaders.{type,solarSystem,alliance,corporation,character}` ile. Tarihler `String` (ISO).
- Cache: `TTL_PER_SCHEMA_COORDINATE`'e `'Query.intelAnalysis': 0` ve `'Query.intelReport': 0`. Eklenti 0'ı "cache'leme" olarak işlemiyorsa `shouldCacheResult`'ta bu iki alan için `false` döndür. Hangisinin çalıştığı testle sabitlenir.

- [ ] **Step 1: Failing testler** (`intel.service.spec.ts`, alt servisler mock'lanır):
  - `returns only the d-scan half for a d-scan paste` ve `returns only the local half for a local paste` (Review Focus 3).
  - `passes matched pilots to both halves`: Ek A + Ek B → `analyzeDscan`'e giden pilot dizisinde indeks 37 `'Crystal Matilda'`, `analyzeLocal`'e giden Map'te `'Crystal Matilda' → [671]`.
  - `counts unrecognized lines`.
  - Cache: `intelAnalysis`'in cache'lenmediğini doğrulayan bir test (mevcut response-cache spec'i varsa oraya).
- [ ] **Step 2:** Run: `yarn workspace backend vitest run src/services/intel`. Expected: yeni testler FAIL.
- [ ] **Step 3:** Servisi, şemayı, resolver'ları uygula. Resolver'lar yalnızca servis çağırır. `shareIntelReport` metni sunucuda `analyzeIntel` ile yeniden analiz eder, sonra `saveIntelReport`.
- [ ] **Step 4:** Run: `yarn workspace backend codegen && yarn workspace backend build && yarn workspace backend vitest run src/services/intel`. Expected: codegen ve tsc temiz, testler PASS.
- [ ] **Step 5:** Gerçek backend'e karşı doğrula (`yarn dev:backend` çalışırken): Ek A + Ek B ile `intelAnalysis` sorgusu → `dscan.total 53`, `dscan.capitals` içinde Erebus ve `possiblePilot "Crystal Matilda"`, `local.pilotCount 230`, `local.unknownCount` 45 civarı (veriye bağlı). Ardından `shareIntelReport(ttl: ONE_HOUR)` → `intelReport(id)` aynı sonucu ve `expiresAt`'i döner.
- [ ] **Step 6:** Commit: `feat(intel): graphql api for intel reports`

### Task 9: Frontend — `/intel` ve paylaşılan rapor

**Files:**

- Create: `frontend/src/graphql/Intel.graphql` (`IntelAnalysis` query, `IntelReport` query, `ShareIntelReport` mutation; ortak bir `IntelResultFields` fragment'ı)
- Create: `frontend/src/components/Intel/IntelDscanPanel.tsx`, `IntelLocalPanel.tsx`, `IntelShareBar.tsx` (+ `.spec.tsx`)
- Create: `frontend/src/app/intel/page.tsx`, `frontend/src/app/intel/[id]/page.tsx`
- Modify: `frontend/src/components/Header/navItems.ts` (+ `navItems.spec.ts`): "Intel" bağlantısı

**Interfaces:**

- Consumes: Task 8'in GraphQL API'si, `yarn workspace frontend codegen` ile oluşan `useIntelAnalysisLazyQuery`, `useIntelReportQuery`, `useShareIntelReportMutation`.
- Bileşenler sunumsaldır, veri props ile gelir: `IntelDscanPanel({ dscan })`, `IntelLocalPanel({ local })`, `IntelShareBar({ onShare, sharing, link })`.

Davranış:

- `/intel`: metin kutusu, yapıştırma ya da yazma sonrası 400 ms debounce ile `intelAnalysis`. `BAD_USER_INPUT` hatası kutunun altında gösterilir. Paylaş çubuğu: süre seçimi (1 saat / 24 saat / 7 gün, varsayılan 24 saat), `shareIntelReport` sonrası `/intel/{id}` linki ve kopyala düğmesi.
- `/intel/[id]`: `intelReport` null ise "Bu raporun süresi dolmuş." Değilse başlıkta sistem (varsa), oluşturulma zamanı (UTC), kalan süre. Altında aynı iki panel.
- Paneller: spec'teki taslak. Capital'ler en üstte ve vurgulu, olası pilot "olası pilot: X" yazısıyla. Pilot satırında bayraklar, son aktivite (`formatTimeAgo`), `K / L`, ISK yüzdesi, ilk 3 gemi. `UNKNOWN` pilotlar "Killreport'ta kaydı yok" ile listenin sonunda. Grup listesinin altında `unknownCount > 0` ise "N pilot Killreport'ta kayıtlı olmadığı için gruplara dahil edilmedi". Tip, sistem, karakter, corp ve alliance mevcut detay sayfalarına bağlanır. `rounded-*` yok.

- [ ] **Step 1: Failing testler:**
  - `IntelDscanPanel.spec.tsx` → `shows capitals first with their possible pilot`, `shows on-grid and off-grid counts`.
  - `IntelLocalPanel.spec.tsx` → `shows unknown pilots last with the no-record label`, `shows the excluded-pilots note`, `shows flags`.
  - `IntelShareBar.spec.tsx` → `defaults to one day`, `shows the link after sharing`.
  - `navItems.spec.ts` → Intel bağlantısı `/intel`'e gider.
- [ ] **Step 2:** Run: `yarn workspace frontend codegen && yarn workspace frontend vitest run src/components/Intel src/components/Header/navItems.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** Bileşenleri ve sayfaları uygula.
- [ ] **Step 4:** Run: `yarn workspace frontend vitest run src/components/Intel src/components/Header && yarn workspace frontend lint && yarn workspace frontend build`. Expected: testler PASS, build temiz, lint sayısı `main`'den fazla değil ve yeni dosya içermiyor.
- [ ] **Step 5:** Commit: `feat(intel): intel report pages`
- [ ] **Step 6:** Kullanıcıya bakması gerekenleri söyle: `/intel`'e Ek A ve Ek B'yi yapıştırıp iki paneli, paylaşımı ve `/intel/{id}`'yi kontrol etmesi.

### Task 10: Son doğrulama

- [ ] **Step 1:** Tam set `qa` agent'ına arka planda verilir: `yarn test`, `yarn workspace backend build`, `yarn workspace backend codegen`, `yarn workspace frontend codegen`, `yarn workspace frontend lint`, `yarn workspace frontend build`.
- [ ] **Step 2:** `npx prettier --check` değişen her dosyada.
- [ ] **Step 3:** Markdown bağlantılarını doğrula (CLAUDE.md'deki `grep` komutu).
