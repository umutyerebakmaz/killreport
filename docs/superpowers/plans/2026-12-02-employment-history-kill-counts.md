# Employment History: şirket başına kill ve loss sayıları — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Hedef:** Employment History sekmesinde her şirket satırı, karakterin o
dönemde o şirketteyken katıldığı kill ve yaşadığı loss sayısını gösterir.

**Mimari:** `CharacterCorporationHistory.killLossTotals: KillLossTotals!` bir
field resolver'dır. DataLoader satırları karakter başına toplar ve tek bir
servis çağrısı yapar. Servis dönemleri `LEAD(start_date)` ile kurar, kill ve
loss sayılarını tek bir `$queryRaw` ile `record_id` başına hesaplar ve sonucu
300 saniye Redis'te tutar.

**Teknoloji:** GraphQL Yoga, graphql-codegen, Prisma `$queryRaw`, DataLoader,
Redis, Next.js, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-02-employment-history-kill-counts-design.md`

## Genel Kısıtlar

- Sayım: kill = karakterin `attackers` satırı, loss = `victims` satırı; ikisi
  de `DISTINCT killmail_id`. Killmail'in `corporation_id`'si satırın şirketi
  olmalı ve `killmail_time` `[start_date, end_date)` aralığında olmalı; güncel
  şirketin bitişi yoktur.
- Önbellek anahtarı `character:corporation-history-kill-loss:{characterId}`,
  TTL `300`. Geçmişin anahtarı ve TTL'i (`7200`) değişmez.
- `::BIGINT` sonuçlar önbelleğe yazılmadan önce `Number()` ile çevrilir.
- Generated dosyalar elle düzenlenmez; önce backend codegen, sonra frontend
  codegen çalışır. Yalnızca yarn kullanılır.
- Branch ve commit mesajları İngilizce olur; commit'lere Claude attribution
  eklenmez.

## Spec'ten küçük sapma

Codegen'de mapper yok, bu yüzden resolver'ın parent'ı generated
`CharacterCorporationHistory` tipidir. `characterId` parent'ta tip güvenli
taşınabilsin diye şemaya `characterId: Int!` olarak eklenir. Spec bu alanı
"şemada görünmez" diye tanımlamıştı. Bu alan kaydın gerçek bir özelliği ve
sızdırdığı bir bilgi yok. Alternatif, `codegen.ts`'e mapper eklemek; bu da
tek bir alan için bütün generated tip düzenini değiştirmek demek olurdu.

## İnceleme Odağı

1. Aynı şirkete iki kez girilmiş: her satır yalnızca kendi dönemini saymalı
   (Task 1 SQL; Task 4 elle doğrulama).
2. Tam sınır anında olan killmail: yeni döneme sayılır, ikisine birden
   sayılmaz (`>=` başlangıç, `<` bitiş).
3. Geçmişi henüz çekilmemiş ya da killmail'i olmayan karakter: her satır
   `0 / 0` gösterir, hata vermez (Task 2 testi).
4. Önbellekten dönen değer: `Map` JSON'a yazılamaz; önbellekten okunan değer
   de aynı `Map` olarak dönmeli (Task 1 testi).
5. Aynı şirket ID'sinin ardışık iki satırı: `LEAD` sırası, servisin JS
   sırasıyla aynı (`start_date, record_id`) olmalı, yoksa bitişler kayar.

---

### Task 1: Servis — dönem başına kill/loss sayıları

**Files:**

- Modify: `backend/src/services/character/character-corporation-history.service.ts`
- Test: `backend/src/services/character/character-corporation-history.service.spec.ts`

**Interfaces:**

- Produces:
  `export interface KillLossTotals { kills: number; losses: number }` ve
  `export async function getCorporationHistoryKillLossTotals(characterId: number): Promise<Map<number, KillLossTotals>>`.
  Anahtar `recordId`'dir. Dönemi olmayan karakter için boş `Map` döner.
- Produces: `CorporationHistoryRow` ve `getCorporationHistory` satırları artık
  `characterId: number` alanını taşır.

- [ ] **Step 1: Failing testleri yaz** (mevcut spec dosyasına; `prisma`
      mock'una `$queryRaw: vi.fn()` eklenir)

```ts
describe('getCorporationHistoryKillLossTotals', () => {
  it('maps BigInt counts to numbers keyed by record id and caches for 300 s', async () => {
    prisma.$queryRaw.mockResolvedValue([
      { record_id: BigInt(2), kills: BigInt(12), losses: BigInt(3) },
      { record_id: BigInt(1), kills: BigInt(0), losses: BigInt(1) },
    ]);
    const totals = await getCorporationHistoryKillLossTotals(42);
    expect(totals.get(2)).toEqual({ kills: 12, losses: 3 });
    expect(totals.get(1)).toEqual({ kills: 0, losses: 1 });
    expect(redis.setex).toHaveBeenCalledWith(
      'character:corporation-history-kill-loss:42',
      300,
      expect.any(String),
    );
  });

  it('returns the same Map from the cache without querying', async () => {
    prisma.$queryRaw.mockResolvedValue([
      { record_id: BigInt(2), kills: BigInt(12), losses: BigInt(3) },
    ]);
    await getCorporationHistoryKillLossTotals(42);
    redis.get.mockResolvedValue(redis.setex.mock.calls[0][2]);
    prisma.$queryRaw.mockClear();

    const cached = await getCorporationHistoryKillLossTotals(42);
    expect(cached.get(2)).toEqual({ kills: 12, losses: 3 });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});
```

Mevcut `getCorporationHistory` beklentilerine her satır için
`characterId: 42` eklenir.

- [ ] **Step 2: Çalıştır, fail ettiğini gör**

Run: `yarn workspace backend vitest run src/services/character/character-corporation-history.service.spec.ts`
Expected: FAIL — `getCorporationHistoryKillLossTotals` export edilmemiş;
`characterId` beklentisi tutmuyor.

- [ ] **Step 3: Uygula**

`getCorporationHistory` satırına `characterId: row.character_id` eklenir.
Yeni fonksiyon önbellekte `[recordId, kills, losses][]` dizisi tutar ve okurken
`Map`'e çevirir. Sorgu:

```sql
WITH stints AS (
  SELECT record_id, corporation_id, start_date,
         LEAD(start_date) OVER (ORDER BY start_date, record_id) AS end_date
  FROM character_corporation_history
  WHERE character_id = ${characterId}
),
kills AS (
  SELECT DISTINCT a.killmail_id, a.corporation_id, k.killmail_time
  FROM attackers a JOIN killmails k ON k.killmail_id = a.killmail_id
  WHERE a.character_id = ${characterId}
),
losses AS (
  SELECT v.killmail_id, v.corporation_id, k.killmail_time
  FROM victims v JOIN killmails k ON k.killmail_id = v.killmail_id
  WHERE v.character_id = ${characterId}
)
SELECT s.record_id,
  (SELECT COUNT(*) FROM kills x
    WHERE x.corporation_id = s.corporation_id
      AND x.killmail_time >= s.start_date
      AND (s.end_date IS NULL OR x.killmail_time < s.end_date))::BIGINT AS kills,
  (SELECT COUNT(*) FROM losses x
    WHERE x.corporation_id = s.corporation_id
      AND x.killmail_time >= s.start_date
      AND (s.end_date IS NULL OR x.killmail_time < s.end_date))::BIGINT AS losses
FROM stints s
```

- [ ] **Step 4: Testleri çalıştır, geçtiğini gör**

Run: aynı komut. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/character/character-corporation-history.service.ts backend/src/services/character/character-corporation-history.service.spec.ts
git commit -m "feat(character): count kills and losses per employment stint"
```

### Task 2: Şema, DataLoader ve field resolver

**Files:**

- Modify: `backend/src/schemas/CharacterCorporationHistory.graphql`
- Modify: `backend/src/services/dataloaders.ts` (`DataLoaderContext`,
  `createDataLoaders`, yeni `createCorporationHistoryKillLossTotalsLoader`)
- Modify: `backend/src/services/dataloaders.spec.ts` (loader adları listesi)
- Modify: `backend/src/resolvers/character/corporation-history.ts`
- Create: `backend/src/resolvers/character/corporation-history.spec.ts`

**Interfaces:**

- Consumes: Task 1 `getCorporationHistoryKillLossTotals`, `KillLossTotals`.
- Produces: GraphQL `CharacterCorporationHistory.characterId: Int!` ve
  `killLossTotals: KillLossTotals!`; loader
  `loaders.corporationHistoryKillLossTotals: DataLoader<number, Map<number, KillLossTotals>>`.

- [ ] **Step 1: Şemayı değiştir ve backend codegen'i çalıştır**

Tipe şu iki alan eklenir: `characterId: Int!` ve
`"Kills and losses while in this corporation, within this record's dates" killLossTotals: KillLossTotals!`.
Run: `yarn workspace backend codegen`. Expected: hatasız biter.

- [ ] **Step 2: Failing testleri yaz**

`corporation-history.spec.ts` (`fields.spec.ts` kalıbında: `@services/prisma`
mock'lanır, loader `load` bir `vi.fn`):

```ts
it('picks its own record from the character map', async () => {
  load.mockResolvedValue(new Map([[7, { kills: 12, losses: 3 }]]));
  expect(
    await fields.killLossTotals({ recordId: 7, characterId: 42 }, {}, ctx, {}),
  ).toEqual({ kills: 12, losses: 3 });
  expect(load).toHaveBeenCalledWith(42);
});

it('gives 0 / 0 to a record with no counts', async () => {
  load.mockResolvedValue(new Map());
  expect(
    await fields.killLossTotals({ recordId: 8, characterId: 42 }, {}, ctx, {}),
  ).toEqual({ kills: 0, losses: 0 });
});
```

`dataloaders.spec.ts` listesine `'corporationHistoryKillLossTotals'` eklenir.

- [ ] **Step 3: Çalıştır, fail ettiğini gör**

Run: `yarn workspace backend vitest run src/resolvers/character/corporation-history.spec.ts src/services/dataloaders.spec.ts`
Expected: FAIL — `killLossTotals` resolver'ı yok, loader adı eksik.

- [ ] **Step 4: Uygula**

Loader, `createKillmailPricesLoader` kalıbını izler: her `characterId` için
servisi çağırır (`Promise.all`) ve anahtar sırasıyla `Map`'leri döner. Resolver
`load(parent.characterId)` çağırır, sonra
`.get(parent.recordId) ?? { kills: 0, losses: 0 }` döner.

- [ ] **Step 5: Test ve build**

Run: `yarn workspace backend test` ve ardından `yarn workspace backend build`.
Expected: ikisi de geçer.

- [ ] **Step 6: Commit**

```bash
git add backend/src/schemas/CharacterCorporationHistory.graphql backend/src/services/dataloaders.ts backend/src/services/dataloaders.spec.ts backend/src/resolvers/character/corporation-history.ts backend/src/resolvers/character/corporation-history.spec.ts
git commit -m "feat(graphql): expose killLossTotals on CharacterCorporationHistory"
```

### Task 3: Frontend — satırda iki sayı

**Files:**

- Modify: `frontend/src/graphql/CharacterCorporationHistory.graphql`
- Modify: `frontend/src/components/EmploymentHistoryList/EmploymentHistoryList.tsx`
- Test: `frontend/src/components/EmploymentHistoryList/EmploymentHistoryList.spec.tsx`

**Interfaces:**

- Consumes: Task 2 `killLossTotals { kills losses }`.

- [ ] **Step 1: Dokümana `killLossTotals { kills losses }` ekle ve frontend
      codegen'i çalıştır**

Run: `yarn workspace frontend codegen`. Expected: hatasız biter.

- [ ] **Step 2: Failing testi yaz**

`entry()` fixture'ına `killLossTotals: { kills: 12, losses: 3 }` eklenir.

```ts
it('shows the kills and losses of the stint', () => {
  renderList([entry()]);
  expect(screen.getByText('12 Kills')).toBeTruthy();
  expect(screen.getByText('3 Losses')).toBeTruthy();
});
```

- [ ] **Step 3: Çalıştır, fail ettiğini gör**

Run: `yarn workspace frontend vitest run src/components/EmploymentHistoryList`
Expected: FAIL — metin bulunamıyor.

- [ ] **Step 4: Uygula**

Satırın sağına iki `<span>` eklenir: `{kills} Kills` `text-success` ile,
`{losses} Losses` `text-danger` ile. Sayılar `text-sm` ve sabit hizalı
(`tabular-nums`) olur.

- [ ] **Step 5: Test, lint, build**

Run: `yarn workspace frontend test`, `yarn workspace frontend lint`,
`yarn workspace frontend build`.
Expected: test ve build geçer. Lint sayısı `main` ile aynı kalır ve
değiştirilen dosyalar için yeni kayıt çıkmaz.

- [ ] **Step 6: Commit**

```bash
git add frontend/src/graphql/CharacterCorporationHistory.graphql frontend/src/components/EmploymentHistoryList/EmploymentHistoryList.tsx frontend/src/components/EmploymentHistoryList/EmploymentHistoryList.spec.tsx
git commit -m "feat(character): show kills and losses per corporation in employment history"
```

### Task 4: Gerçek veriyle doğrulama

Unit testler SQL'i mock'lar. Bu task, sorgunun gerçek veritabanında doğru
çalıştığını kanıtlar.

- [ ] **Step 1:** Backend'i çalıştır (`yarn dev:backend`) ve geçmişi plus
      killmail'i olan bir karakter için şu sorguyu `:4000/graphql`'e gönder:
      `{ characterCorporationHistory(characterId: X) { recordId corporationId startDate endDate killLossTotals { kills losses } } }`.
      Expected: hata yok. Güncel şirketin sayıları sıfırdan farklı.
- [ ] **Step 2:** Aynı karakterin toplamlarını karşılaştır:
      `characterKillLossTotals.losses`, satırların loss toplamından küçük
      olmamalı. Fark, geçmişin ilk kaydından önceki ya da şirket ID'si
      uyuşmayan killmail'lerdir. Bu karşılaştırmayı kullanıcıya rapor et.
- [ ] **Step 3:** Prettier:
      `npx prettier --check` ile değişen bütün dosyalar kontrol edilir.
