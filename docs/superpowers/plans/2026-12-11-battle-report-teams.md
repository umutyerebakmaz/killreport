# Battle Report: ikiden fazla takım ve sahiplik — uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rapor otomatik iki takımla oluşur; EVE girişiyle oluşturan sahip
takımları 2–4 takım olarak düzenleyip kaydeder, herkes kayıtlı takımları
görür.

**Architecture:** `teams` `{a,b}` yerine dizi dizisi olur (indeks → harf).
Bölme algoritması N takıma genelleşir (iki takımda bugünküyle aynı).
`creator_character_id` sahipliği tutar; yeni `updateBattleReportTeams`
mutation'ı yetkiyi ve kuralları serviste denetler. Frontend'de `Side`
(`'a' | 'b'`) kalkar, her şey takım indeksiyle çalışır.

**Tech Stack:** GraphQL Yoga, Prisma/PostgreSQL (JSONB), Redis, Next.js App
Router, Apollo, Vitest.

**Spec:** [2026-12-11-battle-report-teams-design.md](../specs/2026-12-11-battle-report-teams-design.md)

## Global Constraints

- Takım sayısı 2–4; kaydedilen her takım dolu; bir birim tek takımda.
- Anahtar biçimi: `alliance:{n}`, `corporation:{n}`, `character:{n}`
  (n pozitif tamsayı).
- Harfler indeksten: 0 → A, 1 → B, 2 → C, 3 → D.
- Hata kodları: `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `BAD_USER_INPUT`.
- `creator_character_id` `NULL` olan rapor düzenlenemez.
- Migration yalnızca `backend/prisma/CLAUDE.md` prosedürüyle (`database`
  ajanı); `prisma migrate dev` yasak; satır kaybı yok.
- Üretilmiş dosyalar elle düzenlenmez; `.graphql` değişince backend, sonra
  frontend codegen.
- Redis'te `KEYS` taraması yok.
- Düz tasarım: `rounded-*` yok.
- İş mantığı serviste; resolver yalnızca çağırır; ilişki izleyen alan
  DataLoader kullanır.
- Commit mesajları İngilizce, Claude imzası yok.

## Review Focus

1. **Sahip, boş Team C ekranda dururken kaydeder:** boş takım düşer,
   harfler kayar, kayıt başarılı (Task 5 `withoutEmptyTeams`, Task 6).
2. **Aynı aralıkları ikinci bir kullanıcı oluşturur:** mevcut rapor döner,
   sahibi değişmez, ikinci kullanıcı için `canEdit` false (Task 3, Task 4).
3. **Eski rapor (`creator_character_id` NULL):** `canEdit` false, `creator`
   null, başlıkta hazırlayan yok (Task 4, Task 6).
4. **Bozuk takım girişi** — 1 ya da 5 takım, boş takım, iki takımda aynı
   anahtar, `foo:1` / `alliance:abc`: `BAD_USER_INPUT`, kayıt değişmez
   (Task 3).
5. **Oturum yükleme ile kaydetme arasında düşer:** mutation
   `UNAUTHENTICATED` döner, sayfa hatayı gösterir, ekrandaki düzenleme
   kaybolmaz (Task 6).

---

### Task 1: Veritabanı — `creator_character_id` ve `teams` dizi biçimi

**Files:**

- Modify: `backend/prisma/schema/battleReport.prisma`
- Create: `backend/prisma/migrations/<timestamp>_battle_report_teams/migration.sql`

**Interfaces:**

- Produces: `BattleReport.creator_character_id Int?`; `teams` JSONB artık
  `string[][]`.

- [ ] **Step 1:** `database` ajanına ver: modele
      `creator_character_id Int?` ekle (yorum: oluşturan karakter; bu
      özellikten önceki raporlarda null) ve `teams` yorumunu dizi dizisine
      güncelle. Migration SQL'i diff ile üretilir, sonuna elle şu eklenir:

```sql
UPDATE battle_reports
SET teams = jsonb_build_array(teams->'a', teams->'b')
WHERE jsonb_typeof(teams) = 'object';
```

- [ ] **Step 2:** Prosedür: önce satır sayıları (`battle_reports` ve beş
      korunan tablo), `migrate diff`, korunan tabloların `DROP`'ları
      ayıklanır, `migrate deploy`, sonra satır sayıları yeniden.
      Beklenen: sayılar aynı;
      `SELECT count(*) FROM battle_reports WHERE jsonb_typeof(teams) <> 'array'`
      → 0.
- [ ] **Step 3:** `cd backend && yarn prisma generate` hatasız.
- [ ] **Step 4: Commit** — `feat(battle-report): store the report creator and teams as a list`

### Task 2: N takımlı bölme algoritması

**Files:**

- Modify: `backend/src/services/battle-report/team-split.ts`
- Modify: `backend/src/services/battle-report/team-split.spec.ts`
- Modify: `backend/docs/battle-report/rules.md` (Team split bölümü)

**Interfaces:**

- Produces: `export type Teams = string[][];`
  `splitTeams(units: SplitUnit[], edges: HostilityEdge[], fixed?: Teams): Teams`
  — takım sayısı `fixed?.length ?? 2`; her takım anahtara göre sıralı.

- [ ] **Step 1: Mevcut beklentileri biçime çevir.** Spec'teki her
      `{ a: X, b: Y }` beklentisi ve `fixed` argümanı `[X, Y]` olur; değerler
      ve vakalar aynen kalır, hiçbiri silinmez. (Spec "değişmeden geçer"
      der; tip değiştiği için değişen yalnızca yazım.)
- [ ] **Step 2: Yeni testler ekle:**

```ts
it('places a new unit in the team it fought least among three', () => {
  const teams = splitTeams(
    [unit('a1', 5), unit('b1', 5), unit('c1', 5), unit('n', 3)],
    [edge('n', 'a1', 2), edge('n', 'b1', 1)],
    [['a1'], ['b1'], ['c1']],
  );
  expect(teams).toEqual([['a1'], ['b1'], ['c1', 'n']]);
});

