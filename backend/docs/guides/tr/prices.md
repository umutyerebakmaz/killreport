# Fiyatlar - kullanım kılavuzu

> English: [../en/prices.md](../en/prices.md)

KillReport'un bir killmail'e nasıl ISK değeri verdiği, fiyatları hangi
işlerin güncel tuttuğu ve bir şey yanlış göründüğünde neye bakılacağı.
Worker bazındaki ayrıntılar bu kılavuzun bağlantı verdiği runbook'larda.

## İki fiyat tablosu

|                  | `market_prices`                                                                  | `market_history`                                           |
| ---------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Cevapladığı      | "Şu an ne kadar?"                                                                | "Kill günü ne kadardı?"                                    |
| Kaynak           | ESI'den canlı Jita 4-4 emirleri                                                  | EVE Ref günlük dosyaları, Jita (10000002) `average`        |
| Biçim            | Tip başına tek satır, her çalışmada üzerine yazılır                              | `(type_id, date, average)`, gereken her gün için bir satır |
| Dolduran         | `queue:prices:rs` + `worker:prices:rs`                                           | `queue:market-history:rs` + `worker:market-history:rs`     |
| Kullanıldığı yer | Tip sayfasındaki `jitaPrice`; geçmişi olmayan tipin geçici değeri                | Kill'in kesinleşmiş değeri                                 |
| Runbook          | [worker-documentation.md](../../workers/worker-documentation.md#worker-pricests) | [market-history.md](../../workers/market-history.md)       |

`market_prices`, her iki taraftaki en iyi %5'lik Jita emirlerinin hacim
ağırlıklı ortalamasıdır. `market_history` dosyanın tamamını değil, yalnızca
bir killmail'in ihtiyaç duyduğu (gün, tip) çiftlerini tutar; NULL bir
`average` "o gün Jita'da işlem yok" demektir.

## Bir killmail nasıl değerlenir

Killmail'deki her tip, UTC kill günü D'de SQL fonksiyonu `kill_date_prices`
ile fiyatlanır. Rust (`killmail-value`), Node (`calculate-killmail-values.ts`)
ve killmail sayfası (`unit-prices.service.ts`) hep bu fonksiyonu çağırır,
böylece üçü her zaman aynı sonucu verir.

1. **Kesin fiyat** — tip için [D-30, D] aralığının 31 günü de yüklendiğinde:
   `min(penceredeki son NULL olmayan ortalama, pencerenin medyanı)`.
2. **Pencerede işlem yoksa** — [D-365, D-31] aralığındaki en yeni NULL
   olmayan ortalama; tamamen yüklenmiş bir yılda hiç yoksa 0.
3. **Geçici fiyat** — bu günlerden biri eksikken, aşağıdakilerden değeri
   olan ilki. Killmail `values_settled = false` ile kaydedilir.
   1. 1. adımdaki kural, pencerenin yüklü günleriyle.
   2. [D-365, D-31] aralığındaki en yeni NULL olmayan ortalama.
   3. Bugünün `market_prices.sell` değeri. Tek bir uçuk satış emri onu
      bozabildiği için sona kalır.
   4. 0.

Piyasa fiyatının yerine geçen sabit fiyatlar:

| Ne                                         | Birim fiyat |
| ------------------------------------------ | ----------- |
| Kapsül grubundaki kurban gövdesi (grup 29) | 10.000 ISK  |
| Blueprint kopyası (`singleton = 2`)        | 0,01 ISK    |

Bir killmail, ancak içindeki her tip kesinleşince kesinleşir.

Bir konteynerin (ya da hangardaki bir geminin) içindeki eşyalar diğer
eşyalar gibi, kendi düştü ve yok oldu miktarlarıyla sayılır. Bkz.
[killmail-items.md](../../workers/killmail-items.md).

## Bir gün ne zaman yüklenebilir

EVE Ref bir günün dosyasını gün bittikten kısa süre sonra yayınlar, ama
geçmiş verisi geldikçe birkaç gün boyunca yeniden yazmaya devam eder
(2026-12-01'de 2026-11-30 dosyasında 970 Jita satırı vardı; tamamlanmış bir
günde yaklaşık 10.500 olur). Bu yüzden worker bugünden 3 günden (UTC) yeni
bir günü hiç indirmez:

| Kill günü | İlk yükleme | Kill kesinleşebilir             |
| --------- | ----------- | ------------------------------- |
| D         | D + 4       | D + 4 veya sonraki çalıştırmada |

Son dört günün kill'leri her zaman kesinleşmemiş görünür. Bu beklenen bir
durumdur.

## Günlük kullanım

İki worker'ı başlat, sonra zinciri çalıştır:

```bash
yarn worker:market-history:rs
yarn worker:backfill-values:rs
yarn prices:kill-date:rs
```

`prices:kill-date:rs`, `queue:market-history:rs && queue:backfill-values:rs --unsettled`
demektir. `&&` sadece yayıncıları sıraya koyar: backfill, yeni günler
yüklenmeden kuyruğa girebilir, bu yüzden bir kill olabileceğinden bir gece
geç kesinleşebilir. Sonraki çalıştırma onu yakalar. Sunucuda zinciri iki
systemd zamanlayıcısı çalıştırır: 07:00 ve 08:00 UTC.

`market_prices` ayrıca `queue:prices` (günlük zamanlayıcı) ve
`worker:prices` ile güncellenir.

### Rust script'ine bayrak vermek

`:rs` script'i bayrağı, Node script'i gibi doğrudan alır:

```bash
yarn queue:backfill-values:rs --unsettled
```

Script zaten `cargo run … -- <komut>` ile bittiği için sizin eklediğiniz bir
`--` işe argüman olarak gider ve iş onu bilinmeyen bayrak sayıp durur.

## İlk yükleme

Boş bir veritabanında
[market-history.md](../../workers/market-history.md#first-load) adımlarını
izle. Jita'da hiç işlem görmeyen tipler (SKIN'ler, faction modülleri,
blueprint'ler) her çalıştırmada 30 günlük bir dilim geriye gider ve
sonunda 0'a sabitlenir; bu yüzden ilk yükleme `queue:market-history:rs`'in
yaklaşık on iki kez çalışmasını gerektirir.

## Kontroller

Bağlantıyı bir kez ayarla (Git Bash):

```bash
U=$(grep -E '^DATABASE_URL=' backend/.env | cut -d= -f2- | tr -d '"' | sed 's/?.*//')
```

Hâlâ gereken günler ve her birinde kaç tip:

```bash
psql "$U" -c "SELECT day, count(*) AS types FROM market_history_needs() GROUP BY 1 ORDER BY 1"
```

Listede yalnızca son birkaç gün olmalı. Her birinde bir iki tip olan daha
eski günler, hiç işlem görmeyen tiplerin geriye bakma dilimleridir; her
çalıştırmada azalırlar.

Güne göre kesinleşmemiş killmail'ler:

```bash
psql "$U" -c "SELECT killmail_time::date AS day, count(*) FROM killmails WHERE NOT values_settled GROUP BY 1 ORDER BY 1"
```

Son dört gün beklenir. Daha eskisi, `market_history`'de bir günün eksik
olduğunu ya da zincirin çalışmadığını gösterir.

Yüklenmiş günler ve satırlarının kaçında fiyat var:

```bash
psql "$U" -c "SELECT date, count(*) AS rows, count(average) AS priced FROM market_history WHERE date >= current_date - 14 GROUP BY 1 ORDER BY 1"
```

`priced` normalde `rows`'un yarısından epey fazladır. 0'a yakın olduğu bir
gün, yarım bir dosyadan yüklenmiştir.

## Sorun giderme

**Yakın bir gün eksik.** Son dört gün için normal, bkz.
[Bir gün ne zaman yüklenebilir](#bir-gün-ne-zaman-yüklenebilir). Kaynakla
karşılaştır:

```bash
curl -sI https://data.everef.net/market-history/2026/market-history-2026-11-30.csv.bz2 | grep -iE "content-length|last-modified"
```

Tamamlanmış bir gün yaklaşık 550-650 KB'tır. Çok daha küçük bir dosya hâlâ
doluyordur.

**Bir gün yarım dosyadan yüklenmiş** (az `priced` satırı). NULL satırları
`market_history_needs`'in o günü tekrar istemesini engeller, yani kendi
kendine düzelmez. Günü sil ve kill'lerini kesinleşmemiş yap, tek
transaction içinde; sonraki çalıştırma günü yeniden yükler:

```sql
BEGIN;
DELETE FROM market_history WHERE date = '2026-11-30';
UPDATE killmails SET values_settled = false
 WHERE killmail_time >= '2026-11-30' AND killmail_time < '2026-12-01';
COMMIT;
```

Bu satır siler: yalnızca günün gerçekten yarım olduğunu kontrol ettikten
sonra çalıştır. Worker yakın günleri atlamayı öğrenmeden önce, 2026-12-01'de
bir kez gerekti.

**Değerlerin hepsi 0.** `market_history` ve `market_prices` boş: `queue:prices:rs` ve
`worker:prices:rs`'i, ardından backfill'i çalıştır.

**Kurban satırı olmayan bir killmail** asla kesinleşmez ve her `--unsettled`
çalıştırmasında yeniden kuyruğa girer. 2026-12-01 itibarıyla hiç yoktu.

## Ayrıca bakınız

- [market-history.md](../../workers/market-history.md) — market history worker'ı
- [backfill-values-guide.md](../../workers/backfill-values-guide.md) — değerleri yeniden hesaplama
- [capsule-value-calculation.md](../../workers/capsule-value-calculation.md) — kapsül kuralı
- [kill-date prices spec](../../../../docs/superpowers/specs/2026-12-01-kill-date-prices-design.md)
