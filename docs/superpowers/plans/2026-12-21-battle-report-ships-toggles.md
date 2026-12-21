# Ships sekmesi Types / Groups ve Lost / Dmg — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ships sekmesine iki düğme çifti: satırları tipe ya da gruba göre topla, sütunları kayıp ya da hasar olarak göster.

**Architecture:** Hesap `utils/battleReport.ts`'te saf fonksiyonlarda: `shipsByTeam` pilot gemilerinden hasarı doldurur, `groupShipRows` gruba toplar, `sortShipRows` iki sırayı verir. `ShipsTab` yalnızca gösterir; seçimler sayfa state'inde.

**Tech Stack:** Next.js App Router, React, Tailwind, Vitest 5 + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-21-battle-report-ships-toggles-design.md`

## Global Constraints

- Backend, GraphQL dokümanı ve codegen değişmez.
- Düğmeler: `role="group"` içinde `button button-secondary button-sm`, seçili olan `aria-pressed`; etiketler `Types` / `Groups` ve `Lost` / `Dmg`; grup `aria-label`'ları `Group ships` ve `Ship figures`; yalnızca Ships açıkken, tablist'in sağında (`ml-auto`).
- Varsayılanlar: `types` ve `lost`. Seçim URL ya da localStorage'a yazılmaz.
- Dmg sütunları: Involved, Damage (`formatDamage`, sıfırsa `-`), `%` (tablonun toplam hasarına göre, tam sayı, sıfırsa `-`).
- Groups alt satırı: `1 type` / `N types`.
- Flat tasarım: `rounded-*` yok, satırlarda `font-medium` yok.
- Kod, test adları ve commit'ler İngilizce.

## Review Focus

1. Takımın bütün hasarı sıfır: `%` sütununda `NaN` değil `-` görünmeli. (Task 2 testi)
2. Pilot hasarı `report.ships`'te satırı olmayan bir tipe düşüyor: atılmalı, çökmeden. (Task 1 testi)
3. Yerleşmemiş (hiçbir takımda olmayan) birimin pilotunun hasarı hiçbir takıma eklenmemeli. (Task 1 testi)
4. Grubu olmayan tip Groups modunda kendi satırında kalmalı, `1 type` ile. (Task 1 ve 2 testleri)
5. Pilots sekmesine geçip dönünce Ships seçimleri korunmalı; Ships düğmeleri Pilots'ta görünmemeli. (Task 3 testi)

---

### Task 1: Hasar, gruplama ve sıralama yardımcıları

**Files:**

- Modify: `frontend/src/utils/battleReport.ts` (`ShipRow`, `shipsByTeam`, yeni fonksiyonlar `shipsByTeam`'in altına)
- Test: `frontend/src/utils/battleReport.spec.ts` (`describe('shipsByTeam')` ve yeni describe'lar)

**Interfaces:**

- Produces:
  - `ShipRow<S>`'a `damage: number` alanı.
  - `export type ShipGrouping = 'types' | 'groups'`
  - `export type ShipFigures = 'lost' | 'damage'`
  - `shipsByTeam(ships, teams, pilots: { unitKey: string; ships: { shipType?: { id: number } | null; damageDealt: number }[] }[] = [])` → `ShipRow<S>[][]`, her satırda `damage` dolu.
  - `export type ShipGroupRow<S> = ShipRow<S> & { types: number }`
  - `groupShipRows<S extends HullLike & { group?: { id: number; name: string } | null }>(rows: ShipRow<S>[]): ShipGroupRow<S>[]`
  - `sortShipRows<R extends ShipRow<HullLike>>(rows: R[], by: ShipFigures): R[]` (yeni dizi döner)

- [ ] **Step 1: Failing testler**

`describe('shipsByTeam')`'teki ilk testin beklenen satırına `damage: 0` ekle. Yeni testler:

```ts
it('adds each team the damage its pilots dealt in each hull', () => {
  const ship = (unitKey: string) => ({
    unitKey,
    shipType: { id: 1, name: 'Rifter' },
    pilots: 1,
    lost: 0,
    iskLost: 0,
  });
  const pilot = (unitKey: string, id: number | null, damageDealt: number) => ({
    unitKey,
    ships: [{ shipType: id == null ? null : { id }, damageDealt }],
  });
  const result = shipsByTeam([ship('alliance:1'), ship('alliance:3')], teams, [
    pilot('alliance:1', 1, 100),
    pilot('corporation:2', 1, 50),
    pilot('alliance:1', 7, 999), // no ships row for hull 7: dropped
    pilot('alliance:1', null, 5), // unknown hull: dropped
    pilot('alliance:99', 1, 777), // unplaced unit: nobody's
    pilot('alliance:3', 1, 30),
  ]);
  expect(result[0][0].damage).toBe(150);
  expect(result[1][0].damage).toBe(30);
});