it('breaks a hostility tie by the smaller team size, then the lower index', () => {
  const teams = splitTeams(
    [unit('a1', 9), unit('b1', 2), unit('c1', 2), unit('n', 1)],
    [],
    [['a1'], ['b1'], ['c1']],
  );
  expect(teams).toEqual([['a1'], ['b1', 'n'], ['c1']]);
});

it('keeps an empty fixed team and can fill it', () => {
  const teams = splitTeams(
    [unit('a1', 5), unit('b1', 5), unit('n', 1)],
    [edge('n', 'a1', 1), edge('n', 'b1', 1)],
    [['a1'], ['b1'], []],
  );
  expect(teams).toEqual([['a1'], ['b1'], ['n']]);
});
```

      İyileştirmenin kendisi mevcut iki takımlı testlerle örtülü (Step 1);
      N takımda aynı kod yolu çalışır.

- [ ] **Step 3:** `yarn workspace backend vitest run src/services/battle-report/team-split.spec.ts`
      → yeni testler FAIL.
- [ ] **Step 4: Uygula.** Yerleştirme: en küçük `h(T)`; eşitlikte en küçük
      toplam `size`; o da eşitse en düşük indeks. İyileştirme: en fazla 10
      tur; sabit olmayan birim için `best` = en düşük düşmanlıklı takım
      (eşitlikte en düşük indeks); `h(best) < h(own)` ise taşınır.
- [ ] **Step 5:** Aynı komut → hepsi PASS.
- [ ] **Step 6:** `rules.md` "Team split": A/B ve `d` anlatımı N takım
      kuralıyla değişir, "iki takımla bugünkü sonuçla aynı" notu, oluşturmada
      2 takım, okumada kayıtlı takım sayısı.
- [ ] **Step 7: Commit** — `feat(battle-report): split into any number of saved teams`

### Task 3: Servis — sahiplik, takım doğrulama, takım kaydı

**Files:**

- Create: `backend/src/services/battle-report/teams.ts`,
  `backend/src/services/battle-report/teams.spec.ts`
- Modify: `backend/src/services/battle-report/battle-report.service.ts`,
  `battle-report.service.spec.ts`
- Modify: `backend/src/services/battle-report/battle-report-list.service.ts`,
  `battle-report-list.service.spec.ts`

**Interfaces:**

- Consumes: `Teams`, `splitTeams` (Task 2).
- Produces:
  - `teams.ts`: `MIN_TEAMS = 2`, `MAX_TEAMS = 4`,
    `teamsProblem(teams: string[][]): string | null` — kural ihlalinin
    İngilizce açıklaması ya da null.
  - `StoredBattleReport` + `creatorCharacterId: number | null`.
  - `createBattleReport(input: RangeInput[], now: Date, creatorCharacterId: number): Promise<StoredBattleReport>`
  - `updateBattleReportTeams(id: string, teams: string[][], characterId: number): Promise<StoredBattleReport>`
    — rapor yok/`isReportId` değil → `NOT_FOUND`; sahip değil ya da sahip
    null → `FORBIDDEN`; `teamsProblem` → `BAD_USER_INPUT`.
  - `resolveTeams(saved: Teams, raw: BattleRaw): Teams` — N takım, boş
    takım `[]` olarak kalır.
  - list servisi: `BattleReportListItem.teams: Teams`;
    `invalidateBattleReportListPage(id: string, createdAt: Date): Promise<void>`.

- [ ] **Step 1: `teams.spec.ts`:**

```ts
expect(teamsProblem([['alliance:1'], ['corporation:2']])).toBeNull();
expect(
  teamsProblem([
    ['alliance:1'],
    ['alliance:2'],
    ['character:3'],
    ['corporation:4'],
  ]),
).toBeNull();
expect(teamsProblem([['alliance:1']])).toMatch(/2 to 4 teams/);
expect(
  teamsProblem([
    ['alliance:1'],
    ['alliance:2'],
    ['alliance:3'],
    ['alliance:4'],
    ['alliance:5'],
  ]),
).toMatch(/2 to 4 teams/);
expect(teamsProblem([['alliance:1'], []])).toMatch(/empty/);
expect(teamsProblem([['alliance:1'], ['alliance:1']])).toMatch(
  /more than one team/,
);
expect(teamsProblem([['foo:1'], ['alliance:2']])).toMatch(/unit key/);
expect(teamsProblem([['alliance:abc'], ['alliance:2']])).toMatch(/unit key/);
expect(teamsProblem([['alliance:0'], ['alliance:2']])).toMatch(/unit key/);
```

- [ ] **Step 2: `battle-report.service.spec.ts` ekleri** (mevcut mock
      düzeniyle):
  - `createBattleReport(..., 777)` yeni satırı `creator_character_id: 777`
    ve `teams: [[...], [...]]` ile yazar.
  - Mevcut rapor dönerken `creatorCharacterId` değişmez (başka karakterle
    çağrılsa da, `upsert` çağrılmaz).
  - `updateBattleReportTeams`: sahip → `teams` güncellenir, dönen rapor yeni
    takımlarla; başka karakter → `FORBIDDEN`; `creator_character_id` null →
    `FORBIDDEN`; bilinmeyen id → `NOT_FOUND`; `[['alliance:1']]` →
    `BAD_USER_INPUT` ve `update` çağrılmaz; başarıda
    `invalidateBattleReportListPage` çağrılır.
  - `resolveTeams` mevcut testleri dizi biçimine çevrilir; yeni: kayıtlı
    `[['alliance:1'], ['alliance:2'], ['alliance:9']]`, veride `alliance:9`
    yok → `[['alliance:1'], ['alliance:2'], []]`.
- [ ] **Step 3: list spec ekleri:** öğe `teams` dizi olarak döner;
      `invalidateBattleReportListPage` 30. sıradaki rapor için
      `battle-report:list:2` anahtarını siler (kendinden yeni ya da aynı
      anda ve `id`'si küçük rapor sayısı / 25 + 1).
- [ ] **Step 4:** `yarn workspace backend vitest run src/services/battle-report`
      → yeniler FAIL.
- [ ] **Step 5: Uygula.** `toStored` `teams`'i `string[][]`, `creator_character_id`'yi
      `creatorCharacterId` olarak okur. Güncelleme `prisma.battleReport.update`
      ile; sahiplik `findUnique` sonucuyla denetlenir. Sayfa hesabı tek
      `count` sorgusu (`created_at > X OR (created_at = X AND id < Y)`,
      liste sırası `created_at desc, id asc` ile aynı), ardından `redis.del`.
- [ ] **Step 6:** Aynı komut → PASS.
- [ ] **Step 7: Commit** — `feat(battle-report): save teams for the report's creator`

