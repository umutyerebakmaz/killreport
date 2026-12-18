# ShipImage Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gemi görseli + tier köşesi + tier rozeti tek bir `ShipImage` bileşeniyle, tek kuralla çizilsin; bilinmeyen gemi T1'den ayrılsın.

**Architecture:** Önce `getShipTier` iki yeni değer döndürür (`'T1'`, `'unknown'`) ve tier'ı okuyan her yer buna uyar. Sonra `ShipImage` köşe ve rozeti 3/8 kuralıyla çizer. Son görevde sekiz kullanım yeri ona geçer, BR `ShipIcon` silinir.

**Tech Stack:** Next.js App Router, React, Tailwind v4, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-18-ship-image-design.md`

## Global Constraints

- Branch: `refactor/ship-image` (main'in üstünde; ilk commit 3eaa5a4a faction köşe çizgisi, korunur).
- Yalnız frontend. Backend, `.graphql` ve generated dosyalara dokunulmaz.
- `rounded-*` yok (düz tasarım).
- `KillmailCard` (Most Valuable kartı) `ShipImage`'e geçmez; yalnız yeni tier değerlerine uyar.
- Rozet boyutu = `Math.round(size * 3 / 8)` px (64→24, 40→15, 32→12, 24→9).
- Köşe renkleri: T1 `amber-800` (bugünkü), T2/T3 kendi token'ları, faction `--color-tier-faction-line`, unknown yeni `--color-tier-unknown: #52525b`.
- Commit mesajları İngilizce, Claude imzası yok.

## Review Focus

1. **Tier'ı olan ama ikonu olmayan değer** (`'T1'`, `'unknown'`) `SHIP_TIER_ICONS[tier].src` gibi bir okumaya düşerse çöker — share card (`lib/shareCard/killmailShare.ts:77`) ve Timeline (`TimelineChart.tsx:293`) T1 gemide ikon çizmeye çalışmamalı. Görev 1'de share card testi.
2. **Dogma'sı var ama 422/1692 yok** (`dogma(attr(9, 42))`): artık `'T1'`, `null` değil. Görev 1 testi.
3. **Filtre formu** (`KillmailFilterForm`) kendi `ShipTierFilter` türünü kullanıyor; `ShipTier`'a bağlı olmadığı doğrulanmalı, URL'deki tier filtresi değişmemeli. Görev 1'de `build` bunu yakalar.
4. **Bilinmeyen gemi + adet etiketi** (`ReportListRow`): `shipType` null iken `children` yine çizilmeli. Görev 2 testi.
5. **Boyut tablosunda olmayan bir `size`** (ör. 48): rozet yine 3/8 (18 px) olmalı, sabit bir sınıfa düşmemeli. Görev 2 testi.

---

### Task 1: `getShipTier` T1 ile bilinmeyeni ayırır

**Files:**