// [id, name, group, pilots, lost, iskLost, damage]
const hull = (id, name, group, pilots, lost, iskLost, damage) => ({
  shipTypeId: id,
  name,
  shipType: { id, name, group },
  pilots,
  lost,
  iskLost,
  damage,
});
const BS = { id: 27, name: 'Battleship' };
const typhoon = hull(644, 'Typhoon', BS, 72, 15, 100, 500);
const raven = hull(638, 'Raven', BS, 10, 2, 50, 300);
const scythe = hull(631, 'Scythe', { id: 26, name: 'Cruiser' }, 5, 0, 0, 0);
const orphan = hull(9, 'Orphan', null, 1, 1, 7, 4);

describe('groupShipRows', () => {
  it('folds hulls into their group, pictured by the most flown hull', () => {
    const groups = groupShipRows([typhoon, raven, scythe, orphan]);
    expect(
      groups.map((g) => [
        g.name,
        g.shipTypeId,
        g.types,
        g.pilots,
        g.lost,
        g.iskLost,
        g.damage,
      ]),
    ).toEqual([
      ['Battleship', 644, 2, 82, 17, 150, 800],
      ['Cruiser', 631, 1, 5, 0, 0, 0],
      ['Orphan', 9, 1, 1, 1, 7, 4], // no group: its own row, its hull's name
    ]);
  });
});

