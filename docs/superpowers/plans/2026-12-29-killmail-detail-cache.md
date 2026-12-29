# Killmail sayfası cache'ini kısaltma planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sonradan düzelen ISK değeri ve isimler killmail sayfasında en geç 5 dakikada görünür; cache temizleme mutation'ları gerçekten temizler.

**Architecture:** Önce response cache anahtarı okunur hale gelir, böylece `CacheManager` kalıpları tutar ve eski kayıtlar devre dışı kalır. Sonra süre 5 dakikaya iner ve resolver'daki ikinci cache kalkar.

**Tech Stack:** TypeScript, `@envelop/response-cache`, ioredis, Vitest.

**Spec:** [2026-12-29-killmail-detail-cache-design.md](../specs/2026-12-29-killmail-detail-cache-design.md)

## Global Constraints

- Anahtar biçimi: `response-cache:{session}:{operationName}:{hash}`; operasyon adı yoksa `anonymous`.
- `hash`, `defaultBuildResponseCacheKey` sonucudur.
- `CACHE_TTL.KILLMAIL_DETAIL` = `300_000` ms.
- Öteki sorguların süreleri, `invalidate`, Rust kodu ve migration'lar değişmez.
- Üretilen dosyalar elle düzenlenmez, codegen ile yenilenir.
- Kod, yorum ve commit mesajları İngilizce. Commit'lerde Claude imzası yok.

## Review Focus

- Aynı sorguyu iki farklı kullanıcı çalıştırır: anahtarlar farklı olmalı, biri ötekinin cevabını görmemeli (Task 1).
- Aynı operasyon farklı killmail ID'siyle çalışır: anahtarlar farklı olmalı (Task 1).
- İstemci operasyon adı göndermez: anahtar yine geçerli olmalı, `undefined` içermemeli (Task 1).
- Redis kapalıyken killmail sayfası açılır: resolver veriyi yine döndürmeli (Task 2).
- Olmayan killmail istenir: `null` dönmeli (Task 2).

---

### Task 1: Okunur response cache anahtarı

**Files:**

- Modify: `backend/src/plugins/response-cache.plugin.ts`
- Test: `backend/src/plugins/response-cache.plugin.spec.ts`

**Interfaces:**

- Produces: Redis anahtarı `response-cache:{session}:{operationName}:{hash}`. Task 2'nin temizleme kalıpları buna dayanır.

- [ ] **Step 1: Kırılan testleri yaz**

`vi.mock('@envelop/response-cache')` gerçek `defaultBuildResponseCacheKey`'i `importOriginal` ile geçirir, yalnız `useResponseCache` sahte kalır. `Options` tipine `buildResponseCacheKey` eklenir.

```ts
describe('buildResponseCacheKey', () => {
  const params = {
    documentString: 'query Killmail($id: ID!) { killmail(id: $id) { id } }',
    operationName: 'Killmail' as string | undefined,
    variableValues: { id: '1' },
    sessionId: 'public',
    context: {},
  };

  it('names the session and the operation in front of the hash', async () => {
    const { buildResponseCacheKey } = pluginOptions();
    expect(await buildResponseCacheKey(params)).toMatch(
      /^response-cache:public:Killmail:[0-9a-f]{64}$/,
    );
  });

  it('gives other variables and other sessions their own key', async () => {
    const { buildResponseCacheKey } = pluginOptions();
    const keys = await Promise.all([
      buildResponseCacheKey(params),
      buildResponseCacheKey({ ...params, variableValues: { id: '2' } }),
      buildResponseCacheKey({ ...params, sessionId: 'user-a' }),
      buildResponseCacheKey({ ...params, sessionId: 'user-b' }),
    ]);
    expect(new Set(keys).size).toBe(4);
  });

  it('says anonymous when the request names no operation', async () => {
    const { buildResponseCacheKey } = pluginOptions();
    expect(
      await buildResponseCacheKey({ ...params, operationName: undefined }),
    ).toMatch(/^response-cache:public:anonymous:[0-9a-f]{64}$/);
  });
});
```

- [ ] **Step 2: Kırmızıyı gör**

Run: `yarn workspace backend test src/plugins/response-cache.plugin.spec.ts`
Expected: üç yeni test FAIL (`buildResponseCacheKey is not a function`).

- [ ] **Step 3: `useResponseCache` seçeneklerine `buildResponseCacheKey` ekle**

Tipi kütüphanenin `BuildResponseCacheKeyFunction`'ı. Yorum, `CacheManager`'ın bu önekle temizlediğini söyler.

- [ ] **Step 4: Yeşili gör**

Run: Step 2'nin komutu. Expected: PASS.

- [ ] **Step 5: Commit**

`fix(cache): give response cache keys a readable prefix`

---

### Task 2: 5 dakikalık süre ve tek cache

**Files:**

