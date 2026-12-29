# Giriş istemeyen mutation'ların silinmesi — tasarım

**Tarih:** 2026-12-29
**İlgili:** [killmail detay cache'i](2026-12-29-killmail-detail-cache-design.md), #408

## Amaç ve neden

17 mutation'ı hesabı olmayan biri de çağırabiliyor. Kuyrukları binlerce işle
doldurabilir, ortak ESI bütçesini harcatabilir ve cache'i sürekli boşaltabilir.
Hiçbirini frontend, script veya deploy dosyaları çağırmıyor. Amaç bu kapıyı
kapatmak.

## Bugünkü durum

| Mutation                                                                                                             | Yaptığı iş                                      | Yerine                                                          |
| -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | --------------------------------------------------------------- |
| `startAllianceSync`                                                                                                  | ESI'dan listeyi çeker, kuyruğa yazar            | `queue:alliances:rs`                                            |
| `startRegionSync`, `startConstellationSync`                                                                          | aynı                                            | `queue:regions:rs`, `queue:constellations:rs`                   |
| `startCategorySync`, `startItemGroupSync`, `startTypeSync`                                                           | aynı                                            | `queue:categories:rs`, `queue:item-groups:rs`, `queue:types:rs` |
| `startDogmaAttributeSync`, `startDogmaEffectSync`                                                                    | aynı                                            | `queue:dogma-attributes:rs`, `queue:dogma-effects:rs`           |
| `startTypeDogmaSync`                                                                                                 | ID'leri istekten veya veritabanından alır       | `queue:type-dogma:rs`                                           |
| `clearKillmailCache`, `clearCharacterCache`, `clearCorporationCache`, `clearAllianceCache`, `clearAllKillmailCaches` | Redis anahtarlarını siler                       | `redis-cli` (aşağıda)                                           |
| `refreshCharacter`                                                                                                   | tek pilotu kuyruğa yazar, pilot başına 5 dakika | haftalık `queue:characters`                                     |
| `createUser`, `updateUser`                                                                                           | bellekteki örnek listeyi değiştirir             | yok, örnek kod                                                  |

İlk sekiz sync, ESI'yı resolver içinden çağırıyor (`alliance`, `region`,
`constellation` doğrudan, diğer beşi servis üzerinden). CLAUDE.md bunu yasaklıyor.

Aynı durumda, kullanılmayan üç sorgu da var:

- `user`, `users`: uydurma "John Doe" ve "Jane Smith" kayıtlarını döndürüyor.
- `cacheStats`: herkese açık; her çağrıda Redis'te beş `KEYS` taraması yapıyor.

## Yaklaşımlar

1. **Silmek (önerilen).** Açık tamamen kapanır, kullanılmayan kod gider.
   Bedeli: bu işler API'den yapılamaz, sunucuda komut çalıştırmak gerekir.
2. **Giriş ve izinli karakter listesi.** API'den kullanım sürer. Bedeli: yeni bir
   yönetici kavramı, yeni `.env` satırı ve kimsenin çağırmadığı kodun bakımı.
3. **Yalnız giriş istemek.** En küçük değişiklik, ama zayıf: EVE hesabı olan
   herkes girebilir.

## Tasarım

**Silinenler**

- Yukarıdaki 17 mutation ve yalnız onların kullandığı input/payload tipleri.
- `user`, `users`, `cacheStats` sorguları, `CacheStats` ve `CacheOperation`
  tipleri, `resolvers/user/` ve `resolvers/cache/` klasörleri,
  `Cache.graphql`.
- `CacheManager`'da çağıranı kalmayanlar: `clear*`, `getStats`,
  `getMemoryUsage`, `healthCheck`, `warmupCache` ve testleri.
- `backend/docs/workers/character-refresh-cost-analysis.md` ve
  `backend/docs/README.md`'deki bağlantısı; konusu yalnız `refreshCharacter`.

**Kalanlar**

- `User` tipi: `me` ve giriş cevabı kullanıyor.
- `CacheManager.getRedisMetrics`: worker sayfası kullanıyor.
- ESI servisleri: Node kuyruk script'leri kullanıyor.
- `recordBattleReportView` ve `shareIntelReport`: ziyaretçi özelliği oldukları
  için girişsiz kalıyor.
- Response cache anahtarındaki işlem adı (#408): elle temizleme buna dayanıyor.

**Elle cache temizleme.** `cache-optimization.md`'deki mutation örneklerinin
yerine geçer:

```bash
redis-cli -u "$REDIS_URL" --scan --pattern 'response-cache:*:Killmail:*' \
  | tr -d '\r' | xargs -r redis-cli -u "$REDIS_URL" del
```

**Geri dönmesin diye test.** Şemadaki mutation listesini sabitleyen bir test
eklenir. Yeni bir mutation eklendiğinde test düşer ve ekleyen, giriş isteyip
istemediğini orada yazmak zorunda kalır. Girişsiz olanlar gerekçesiyle ayrı
listelenir.

## Kapsam dışı

- İstek sınırının girişli kullanıcıları tek kovada toplaması (ayrı PR; önce
  canlıda doğrulanacak).
- Giriş isteyen diğer mutation'ların yetki kontrolünün incelenmesi.
- Kullanılmayan Node kuyruk script'leri (#315).

## Doğrulama

- İki codegen, iki tarafın testleri, build ve lint.
- Çalışan backend'e canlı istek: silinen bir mutation şema hatası vermeli;
  `workerStatus` ve `me` çalışmaya devam etmeli.
- Yeni `redis-cli` komutu yerelde denenir.