describe('sortShipRows', () => {
  const ids = (rows: { shipTypeId: number }[]) => rows.map((r) => r.shipTypeId);
  const tie = hull(1, 'Tie', BS, 10, 0, 999, 300); // ties raven on pilots and on damage

  it('by lost: most flown first, the costlier loss on a tie', () => {
    expect(ids(sortShipRows([scythe, raven, tie, typhoon], 'lost'))).toEqual([
      644, 1, 638, 631,
    ]);
  });
  it('by damage: most damage first, more pilots on a tie', () => {
    const fewer = hull(2, 'Fewer', BS, 3, 0, 0, 300);
    expect(
      ids(sortShipRows([fewer, scythe, raven, typhoon], 'damage')),
    ).toEqual([644, 638, 2, 631]);
  });
  it('returns a new array', () => {
    const rows = [scythe, typhoon];
    expect(sortShipRows(rows, 'lost')).not.toBe(rows);
    expect(ids(rows)).toEqual([631, 644]);
  });
});
```

Test dosyasında parametrelere tip ver. `teams` dosyanın mevcut sabitidir (`alliance:1` ve `corporation:2` A, `alliance:3` B).

- [ ] **Step 2: Kırmızıyı gör**

Run: `cd frontend && yarn vitest run src/utils/battleReport.spec.ts`
Expected: yeni testler FAIL (`groupShipRows is not a function` / `damage` undefined).

- [ ] **Step 3: Uygula**

- `shipsByTeam`: katlama `damage: 0` ile başlar; sonra `byTeam(pilots, teams)` takım başına `shipType.id → damageDealt` toplar ve aynı takımın aynı tipteki satırına ekler. Mevcut sıra (pilots, iskLost) değişmez.
- `groupShipRows`: girdi sırasını koruyarak `group?.id`'ye göre toplar (grubu yoksa anahtar `type:<id>`); ilk görülen satır `shipTypeId`/`shipType`'ı verir; `name` grup adı (grubu yoksa tip adı); `types` sayılır; dört sayı toplanır. Sıralamaz.
- `sortShipRows`: `lost` → `pilots` desc, sonra `iskLost` desc; `damage` → `damage` desc, sonra `pilots` desc.

- [ ] **Step 4: Yeşili gör**

Run: `cd frontend && yarn vitest run src/utils/battleReport.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/utils/battleReport.ts frontend/src/utils/battleReport.spec.ts
git commit -m "feat(battle-report): ship damage per hull, ship groups and two ship orders"
```

### Task 2: ShipsTab iki sütun düzeni ve grup satırı

**Files:**

- Modify: `frontend/src/components/BattleReport/ShipsTab.tsx`
- Test: `frontend/src/components/BattleReport/ShipsTab.spec.tsx`

**Interfaces:**

- Consumes: `ShipRow`, `ShipFigures`, `formatDamage` (Task 1 ve mevcut).
- Produces: `ShipsTab({ ships, figures }: { ships: (ShipRow<ShipsTabType> & { types?: number })[]; figures: ShipFigures })`; `ShipsTabType`'ın grubu `{ id: number; name: string }`.

- [ ] **Step 1: Failing testler**

Mevcut testlere `figures="lost"` geçir, fixture'lara `damage` ve `group.id` ekle. Yeni:

```ts
it('shows damage and its share of the table in damage mode', () => {
  render(<ShipsTab ships={[{ ...typhoon, damage: 30_000 }, { ...guardian, damage: 10_000 }]} figures="damage" />);
  expect(screen.getByText('Damage')).toBeInTheDocument();
  expect(screen.queryByText('Loss value')).toBeNull();
  const row = screen.getByText('Typhoon').closest('li') as HTMLElement;
  expect(row).toHaveTextContent('7230.0k75%');
});

it('shows dashes, not NaN, when the team dealt no damage', () => {
  render(<ShipsTab ships={[{ ...guardian, damage: 0 }]} figures="damage" />);
  const row = screen.getByText('Guardian').closest('li') as HTMLElement;
  expect(row).toHaveTextContent('Logistics4--');
});