- Modify: `frontend/src/utils/shipTier.ts`
- Modify: `frontend/src/utils/shipTier.spec.ts`
- Modify: `frontend/src/components/ShipTierCorner/ShipTierCorner.tsx` (`FROM`, `TIER_CORNER_VAR`)
- Modify: `frontend/src/components/ShipTierBadge/ShipTierBadge.tsx` (`SHIP_TIER_ICONS`)
- Modify: `frontend/src/components/BattleReport/TimelineChart.tsx:211-213,256,290-295`
- Modify: `frontend/src/lib/shareCard/killmailShare.ts:52,77`
- Modify: `frontend/src/app/globals.css` (`--color-tier-unknown: #52525b;` tier token'larının yanına)
- Test: `frontend/src/lib/shareCard/killmailShare.spec.ts` (yoksa oluştur)

**Interfaces:**

- Produces:
  - `type ShipTier = 'T1' | 'T2' | 'T3' | 'faction' | 'officer' | 'unknown'`
  - `getShipTier(type: TieredType | null | undefined): ShipTier`
  - `SHIP_TIER_ICONS: Partial<Record<ShipTier, { src: string; alt: string }>>` — yalnız T2, T3, faction, officer.
  - `TIER_CORNER_VAR: Record<ShipTier, string>` — `default` anahtarı kalkar.
  - `ShipTierCorner({ tier: ShipTier; className?: string })`, `ShipTierBadge({ tier: ShipTier; className?: string })` — ikonu olmayan tier için `null` döner.

- [ ] **Step 1: `shipTier.spec.ts`'i yeni sözleşmeye çevir**

`toBeNull()` beklentileri değişir:

```ts
expect(getShipTier(null)).toBe('unknown');
expect(getShipTier(undefined)).toBe('unknown');
expect(getShipTier({ dogmaAttributes: null })).toBe('unknown');
expect(getShipTier(dogma())).toBe('unknown');
expect(getShipTier({})).toBe('unknown');
// rozetsiz meta grupları (1, 15, …) → 'T1'
expect(getShipTier({ metaGroupId: 1 })).toBe('T1');
expect(getShipTier({ metaGroupId: 15 })).toBe('T1');
expect(getShipTier(dogma(attr(TECH_LEVEL, 1), attr(META_GROUP, 1)))).toBe('T1');
expect(getShipTier(dogma(attr(9, 42)))).toBe('T1');
expect(getShipTier(dogma(attr(META_GROUP, 2)))).toBe('T1');
```

Mevcut T2/T3/faction/officer beklentileri aynen kalır.

- [ ] **Step 2: Çalıştır, kırıldığını gör**

Run: `yarn workspace frontend vitest run src/utils/shipTier.spec.ts`
Expected: FAIL (`null` alındı, `'unknown'`/`'T1'` beklendi)

- [ ] **Step 3: `getShipTier`'ı güncelle**

`type` yoksa ya da `metaGroupId == null` ve dogma boşsa `'unknown'`; haritada olmayan meta grup ve dogma fallback'inin sonu `'T1'`. Dosya başındaki yorum yeni sözleşmeyi anlatsın.

- [ ] **Step 4: Testi geçir**

Run: `yarn workspace frontend vitest run src/utils/shipTier.spec.ts`
Expected: PASS

- [ ] **Step 5: Share card için başarısız test**

`killmailShare.spec.ts`'te, share verisini kuran fonksiyon (`killmailShare.ts` içinde `getShipTier` çağıran fonksiyon) `metaGroupId: 1` ve `shipType: null` gemiyle çağrıldığında `tierIcon` `null`; `metaGroupId: 2` ile `'/icons/t2.svg'`.

Run: `yarn workspace frontend vitest run src/lib/shareCard`
Expected: FAIL ya da tip hatası (`SHIP_TIER_ICONS['T1']` undefined)

- [ ] **Step 6: Tüketicileri uyarla**

- `SHIP_TIER_ICONS` `Partial` olur; `ShipTierBadge` ikonu yoksa `null`.
- `ShipTierCorner`: `FROM` her tier için tam harita — `T1: 'from-amber-800'`, `unknown: 'from-tier-unknown'`, diğerleri bugünkü (faction `from-tier-faction-line`). `DEFAULT_FROM` kalkar.
- `TIER_CORNER_VAR`: `T1: '--color-amber-800'`, `T2`, `T3`, `faction: '--color-tier-faction-line'`, `officer: '--color-amber-800'`, `unknown: '--color-tier-unknown'`.
- `TimelineChart`: `tierColor(tier)` doğrudan `TIER_CORNER_VAR[tier]`; `loss.hull` yoksa `getShipTier(null)` zaten `'unknown'`; ikon `SHIP_TIER_ICONS[tier]` varsa çizilir.
- `killmailShare.ts`: `tierIcon: SHIP_TIER_ICONS[tier]?.src ?? null`.
- Bugün `getShipTier(...) &&` ile rozet koşullayan yerler (`AttackerRow`, `KillmailSummaryCard`, `TopShipsCard`, `IntelLocalPanel`, `IntelDscanPanel`, `KillmailRow`, `KillmailCard`, `ShipIcon`) artık her zaman truthy alır: koşulu `SHIP_TIER_ICONS[tier]` yap ki T1'de boş bir sarmalayıcı çizilmesin. (Görev 3 bu yerlerin çoğunu zaten değiştirecek; burada yalnız derlensin ve davranış aynı kalsın.)

- [ ] **Step 7: Test + build**

Run: `yarn workspace frontend vitest run && yarn workspace frontend build`
Expected: tüm testler PASS, build hatasız

- [ ] **Step 8: Commit**

```bash
git add -A frontend/src
git commit -m "refactor(ship-tier): tell Tech I from an unknown hull"
```

---

### Task 2: `ShipImage` bileşeni

**Files:**

- Create: `frontend/src/components/ShipImage/ShipImage.tsx`
- Test: `frontend/src/components/ShipImage/ShipImage.spec.tsx`

**Interfaces:**

- Consumes: Görev 1'deki `getShipTier`, `ShipTierCorner`, `ShipTierBadge`, `SHIP_TIER_ICONS`.
- Produces:

```ts
export interface ShipImageType {
  id: number;
  name: string;
  metaGroupId?: number | null;
  dogmaAttributes?: { attribute_id: number; value: number }[] | null;
}
export default function ShipImage(props: {
  shipType: ShipImageType | null | undefined;
  size: number;
  className?: string;
  priority?: boolean;
  children?: React.ReactNode;
}): JSX.Element;
```

- [ ] **Step 1: Başarısız testleri yaz**

```tsx
it('draws the badge at 3/8 of the image', () => {
  // size 64 → 24px, 32 → 12px, 48 → 18px
  // render <ShipImage shipType={{ id: 1, name: 'Sabre', metaGroupId: 2 }} size={32} />
  // container.querySelector('[data-tier-badge]') style.width === '12px' && style.height === '12px'
});
it('has no badge for Tech I but still a corner', () => {
  // metaGroupId: 1 → no [data-tier-badge]; .from-amber-800 present
});
it('draws an unknown hull with a grey corner', () => {
  // { id: 1, name: 'X' } (no meta, no dogma) → .from-tier-unknown, no badge
});
it('draws an empty tile with a question mark when the hull is missing', () => {
  // shipType={null} size={32} → [data-ship-unknown] present, no <img>, wrapper style 32x32
});
it('keeps children on top, even for a missing hull', () => {
  // children <span>3</span> rendered for shipType present and for null
});
```

- [ ] **Step 2: Çalıştır, kırıldığını gör**

Run: `yarn workspace frontend vitest run src/components/ShipImage`
Expected: FAIL (modül yok)

- [ ] **Step 3: Bileşeni yaz**

- Sarmalayıcı: `relative shrink-0 bg-white/5` + `className`, `style={{ width: size, height: size }}`.
- `shipType` varsa: `<ShipTierCorner tier={tier} />`; ikon varsa `<div data-tier-badge className="absolute top-0 left-0 z-20" style={{ width: b, height: b }}><ShipTierBadge tier={tier} className="size-full" /></div>`, `b = Math.round(size * 3 / 8)`; sonra `<EveImage kind="ship" id name size priority />`.
- `shipType` yoksa: `data-ship-unknown`, ortada `QuestionMarkCircleIcon` (`text-ink-muted`, boyutu `size / 2`), köşe yok.
- `children` her durumda en sonda.

- [ ] **Step 4: Testi geçir**

Run: `yarn workspace frontend vitest run src/components/ShipImage`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/ShipImage
git commit -m "feat(ship-image): one component for a hull, its tier corner and badge"
```

---

### Task 3: Sekiz yeri `ShipImage`'e taşı

**Files:**

- Modify: `frontend/src/components/KillmailsTable/KillmailRow.tsx:66-87` — `Link` kalır, içi `<ShipImage size={64} className="transition-opacity hover:opacity-80" />`.
- Modify: `frontend/src/components/KillmailSummaryCard/KillmailSummaryCard.tsx:174-191` — `size={64} priority`; `border border-amber-900/80` kalkar.
- Modify: `frontend/src/components/AttackersCard/AttackerRow.tsx:104-123` — `size={32}`; elle yazılmış soru işareti kutusu kalkar (bilinmeyen hal `ShipImage`'te). `shipType?.id` yoksa `shipType={null}` geç.
- Modify: `frontend/src/components/TopShipsCard/TopShipsCard.tsx:70-85` — `size={32}`.
- Modify: `frontend/src/components/Intel/IntelDscanPanel.tsx:62-74` — `size={64}`.
- Modify: `frontend/src/components/Intel/IntelLocalPanel.tsx:55-75` — `size={32}`; `ship` yokken çizilen elle kutu kalkar, `Tooltip` yalnız gemi varken kalır.
- Modify: `frontend/src/components/BattleReport/ReportListRow.tsx:91-106` — `size={32}`, adet etiketi `children` olur. `EveImage kind="type"` yerine `ShipImage`'in `kind="ship"`'i kullanılır.
- Delete: `frontend/src/components/BattleReport/ShipIcon.tsx`; `PilotsTab.tsx`, `ShipsTab.tsx`, `TimelineTab.tsx` (ve `index.ts`, varsa) `ShipImage` ile `ShipImageType` kullanır. `ShipIconType` → `ShipImageType`.
- Test: mevcut `ReportListRow.spec.tsx`, `PilotsTab.spec.tsx`, `ShipsTab.spec.tsx`, `TimelineTab.spec.tsx`, Intel spec'leri.

**Interfaces:**

- Consumes: Görev 2'deki `ShipImage`, `ShipImageType`.

- [ ] **Step 1: `ReportListRow.spec.tsx`'e rozet testi ekle (başarısız)**

T2 bir gövde için listede `[data-tier-badge]` bulunur.

Run: `yarn workspace frontend vitest run src/components/BattleReport/ReportListRow.spec.tsx`
Expected: FAIL

- [ ] **Step 2: Sekiz yeri taşı, `ShipIcon`'u sil**

Yukarıdaki dosya listesine göre. Artık kullanılmayan `ShipTierCorner`/`ShipTierBadge`/`EveImage`/`getShipTier`/`QuestionMarkCircleIcon` importlarını temizle.

- [ ] **Step 3: Kalan doğrudan kullanım kalmadı mı**

Run: `grep -rn "ShipTierCorner\|ShipTierBadge" frontend/src --include=*.tsx | grep -v "spec\|components/ShipTier\|components/ShipImage\|KillmailCard"`
Expected: çıktı yok

- [ ] **Step 4: Test + build + lint + prettier**

Run: `yarn workspace frontend vitest run && yarn workspace frontend build && yarn workspace frontend lint`
Expected: testler PASS, build hatasız; lint uyarı sayısı main'den fazla değil ve dokunulan dosyaları anmıyor. Ardından `npx prettier --check` değişen dosyalar üzerinde temiz.

- [ ] **Step 5: Commit**

```bash
git add -A frontend/src
git commit -m "refactor(ship-image): draw every hull tile through ShipImage"
```