### Task 4: GraphQL şeması ve resolver'lar

**Files:**

- Modify: `backend/src/schemas/BattleReport.graphql`
- Modify: `backend/src/resolvers/battle-report/{mutations,fields}.ts`,
  `fields.spec.ts`, ve resolver index kaydı (yeni tip varsa)
- Modify: `backend/src/services/dataloaders.ts` (yeni loader)
- Test: `backend/src/resolvers/battle-report/mutations.spec.ts` (yoksa oluştur)

**Interfaces:**

- Consumes: Task 3 servisleri.
- Produces (şema):
  - `BattleReport.teams: [[String!]!]!`, `canEdit: Boolean!`,
    `creator: BattleReportCreator`
  - `type BattleReportCreator { characterId: Int!  name: String! }`
  - `BattleReportListItem.teams: [[BattleReportTeamUnit!]!]!`
    (`teamA`/`teamB` ve `BattleReportTeams` kalkar)
  - `updateBattleReportTeams(id: ID!, teams: [[String!]!]!): BattleReport!`
  - Loader: `userByCharacterId: DataLoader<number, { characterId: number; name: string } | null>`
    — `users`'tan yalnızca `character_id`, `character_name` seçer.

- [ ] **Step 1: Testler:**
  - `createBattleReport` girişsiz → `UNAUTHENTICATED`; girişli → servis
    `context.user.characterId` ile çağrılır.
  - `updateBattleReportTeams` girişsiz → `UNAUTHENTICATED`; girişli →
    servis `(id, teams, characterId)` ile çağrılır.
  - `canEdit`: sahip karakter → true; başka karakter, girişsiz,
    `creatorCharacterId` null → false.
  - `creator`: `creatorCharacterId` null → null (loader çağrılmaz);
    dolu → loader sonucu.
  - Liste `teams` her anahtar için `teamUnitRef` döner, takım sırası korunur.