it('names how many hulls a group row holds in place of the group', () => {
  render(<ShipsTab ships={[{ ...typhoon, name: 'Battleship', types: 2 }, { ...guardian, name: 'Logistics', types: 1 }]} figures="lost" />);
  expect(screen.getByText('Battleship').closest('li')).toHaveTextContent('2 types');
  expect(screen.getByText('Logistics').closest('li')).toHaveTextContent('1 type');
});
```

- [ ] **Step 2: Kırmızıyı gör**

Run: `cd frontend && yarn vitest run src/components/BattleReport/ShipsTab.spec.tsx`
Expected: yeni testler FAIL.

- [ ] **Step 3: Uygula**

Başlık ve satırda `figures === 'damage'` iken Lost/Loss value yerine Damage (`VALUE` genişliği, `text-white`, sıfırsa `text-ink-faint` ve `-`) ve `%` (`FIGURE` genişliği, `text-ink-muted`) gelir. Pay `Math.round(damage / toplam * 100)` + `%`; toplam satırların `damage` toplamı. Alt satır: `types != null` ise `1 type` / `N types`, değilse bugünkü grup adı. Docstring iki modu anlatacak şekilde güncellenir.

- [ ] **Step 4: Yeşili gör**

Run: `cd frontend && yarn vitest run src/components/BattleReport/ShipsTab.spec.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/BattleReport/ShipsTab.tsx frontend/src/components/BattleReport/ShipsTab.spec.tsx
git commit -m "feat(battle-report): ships tab shows damage and its share, and group rows"
```

### Task 3: Sayfada düğmeler

**Files:**

- Modify: `frontend/src/app/battle-reports/[id]/page.tsx` (`PILOT_SORTS` yanı, state'ler ~270, `shipsByTeam` ~278, düğmeler ~366, Ships paneli ~405)
- Test: `frontend/src/app/battle-reports/[id]/page.spec.tsx` (yeni `describe('BattleReportPage ship toggles')`)

**Interfaces:**

- Consumes: `shipsByTeam(…, pilots)`, `groupShipRows`, `sortShipRows`, `ShipGrouping`, `ShipFigures` (Task 1); `ShipsTab` `figures` (Task 2).

- [ ] **Step 1: Failing test**

Mevcut `report()` fabrikası ve `state.report` ile: A takımında Typhoon (group Battleship, 5 pilot, pilot hasarı 100), Raven (Battleship, 3 pilot, hasar 900), Scythe (Cruiser, 8 pilot, hasar 0).

```ts
it('groups ships and switches their figures, and only on the ships tab', async () => {
  render(<BattleReportPage />);
  expect(screen.queryByRole('group', { name: 'Group ships' })).toBeNull();
  await user.click(screen.getByRole('tab', { name: 'Ships' }));
  const panel = screen.getByRole('tabpanel');
  // types, lost: most flown first
  expect(hullNames(panel)).toEqual(['Scythe', 'Typhoon', 'Raven']);
  await user.click(screen.getByRole('button', { name: 'Dmg' }));
  expect(screen.getByRole('button', { name: 'Dmg' })).toHaveAttribute('aria-pressed', 'true');
  expect(hullNames(panel)).toEqual(['Raven', 'Typhoon', 'Scythe']);
  await user.click(screen.getByRole('button', { name: 'Groups' }));
  expect(hullNames(panel)).toEqual(['Battleship', 'Cruiser']);
  expect(within(panel).getByText('Battleship').closest('li')).toHaveTextContent('2 types');
  // the choice survives a trip to another tab
  await user.click(screen.getByRole('tab', { name: 'Pilots' }));
  expect(screen.queryByRole('group', { name: 'Ship figures' })).toBeNull();
  await user.click(screen.getByRole('tab', { name: 'Ships' }));
  expect(screen.getByRole('button', { name: 'Groups' })).toHaveAttribute('aria-pressed', 'true');
});
```

`hullNames` satırların `.text-orange-400` metinlerini okur. Dosyanın mevcut kullanıcı-olayı yardımcısını (pilot sort testinde ne kullanılıyorsa) kullan.

- [ ] **Step 2: Kırmızıyı gör**

Run: `cd frontend && yarn vitest run src/app/battle-reports/ -t "ship toggles"`
Expected: FAIL (`Dmg` düğmesi yok).

- [ ] **Step 3: Uygula**

`SHIP_GROUPINGS` ve `SHIP_FIGURES` sabitleri `PILOT_SORTS` biçiminde. `shipGrouping` (`'types'`) ve `shipFigures` (`'lost'`) state'leri. `shipsByTeam(report.ships, teams, report.pilots)`. Ships açıkken `ml-auto` sarmalayıcı içinde iki `role="group"` (aralarında `gap-3`), Pilots düğmesiyle aynı buton markup'ı. Panel her takım için `sortShipRows(shipGrouping === 'groups' ? groupShipRows(rows) : rows, shipFigures)` verir ve `figures={shipFigures}` geçirir.

- [ ] **Step 4: Yeşili gör ve tam kontrol**

Run: `cd frontend && yarn vitest run src/app/battle-reports/ -t "ship toggles"` → PASS
Run: `yarn workspace frontend test` → hepsi PASS
Run: `yarn workspace frontend build` → başarılı
Run: `yarn workspace frontend lint` → 124 problem (main ile aynı), dokunulan dosya listede yok
Run: `npx prettier --check` değişen dosyalarda → temiz

- [ ] **Step 5: Commit**

```bash
git add "frontend/src/app/battle-reports/[id]/page.tsx" "frontend/src/app/battle-reports/[id]/page.spec.tsx"
git commit -m "feat(battle-report): types/groups and lost/dmg toggles on the ships tab"
```
