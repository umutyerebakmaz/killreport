# Kill tarihindeki fiyatlar — tasarım

Tarih: 2026-12-01 · Dal: `feat/kill-date-prices`

## Amaç ve neden

Bugün bir killmail'in ISK değeri, yazıldığı anda `market_prices.sell` ile
(Jita'nın o günkü en düşük satış fiyatı) hesaplanıyor. Canlı kill'ler için bu
fiilen kill günü fiyatı; ama:

1. zKillboard'dan içe aktarılan eski kill'ler (bugün ~12 bin, 2007–2025) bugünün
   fiyatıyla değerleniyor. Taşınan oyuncu zKillboard'da gördüğünden çok farklı
   rakam görüyor; "geçmişi kusursuz görsün" hedefine ters.
2. `backfill-values` her çalıştığında **bütün** kill'leri o günün fiyatına
   kaydırıyor. Formül düzeltmesi için bile güvenle çalıştırılamıyor.
3. Bugün piyasada olmayan eşya 0 ISK sayılıyor; eski tarihte fiyatı vardı.

Hedef: her kill'in değeri tek bir kuraldan, kill tarihinin fiyatından gelsin;
kuralı istediğimiz kadar yeniden çalıştırmak aynı sonucu versin.

## Hedefler

- Kill tarihli fiyat kuralı (aşağıda) canlı ve geçmiş **her** kill'e uygulanır
  (kullanıcı kararı: A).
- Killmail sayfasındaki eşya satırları da aynı fiyatı gösterir; satırlar
  toplamı tutar.
- Depolama yalnızca gerçekten gereken fiyatlarla sınırlı kalır.

## Hedef dışı

- zKillboard'un elle tutulan sabit fiyat listesi (Molok, Revenant…) ve
  titan/supercarrier için üretim maliyeti hesabı. Gerekirse ayrı iş.
- Fiyat kaynağı olarak ESI market history (yalnızca son ~1 yılı veriyor).
- Tüm EVE Ref arşivini ya da tüm Jita geçmişini saklamak.
- `market_prices` tablosunu kaldırmak: `Type.jitaPrice` (eşya sayfası, "bugünkü
  fiyat") ve `queue-prices`/`worker-prices` olduğu gibi kalır.

## Anti-hedefler

- Aynı kill'in değerinin, hangi kod yolundan (Rust/Node, writer/backfill/
  resolver) hesaplandığına göre farklı çıkması.
- Toplamla eşya satırlarının birbirini tutmaması.

## Kaynak

EVE Ref günlük dosyaları:
`https://data.everef.net/market-history/<yyyy>/market-history-<yyyy-mm-dd>.csv.bz2`

- ~620 KB bz2, ~53 bin satır (tüm bölgeler); Jita (`region_id = 10000002`)
  ~8–10 bin satır/gün (2018 ve 2025 örneklerinde ölçüldü).
- Sütunlar: `average,date,highest,lowest,order_count,volume,http_last_modified,region_id,type_id`.
- Yalnızca `average` kullanılır (zKillboard ve EVE-KILL de öyle).
- Dosyalar diske kaydedilmez; akış olarak okunur.

ESI değil, dolayısıyla `esiClient` kuralı uygulanmaz; ama istek yine
`User-Agent` taşır ve aynı dosyayı tekrar tekrar indirmemek için tablo
"bu gün bu eşya için bakıldı" bilgisini tutar (aşağıda).

## Fiyat kuralı

Bir eşyanın, kill zamanı `K` (UTC) olan bir killmail'deki birim fiyatı:

```
gün    = K'nin UTC tarihi
son    = gün veya öncesindeki en son average   (EVE-KILL kuralı)
medyan = [gün - 30, gün] aralığındaki average'ların medyanı
fiyat  = min(son, medyan)                      (orta yol, kullanıcı kararı)
```

- Kill günü kendi dosyası varsa `son` o günün ortalamasıdır; yoksa (canlı kill,
  dosya ertesi gün yayınlanır) bir önceki günün.
- **Pencerede hiç fiyat yoksa** (eşya 30 gün boyunca Jita'da işlem görmemiş:
  officer modüller, nadir faction eşyalar): `son` geriye doğru aranmaya devam
  eder, **en fazla 365 gün**; bulunan değer fiyattır (medyan uygulanmaz, tek
  değer var). 365 günde de yoksa **0** (kullanıcı kararı: C).
- **Henüz yüklenmemiş günler:** gereken günlerin satırları daha yoksa (canlı
  kill, yeni içe aktarılan eski kill) fiyat geçici olarak `market_prices.sell`
  (bugünkü fiyat), o da yoksa 0. Bu değer "kesinleşmemiş" sayılır ve günlük
  iş onu kesin fiyatla yeniden hesaplar (aşağıda, _Kesinleşme_).
- Böylece kesinleşmiş bir değer `market_prices`'a hiç bağlı değildir ve kural
  her çalıştırmada aynı sonucu verir.
- Değişmeyen özel durumlar: blueprint kopyası 0,01 ISK.
- **Değişen özel durum:** kapsül (grup 29) 10 ISK → **10.000 ISK**
  (zKillboard ve EVE-KILL ile aynı; konuşmada önerildi, itiraz gelmedi).

### Kural tek yerde: bir PostgreSQL fonksiyonu

Kural Rust (`killmail-value`), Node (`calculate-killmail-values.ts`) ve GraphQL
resolver'ında ayrı ayrı yazılırsa zamanla ayrışır. Bu yüzden (benim kararım)
kural bir SQL fonksiyonunda yaşar:

```sql
kill_date_prices(type_ids int[], kill_date date)
  RETURNS TABLE (type_id int, price double precision, settled boolean)
```

`settled`: o eşyanın fiyatı kesin mi — `[K-30, K]` penceresinin 31 günü de
yüklü (NULL satır yüklü sayılır) ve ya pencerede bir değer var, ya pencere
tamamen NULL iken geri aramada bulunan en yeni değerden `K-31`'e kadar her gün
yüklü, ya da geri aramada hiç değer yokken `K-365 … K-31` aralığının tamamı
yüklü (fiyat 0). `settled = false` iken `price` geçici yedektir.

Üç çağıran da bunu kullanır. Kapsül/BPC özel durumları fonksiyonun dışında,
mevcut `compute` içinde kalır (eşyaya ve `singleton`'a bağlılar, tarihe değil).
Fonksiyon el yazımı bir migration ile oluşturulur; Prisma fonksiyonları
görmez, drift üretmez.

## Depolama

Yeni tablo `market_history`, Prisma modeli olarak (`backend/prisma/schema/`;
migration `backend/prisma/CLAUDE.md` prosedürüyle):

| sütun   | tür              | not                                            |
| ------- | ---------------- | ---------------------------------------------- |
| type_id | int              |                                                |
| date    | date             |                                                |
| average | double precision | NULL = "o gün dosyada bu eşya yoktu"           |
| PK      | (type_id, date)  | fonksiyonun aralık sorgusu bu indeksi kullanır |

NULL satırı, aynı (gün, eşya) için dosyanın tekrar indirilmesini önler.

**Hangi satırlar saklanır:** bir kill'de geçen her eşya `T` ve kill günü `K`
için `(T, K-30 … K)` aralığındaki günler; pencere tamamen boşsa geri arama için
`K-31`'den geriye, değer bulunana ya da `K-365`'e varana kadar olan günler.
Başka hiçbir şey.

**Boyut tahmini** (2026-11-30 veritabanından ölçülen (gün, eşya) çiftleri):

- Bugünkü veriyle ~270 bin çift; 30 günlük pencereyle günler örtüştüğü için
  eski kill'lerde en kötü ~1,6 milyon, 2026'da günde ~3–5 bin eşya →
  yılda ~1,5 milyon satır (~130 MB/yıl, kaba tahmin). Geri arama yalnızca
  nadir eşyalar için, bu tahmine küçük bir ek.
- Kıyas: tüm Jita geçmişi ~60 milyon satır (~5 GB).

Not: konuşmada verdiğim "yılda ~35 MB" rakamı medyan penceresinden önceydi;
pencere ile gerçek tahmin yukarıdaki.

## Yapı (kullanıcı kararı: kuyruk + worker)

`queue-prices` / `worker-prices` kalıbında, yalnızca Rust (yeni alan, Node
ikizi yok — benim kararım; tablonun Node yazarı olmayacak).

### `queue-market-history` (Rust, `backend-rs/queues/`)

- Gereken ama `market_history`'de satırı (NULL dahil) olmayan `(gün, eşya)`
  çiftlerini SQL ile bulur:
  - her kill × eşya için `K-30 … K`;
  - penceresi tamamen yüklenmiş ve tamamen NULL olanlar için geri aramanın
    sıradaki 30 günlük dilimi (`K-60 … K-31`, sonra `K-90 … K-61` …,
    `K-365`'e kadar). Her tarama bir dilim ilerler; nadir bir eşyanın geri
    araması böylece birkaç gecede tamamlanır.
  - Henüz yayınlanmamış günler elenir (bugün; dün, dosya yoksa).
- Benzersiz günleri **`everef_market_history_queue`** kuyruğuna `{date}`
  mesajı olarak koyar (kaynak öneki `everef_`; CLAUDE.md'deki `esi_*` /
  `zkillboard_*` kuralına üçüncü kaynak — CLAUDE.md'ye eklenir). Confirmed
  publish, `x-max-priority: 10`.
- Zenginleştirme kuyruğu: veritabanından okur, olanı atar; kaldığı yerden
  devam eder.

### `worker-market-history` (Rust, `backend-rs/workers/`, `runner` üzerinde)

- Mesajdaki gün `D` için dosyayı indirir (`User-Agent` ile), Jita satırlarını
  akış olarak okur.
- `D` için gereken eşyaları kuyrukla **aynı SQL** ile yeniden bulur (mesaj
  yalnızca tarihi taşır); her biri için `average`'ı ya da NULL'ı yazar,
  `ON CONFLICT DO NOTHING`. Tablonun tek sahibi.
- **404:** `D` yayın gecikmesi içindeyse (bugünden 3 gün yeni) mesaj düşer,
  satır yazılmaz, sonraki tarama yeniden dener. Daha eskiyse "o gün veri yok"
  sayılır ve gereken eşyalar için NULL satırları yazılır; gün bir daha
  indirilmez. (Benim kararım. Kontrol: EVE Ref'te 2007 ve 2011 dosyaları var,
  2003 yok; en eski kill'imiz 2007.)

### Kesinleşme ve yeniden hesaplama

- `killmails`'e yeni sütun **`values_settled boolean NOT NULL DEFAULT false`**
  (benim kararım). Değer yazılırken, ship ve tüm eşyalar için
  `kill_date_prices(…).settled` true ise true yazılır; değilse false.
  Değeri yazan her yol (Rust/Node writer, Rust/Node backfill) bunu da yazar.
- `queue-backfill-values`'a **`--unsettled`** bayrağı (Rust ve Node):
  yalnızca `values_settled = false` kill'leri kuyruğa koyar.
- **İlk yükleme:** elle `queue:market-history:rs` (worker kuyruğu boşaltana
  kadar, geri arama dilimleri için birkaç kez), sonra
  `queue:backfill-values:rs` (tüm kill'ler; yeni kural ve kapsül değeri).
- **Günlük:** systemd timer `queue-market-history` (EVE Ref dosyayı
  yayınladıktan sonra), ardından ayrı bir timer `queue-backfill-values
--unsettled`. İkisi aynı gece çakışırsa zarar yok: kesinleşmemiş kill'ler
  ertesi gece yine seçilir. Canlı kill'ler (~800/gün) ertesi gece, içe
  aktarılan eski kill'ler fiyat günleri yüklenince kendiliğinden kesinleşir.
- Bir kez kesinleşen değer, kural değişmedikçe yeniden hesaplansa da aynı
  çıkar.

## Okuma tarafı

- `killmail-value::type_info` → `market_prices.sell` yerine
  `kill_date_prices(type_ids, kill_date)`; `settled` bilgisini de döner.
  `compute`'un aritmetiği değişmez (kapsül değeri hariç).
- Node `calculate-killmail-values.ts` aynı fonksiyonu `$queryRaw` ile çağırır
  (Node writer ve Node backfill hâlâ çalışıyor).
- GraphQL: kill tarihinin birim fiyatı (`unitPrice: Float`, BPC için 0,01,
  kapsül için 10.000) killmail sayfasındaki **her** fiyatlı satıra gelir:
  `KillmailItem`, fitting slotlarındaki `FittingModule` ve kurbanın gemisi.
  Yeni okuma servisi `services/killmail/item-prices.service.ts` (düz
  `async function`) + kill başına toplu DataLoader.
- Frontend: `KillmailSummaryCard.tsx` (`getShipPrice`, sabit 670 = 10 ISK)
  ve `FittingItem.tsx` `jitaPrice.sell` yerine `unitPrice` kullanır.
  `Type.jitaPrice` başka sayfalarda "bugünkü fiyat" olarak kalır.
- `resolvers/killmail/fields.ts` içindeki önbelleksiz `totalValue` /
  `destroyedValue` / `droppedValue` yedek hesapları da aynı fiyatı kullanır;
  oradaki `CAPSULE_TYPE_ID = 670` grup 29'a çevrilir (bilinen eski hata).

## Builder'a kalanlar

- EVE Ref'in günlük dosyayı kaçta yayınladığı → timer saatleri.
- `kill_date_prices`'ın tam SQL'i ve performansı (yüz eşyalık bir kill için
  tek sorgu; PK aralık taraması).
- Kuyruk SQL'inin büyük veride performansı (gerekirse gün bazında
  parçalanır).
- `market_history` budaması: gerekmiyor sayıyorum, kill silinmez.

## Benim verdiğim kararlar (gözden geçirmen için)

1. Kural tek bir SQL fonksiyonunda (`kill_date_prices`).
2. Yalnızca Rust; `market_history`'nin Node yazarı yok.
3. Kuyruk adı `everef_market_history_queue`, yeni kaynak öneki `everef_`.
4. 404 politikası: 3 günden eski gün → "veri yok", NULL satırları.
5. Kesinleşme sütunu `killmails.values_settled` ve `--unsettled` bayrağı;
   tarih aralığı timer'ı yok.
6. Geri arama 30 günlük dilimlerle, her taramada bir dilim.
7. Gemi ve fitting satırları da kill tarihinin fiyatını gösterir.