- Modify: `backend/src/config/cache.ts`, `backend/src/resolvers/killmail/queries.ts`, `backend/src/utils/cache-manager.ts`, `backend/src/schemas/Cache.graphql`
- Test: `backend/src/config/cache.spec.ts`, `backend/src/utils/cache-manager.spec.ts`
- Create: `backend/src/resolvers/killmail/killmail.spec.ts`
- Docs: `backend/docs/redis-cache/cache-optimization.md`, `backend/docs/redis-cache/cache-optimization-summary.md`

**Interfaces:**

- Consumes: Task 1'in anahtar biçimi.
- Produces: `CacheManager.getStats()` ve `CacheStats` artık `killmailDetailKeys` içermez.

- [ ] **Step 1: Kırılan testleri yaz**

`cache.spec.ts`:

```ts
it('holds a killmail page for five minutes, like the killmail list', () => {
  expect(TTL_PER_SCHEMA_COORDINATE['Query.killmail']).toBe(300_000);
});
```

`killmail.spec.ts` (sahteler `date-counts.spec.ts` ile aynı düzende, `prisma.killmail.findUnique` ile):

- `reads the row from the database and never touches Redis`: `redis.get` ve `redis.setex` reddeden sahteler; satırda `total_value: 210_000_000`; sonuç `totalValue` 210000000, iki sahte de çağrılmamış.
- `returns null for a killmail that does not exist`.

`cache-manager.spec.ts`:

- `clearKillmail` detay anahtarı silmez. Kalıpları sırayla: `response-cache:*:Killmail:*`, `response-cache:*:ShareKillmail:*`, `response-cache:*:Killmails:*`, `killmails:list:*`, `killmails:dateCounts:*`. `ENTITY_CLEARERS` tablosundan çıkıp kendi testini alır.
- `clearAllKillmails` kalıpları: `killmails:list:*`, `killmails:dateCounts:*`, `killmails:mostvaluable:*`, `response-cache:*:Killmail*`, `response-cache:*:ShareKillmail:*`, `response-cache:*:MostValuableKillmails*`.
- `getStats` sonucu `killmailDetailKeys` içermez.

- [ ] **Step 2: Kırmızıyı gör**

Run: `yarn workspace backend test src/config/cache.spec.ts src/utils/cache-manager.spec.ts src/resolvers/killmail/killmail.spec.ts`
Expected: yeni ve değişen testler FAIL. `returns null` testi Redis sahtesi reddettiği için o da FAIL.

- [ ] **Step 3: Kodu değiştir**

- `cache.ts`: `KILLMAIL_DETAIL: 300_000`. Yorum nedeni söyler: values settle and names arrive after the kill is saved.
- `queries.ts`: `killmail` resolver'ından Redis okuma ve yazması, kullanılmayan `CACHE_TTL` import'u (dosyada başka kullanımı yoksa) çıkar.
- `cache-manager.ts` ve `Cache.graphql`: Step 1'deki kalıplar; `killmailDetailKeys` kalkar.

- [ ] **Step 4: Codegen**

Run: `yarn workspace backend codegen && yarn workspace frontend codegen`
Expected: ikisi de hatasız; üretilen dosyalardaki tek fark `killmailDetailKeys`.

- [ ] **Step 5: Yeşili gör**

Run: Step 2'nin komutu. Expected: PASS.

- [ ] **Step 6: Dokümanları güncelle**

İki dosyada killmail satırları 5 dakika ve yeni nedeni gösterir; `killmail:detail` ve `killmailDetailKeys` geçen yerler kalkar; response cache bölümüne anahtar biçimi eklenir. Örnek olarak kullanılan `killmail:detail` kodu `character:detail` olur. Başka eski bilgi bu işte düzeltilmez.

Run: `grep -rn "killmail:detail\|killmailDetailKeys" backend/src backend/docs frontend/src`
Expected: çıktı yok.

- [ ] **Step 7: Commit**

`fix(killmails): cache the killmail page for five minutes, in one place`

---

### Task 3: Doğrulama

- [ ] **Step 1: Tam set** (resolver ve `.graphql` değişti, CLAUDE.md'ye göre `qa` agent'ı arka planda)

`yarn test`, backend `build`, frontend `lint` ve `build`, `npx prettier --check .`
Expected: hepsi geçer; lint sayısı `main` ile aynı.

- [ ] **Step 2: Canlı kontrol** (port 4010'daki backend yeni kodu çalıştırırken)

1. `Killmail` operasyonu iki kez: ilkinde `extensions.responseCache.hit` `false` ve `ttl` 300000, ikincisinde `hit` `true`.
2. Redis'te anahtar `response-cache:public:Killmail:` ile başlar, TTL'i 300 saniyeyi geçmez.
3. `clearKillmailCache` sonrası aynı sorgu yeniden `hit: false`.

`clearKillmailCache` bütün killmail sayfalarının ve listelerinin yerel cache'ini temizler; kayıtlar kendiliğinden yeniden dolar.
