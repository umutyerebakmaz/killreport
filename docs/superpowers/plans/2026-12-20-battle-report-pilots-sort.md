# Battle Report — Pilots Losses / Damage sıralaması: uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pilots sekmesine bütün takım sütunlarını birlikte sıralayan bir Losses / Damage düğmesi eklemek.

**Architecture:** `sortPilots` bir `by` parametresi alır, `PilotsTab` bunu `sortBy` prop'u olarak geçirir, sayfa tek bir state tutar ve düğme çiftini tablist satırının sağına koyar.

**Tech Stack:** Next.js App Router, React, Vitest + Testing Library, Tailwind.

**Spec:** `docs/superpowers/specs/2026-12-20-battle-report-pilots-sort-design.md`

## Global Constraints

- Backend değişikliği yok.
- Düğmeler sekmelerle aynı stilde: `button button-secondary button-sm`, seçili olan `aria-selected`.
- Varsayılan `losses`; seçim yalnızca sayfa state'inde (URL / localStorage yok).
- Kullanıcıya görünen metinler: `Losses`, `Damage`. Yuvarlak köşe yok, kalın yazı yok.

## Review Focus

- Hiç hasar vermemiş ve hiç kaybı olmayan pilotlar Damage'da sona düşmeli, sıraları kararlı olmalı (ikinci ve üçüncü ölçüt eşit) → Task 1 testi.
- `kills` alanı eksik bir gemi (`PilotShipLike`'ta isteğe bağlı) sıralamayı NaN ile bozmamalı → Task 1 testi.
- Sekme Ships/Timeline'a geçince düğme kaybolmalı, Pilots'a dönünce seçim korunmalı → Task 2 testi.
- Takım sütunlarının hepsi aynı ölçütle sıralanmalı → Task 2 testi (iki sütunda sıra).

---

### Task 1: `sortPilots` ve `PilotsTab` için sıralama ölçütü

**Files:**

- Modify: `frontend/src/utils/battleReport.ts:226-318`
- Modify: `frontend/src/components/BattleReport/PilotsTab.tsx:309-334`
- Test: `frontend/src/utils/battleReport.spec.ts:303-316`, `frontend/src/components/BattleReport/PilotsTab.spec.tsx`

**Interfaces:**

- Produces: `export type PilotSort = 'losses' | 'damage'` (`utils/battleReport.ts`); `sortPilots<T>(pilots: T[], by: PilotSort = 'losses'): T[]`; `PilotsTab({ pilots, sortBy = 'losses' }: { pilots: PilotRow[]; sortBy?: PilotSort })`.

- [ ] **Step 1: Failing testler** — `battleReport.spec.ts` içindeki `describe('sortPilots')`'a:

```ts
it('sorts by damage, then kills, then loss value when asked', () => {
  const s = (damageDealt: number, kills: number, lossValue: number | null) => ({
    damageDealt,
    kills,
    lossValue,
  });
  const sorted = sortPilots(
    [
      { id: 'lost', ships: [s(0, 0, 900)] },
      { id: 'idle', ships: [s(0, 0, null)] },
      { id: 'more-kills', ships: [s(100, 3, null)] },
      { id: 'top', ships: [s(500, 1, null)] },
      { id: 'fewer-kills', ships: [s(100, 1, 50)] },
    ],
    'damage',
  );
  expect(sorted.map((p) => p.id)).toEqual([
    'top',
    'more-kills',
    'fewer-kills',
    'lost',
    'idle',
  ]);
});

it('treats a ship without kills as zero kills', () => {
  const sorted = sortPilots(
    [
      { id: 'none', ships: [{ damageDealt: 10 }] },
      { id: 'one', ships: [{ damageDealt: 10, kills: 1 }] },
    ],
    'damage',
  );
  expect(sorted.map((p) => p.id)).toEqual(['one', 'none']);
});
```

`PilotsTab.spec.tsx`'e: iki pilot (biri büyük kayıplı ve az hasarlı, diğeri kayıpsız ve çok hasarlı) — `sortBy` verilmeden kayıplı pilot ilk sırada, `sortBy="damage"` ile hasarlı pilot ilk sırada (`getAllByRole('link', { name: ... })` ya da pilot adlarının belge sırası).

- [ ] **Step 2:** `yarn workspace frontend test battleReport PilotsTab` → yeni testler FAIL.

- [ ] **Step 3: Uygulama** — `PilotShipLike`'a `kills?: number` ekle; `pilotKills(pilot)` = gemilerin `kills ?? 0` toplamı (export). `sortPilots` `by === 'damage'` için `pilotDamage`, `pilotKills`, `pilotLossValue` sırasıyla azalan; `losses` bugünkü sıra. JSDoc'u iki sırayı anlatacak şekilde güncelle. `PilotsTab` `sortBy`'ı `sortPilots`'a geçirir.

- [ ] **Step 4:** Aynı komut → PASS; ardından `yarn workspace frontend build` (tipler).

- [ ] **Step 5: Commit** — `feat(battle-report): sort pilots by losses or by damage`

### Task 2: Sayfada Losses / Damage düğmesi

**Files:**

- Modify: `frontend/src/app/battle-reports/[id]/page.tsx:261,335-377`
- Test: `frontend/src/app/battle-reports/[id]/page.spec.tsx`

**Interfaces:**

- Consumes: `PilotSort`, `PilotsTab`'ın `sortBy` prop'u (Task 1).

- [ ] **Step 1: Failing test** — rapor sayfası testine: Pilots açıkken `Losses` ve `Damage` düğmeleri var, `Losses` `aria-pressed="true"`; `Damage`'a tıklanınca iki takım sütununun ikisinde de en çok hasar veren pilot başa geçer; `Ships` sekmesine geçince düğmeler yok; `Pilots`'a dönünce `Damage` hâlâ seçili.

- [ ] **Step 2:** `yarn workspace frontend test "battle-reports/\[id\]/page"` → FAIL.

- [ ] **Step 3: Uygulama** — `const [pilotSort, setPilotSort] = useState<PilotSort>('losses')`. Tablist'i `flex items-center` bir satıra al; sağında (`ml-auto`) yalnızca `tab === 'pilots'` iken `role="group" aria-label="Sort pilots"` içinde iki `button button-secondary button-sm` düğme. Seçim düğmede `aria-pressed` ile işaretlenir; `buttons.css:114-123` `.button-secondary[aria-pressed='true']`'ya sekmelerle aynı accent kenarlığı zaten veriyor, CSS değişmez. Her `PilotsTab`'a `sortBy={pilotSort}`.

- [ ] **Step 4:** Test PASS; `yarn workspace frontend build` ve `yarn workspace frontend lint` (sayı main'deki ile karşılaştırılır, dokunulan dosya listede olmamalı); `npx prettier --check` değişen dosyalar.

- [ ] **Step 5: Commit** — `feat(battle-report): Losses / Damage toggle above the Pilots columns`