- [ ] **Step 2:** `.graphql` değişikliği, açıklamalar dahil (BattleReport
      açıklaması "split into two to four teams"; `createBattleReport`
      açıklamasına "requires login; UNAUTHENTICATED otherwise").
- [ ] **Step 3:** `yarn workspace backend codegen` hatasız.
- [ ] **Step 4:** `yarn workspace backend vitest run src/resolvers/battle-report`
      → yeniler FAIL; uygula; → PASS.
- [ ] **Step 5:** `yarn workspace backend build` hatasız.
- [ ] **Step 6:** Elle doğrulama (backend çalışırken): giriş tokenı olmadan
      `createBattleReport` → `UNAUTHENTICATED`; var olan bir rapor için
      `battleReport { teams canEdit creator { name } }` → `teams` dizi dizisi,
      `canEdit: false`, eski raporda `creator: null`.
- [ ] **Step 7: Commit** — `feat(battle-report): teams, ownership and team saving in the API`

### Task 5: Frontend yardımcıları — takım indeksi

**Files:**

- Modify: `frontend/src/utils/battleReport.ts`, `frontend/src/utils/battleReport.spec.ts`

**Interfaces:**

- Produces (`Side`, `sideOf`, `bySide` kalkar):
  - `type Teams = string[][]`, `MAX_TEAMS = 4`
  - `teamLetter(index: number): string` — `'A'`…`'D'`
  - `moveUnit(teams: Teams, key: string, target: number): Teams`
  - `addTeam(teams: Teams): Teams` — 4'te aynısını döner
  - `withoutEmptyTeams(teams: Teams): Teams`
  - `sameTeams(x: Teams, y: Teams): boolean` — takım sırası önemli, takım
    içi sıra önemsiz
  - `teamTotals(units, teams): TeamTotals[]` — efficiency =
    diğer takımların kaybı / toplam kayıp; toplam 0 → null
  - `byTeam<T extends { unitKey: string }>(rows: T[], teams: Teams): T[][]`
  - `shipsByTeam(...): ShipRow[][]`, `lossesByTeam(...): T[][]`

