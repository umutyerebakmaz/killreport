# Killmail sayfasının 90 günlük cache'i — tasarım

**Tarih:** 2026-12-29
**İlgili:** [öldürme günü fiyatları](2026-12-01-kill-date-prices-design.md), #286, #358

## Amaç ve neden

90 gün, "killmail asla değişmez" varsayımıyla seçildi. Killmail'in kendisi
değişmiyor, ama sayfa sonradan düzelen veriler de gösteriyor:

- **ISK değeri:** yeni bir kill geçici fiyatla kaydedilir
  (`values_settled = false`), kesin değeri günler sonra backfill yazar.
- **İsimler:** pilot ve corporation ESI'dan sonradan çekilebilir.

Sayfa bu veriler düzelmeden açılırsa eski hâli 90 gün kalır. Amaç, düzelen
verinin sayfaya kendiliğinden yansıması.

## Bugünkü durum

Aynı sayfa iki yerde 90 gün saklanıyor:

- `killmail:detail:{id}` (`backend/src/resolvers/killmail/queries.ts:40`):
  yalnız `killmails` satırı.
- Response cache (`backend/src/config/cache.ts:108`): cevabın tamamı.
  90 gün burada #286'dan beri etkili.

İkisi ayrı zamanda dolduğu için toplam değer eski, modül fiyatları yeni
olabilir.

`CacheManager` response cache'i `response-cache:*` kalıbıyla temizlemeye
çalışıyor, ama anahtarlar düz SHA-256 hash. Yerel Redis'teki 606 anahtarın
hiçbiri kalıba uymuyor; temizleme mutation'ları bu cache'e dokunmuyor.

## Ölçüm (2026-12-29, yerel, cache'siz, istekler tek tek)

| Killmail                                   | Süre               |
| ------------------------------------------ | ------------------ |
| Rastgele 39 killmail, p50 / p95            | 26 ms / 94 ms      |
| En çok eşyalı üçü (653-879 eşya)           | yaklaşık 70-210 ms |
| 1.814 saldırgan (veritabanındaki en büyük) | yaklaşık 790 ms    |

Killmail'lerin %99'unda 67 veya daha az saldırgan var. 672.267 killmail'in
178.390'ının değeri kesinleşmemiş. Eşzamanlı yük ölçülmedi.

## Hedefler

- Backfill'in veya isim worker'larının yazdığı veri sayfada en geç 5 dakikada
  görünür, killmail listesiyle aynı.
- Toplam değer ile modül fiyatları aynı anda okunur.
- Temizleme mutation'ları response cache'i gerçekten temizler.
- Bugün Redis'te duran 90 günlük kayıtlar elle iş gerektirmeden devre dışı kalır.

## Hedef dışı

- Fiyat kuralı, backfill ve worker'lar. Rust ve migration değişikliği yok.
- Öteki sorguların süreleri.
- `invalidate` içindeki `KEYS` taraması.

## Yaklaşımlar

1. **Herkese 5 dakika (seçilen).** Tek kural, isimleri de çözer. Bedeli: 5
   dakikadan sonra açılan sayfa sorguları yeniden çalıştırır; ölçüm bunun ucuz
   olduğunu gösterdi.
2. **Kesinleşene 90 gün, kesinleşmeyene 5 dakika.** Daha az sorgu, ama eksik
   isimler için ayrı kural ister ve fiyat kuralı değişince elle temizlik
   gerekir.
3. **Backfill worker'ı cache'i silsin.** Rust worker'ına Redis bağımlılığı
   ekler, isimleri çözmez, değer yazan her yeni yolun bunu hatırlaması gerekir.

## Tasarım

1. **Süre.** `CACHE_TTL.KILLMAIL_DETAIL` 300 saniye olur, "never change" yorumu
   nedeniyle birlikte düzeltilir.
2. **Tek cache.** `killmail` resolver'ındaki `redis.get` / `redis.setex`
   kalkar; satır her seferinde veritabanından okunur. `CacheManager`'daki
   `killmail:detail` temizlikleri ve artık hep 0 dönecek `killmailDetailKeys`
   istatistiği de kalkar (`Cache.graphql`, codegen). Frontend bu alanı
   kullanmıyor.
3. **Okunur anahtar.** Response cache plugin'ine `buildResponseCacheKey`
   verilir: `response-cache:{session}:{operationName}:{hash}`. `hash`,
   kütüphanenin varsayılan hash'idir; sorgu metnini, değişkenleri ve oturumu
   içermeye devam eder. Operasyon adı yoksa yerine `anonymous` yazılır.
   Anahtar biçimi bütün sorgular için değişir.
4. **Paylaşım sorgusu.** `ShareKillmail` da killmail verisi taşır.
   `clearKillmail` ve `clearAllKillmails` onu da temizler.

## Geçiş

Eski anahtarları yeni kod hiç okumaz; kendi süreleri dolunca silinirler. İlk
açılışta bütün response cache bir kez soğuk başlar.

## Testler

- Plugin: anahtarın biçimi; farklı oturum ve farklı değişkenin farklı anahtar
  vermesi; operasyon adı olmayan istek.
- Süre: `Query.killmail` 300 saniye.
- Resolver: `killmail` Redis'e dokunmaz, değeri veritabanından döndürür.
- `cache-manager.spec.ts`: yeni kalıplar.
- Elle: sayfa sorgusu iki kez çalıştırılır, ikincisi cache'ten gelir;
  `clearKillmailCache` sonrası yeniden veritabanından okunur.

## Doküman

`backend/docs/redis-cache/cache-optimization.md` ve
`cache-optimization-summary.md` yeni süreye, anahtar biçimine ve kalkan
`killmail:detail`'e göre güncellenir.