- [ ] **Step 1: Testler:**

```ts
expect(teamLetter(2)).toBe('C');
expect(moveUnit([['x', 'y'], ['z']], 'y', 1)).toEqual([['x'], ['z', 'y']]);
expect(moveUnit([['x'], ['z'], []], 'x', 2)).toEqual([[], ['z'], ['x']]);
expect(addTeam([['x'], ['y']])).toEqual([['x'], ['y'], []]);
expect(addTeam([['a'], ['b'], ['c'], ['d']])).toHaveLength(4);
expect(withoutEmptyTeams([['x'], [], ['y']])).toEqual([['x'], ['y']]);
expect(sameTeams([['x', 'y'], ['z']], [['y', 'x'], ['z']])).toBe(true);
expect(sameTeams([['x'], ['z']], [['z'], ['x']])).toBe(false);
// three teams losing 100, 300, 600 ISK:
expect(
  teamTotals(units, [['u1'], ['u2'], ['u3']]).map((t) => t.efficiency),
).toEqual([0.9, 0.7, 0.4]);
expect(teamTotals(units, [['u1'], []])[1].efficiency).toBe(0.1); // empty team
```

      Mevcut `bySide`/`shipsByTeam`/`lossesByTeam`/`teamTotals` testleri dizi
      biçimine çevrilir.

- [ ] **Step 2:** `yarn workspace frontend vitest run src/utils/battleReport.spec.ts`
      → FAIL; uygula; → PASS.
- [ ] **Step 3: Commit** — `feat(battle-report): team helpers for any number of teams`

### Task 6: Rapor sayfası — N takım, düzenleme, kaydetme, hazırlayan

**Files:**

- Modify: `frontend/src/graphql/BattleReport.graphql` (rapor sorgusu
  `teams`, `canEdit`, `creator { characterId name }`; yeni
  `UpdateBattleReportTeams` mutation'ı aynı alanları döner)
- Modify: `frontend/src/app/battle-reports/[id]/page.tsx`, `page.spec.tsx`
- Modify: `frontend/src/components/BattleReport/TeamCard.tsx`, `TeamCard.spec.tsx`,
  `TimelineTab.tsx`

**Interfaces:**

- Consumes: Task 5; Task 4 şeması.
- Produces: `TeamCard` props
  `{ index: number; teamCount: number; totals: TeamTotals; units: TeamCardUnit[]; onMove: (key: string, target: number) => void }`;
  `TimelineTab` `losses: LossRow[][]`.

- [ ] **Step 1:** `yarn workspace frontend codegen`.
- [ ] **Step 2: Testler:**
  - `TeamCard`: başlık `Team C` (`index` 2); bir birimin taşıma menüsü
    kendi takımı dışındaki her takımı listeler ("Team A", "Team B",
    "Team D" — `teamCount` 4, `index` 2); seçim `onMove(key, target)` çağırır.
  - `page.spec`: `canEdit: true` + bir taşıma → "Save teams" ve "Undo"
    görünür; "Undo" ilk takımlara döner; "Save" mutation'ı
    `withoutEmptyTeams` sonucuyla çağırır. `canEdit: false` + taşıma →
    "Changes are not saved" notu, Save yok. "Add team" 4 takımda yok.
    Mutation `UNAUTHENTICATED` hatası → hata metni görünür, ekrandaki
    takımlar korunur. `creator` dolu → başlıkta adı; null → yok.
- [ ] **Step 3:** `yarn workspace frontend vitest run src/app/battle-reports src/components/BattleReport`
      → FAIL.
- [ ] **Step 4: Uygula.** Sayfa durumu: `saved` (son kaydedilen ya da
      yüklenen) ve `teams` (ekrandaki); kirli = `!sameTeams(teams, saved)`;
      kayıt başarısında `saved = teams = dönen teams`. Kartlar ızgarası:
      2 → `md:grid-cols-2`, 3 → `lg:grid-cols-3`, 4 → `lg:grid-cols-4`, dar
      ekranda alt alta. Taşıma menüsü sitenin mevcut select/menü bileşeniyle
      (builder seçer). Pilots/Ships/Timeline sekmeleri takım başına bir
      sütun, aynı ızgara kuralıyla, başlıkta harf. Hazırlayan: portre
      (`characterId` ile mevcut karakter görsel bileşeni) + ad, başlıkta.
      Kopya: "Add team", "Save teams", "Undo",
      "Changes are not saved: only the report's creator can save teams.",
      "Prepared by".
- [ ] **Step 5:** Aynı komut → PASS; `yarn workspace frontend build` hatasız.
- [ ] **Step 6: Commit** — `feat(battle-report): edit and save two to four teams on the report page`

### Task 7: Oluşturma sayfasında giriş ve listede N takım

**Files:**

- Modify: `frontend/src/app/battle-reports/new/page.tsx`
- Modify: `frontend/src/components/BattleReport/ReportListRow.tsx`, `ReportListRow.spec.tsx`
- Modify: `frontend/src/graphql/BattleReport.graphql` (liste: `teams { ...BattleReportTeamUnitFields }`)
- Possibly create: `frontend/src/hooks/useLoginRedirect.ts` — `AuthButton`'ın
  `login` + `returnTo` mantığı tek yerde, iki bileşen de kullanır.

**Interfaces:**

- Consumes: `useAuth()` (`user`, `isLoading`); `useLoginMutation`
  (`returnTo: pathname + search`, AuthButton ile aynı).
- Produces: `ListItem.teams: ListUnit[][]`.

- [ ] **Step 1: Testler:** `ReportListRow` 3 takımla "Team A", "Team B",
      "Team C" etiketlerini ve aralarında iki "vs" gösterir; 2 takımla
      bugünkü çıktı.
- [ ] **Step 2:** `yarn workspace frontend codegen`; test → FAIL; uygula;
      → PASS.
- [ ] **Step 3: Oluşturma sayfası:** `isLoading` iken `Loader`; `user`
      yoksa form yerine
      "Log in with EVE Online to create a battle report." ve giriş düğmesi
      (`returnTo` mevcut URL, böylece killmail'den gelen `?system=…`
      parametreleri girişten sonra korunur); varsa bugünkü form.
- [ ] **Step 4:** `yarn workspace frontend lint` (sayı main'deki 141 ile
      karşılaştırılır, dokunulan dosya listede yok) ve
      `yarn workspace frontend build` hatasız.
- [ ] **Step 5: Commit** — `feat(battle-report): require login to create, show every team in the list`

### Son doğrulama

- [ ] Tam set `qa` ajanına arka planda: `yarn test`, backend `build`,
      iki codegen, frontend `lint` ve `build`, değişen dosyalarda
      `npx prettier --check`.
- [ ] Kullanıcıya bakacağı yerler: oluşturma sayfası girişsiz/girişli,
      kendi raporunda Team C ekleme + kaydetme + yenileme, başka
      hesapla/girişsiz aynı rapor, liste satırında 3 takım.
