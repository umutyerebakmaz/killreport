# `/workers` kart görünümü — tasarım

**Tarih:** 2027-01-01
**Branch:** `feat/worker-status-cards` (#414'ün üstünde)
**İlgili:** [tek ortak döngü](2027-01-01-worker-status-shared-loop-design.md)

## Amaç ve neden

Sayfa iki soruya hızlı cevap versin: "bir sorun var mı?" ve "şu worker ne
durumda?". Bugün 31 kuyruk aynı ağırlıkta tablo satırları olarak duruyor ve
"Unhealthy" yazısı nedenini söylemiyor.

## Yaklaşımlar

1. **Sabit gruplar, sorunlar üstte (seçilen).** Her kartın yeri bellidir, yalnız
   sorunlu kart en üste çıkar.
2. **Duruma göre gruplar.** Özeti daha net, ama durum 5 saniyede bir değiştiği
   için kartlar sürekli yer değiştirir.

## Kart

Her worker bir karttır. `.card` yüzeyi kullanılır, köşeler düzdür, durum işareti
karedir.

```text
┌────────────────────────────┐
│ ■ WORKING                  │
│ Character Info             │
│ worker:info:characters     │
├──────────────┬─────────────┤
│ 340          │ 1           │
│ Pending      │ Consumers   │
└──────────────┴─────────────┘
```

| Durum   | Kural                          | Renk      |
| ------- | ------------------------------ | --------- |
| Stalled | `health` = `STALLED`           | `danger`  |
| Working | consumer var, bekleyen iş var  | `caution` |
| Ready   | consumer var, bekleyen iş yok  | `success` |
| Off     | consumer da bekleyen iş de yok | soluk gri |

- Off kartlar gizlenmez, aynı boyda ve soluk durur.
- Ham kuyruk adı kartın üstüne gelince görünür.
- **redisq:** aynı kart, sayıların yerinde "Last progress". Durumu `Running`
  (yeşil) veya `Stopped` (kırmızı).

**Değişen rakamlar:** yalnız değişen haneler 200 ms `ease-out` ile kayar; sayı
artınca yeni hane alttan, azalınca üstten gelir. İlk açılışta ve azaltılmış
harekette animasyon yoktur. Özetteki kutular da aynısını kullanır.

## Sayfa

Yukarıdan aşağıya:

1. **Özet.** Sorun yoksa "All systems healthy", varsa nedeni: "1 queue stalled:
   Discord Webhook". Yanında toplam bekleyen iş, veritabanı boyutu ve son
   güncelleme zamanı. "Total Queues", "Active Workers" ve "Processing" kalkar.
2. **Needs attention.** Stalled kuyruklar ve durmuş redisq. Kart yalnız burada
   görünür, düzelince grubuna döner. Sorun yoksa bölüm hiç çizilmez.
3. **Worker grupları.** `groupQueues`'un bugünkü grupları ve sırası. redisq,
   "zKillboard Workers" grubunun ilk kartı olur. Boş kalan grup çizilmez.
4. **Retry queues.** `killreport.wait` ve `killreport.parking`, yalnız mesaj
   sayısıyla. Parking'de mesaj varsa kırmızıdır.
5. **Redis.** Bugünkü değerler, en altta.

Kart dizilişi: telefonda 1, tablette 2, geniş ekranda 4 sütun.

**Özet neye bakar:** stalled kuyruklar, durmuş redisq, parking'de bekleyen
mesajlar ve kopmuş Redis bağlantısı. API'deki `healthy` yalnız stalled kuyrukları bildiği için sayfa özeti
kendisi çıkarır.

## Kod

- `frontend/src/utils/workerCards.ts`: kart durumu, sorunlu kartlar ve özet
  metni. Saf fonksiyonlar, testli.
- `frontend/src/components/WorkerCard/WorkerCard.tsx`: yalnız görünüm.
- `frontend/src/app/workers/page.tsx`: veriyi alır ve bölümleri dizer; eski tablo
  bileşenleri ve kullanılmayan `formatUptime` silinir.

## Testler

- Dört durumun kuralı; `killreport.*` kuyrukları kart olmaz.
- Stalled kart yalnız "Needs attention"da yer alır.
- Özet metni: sorun yok, tek kuyruk, birden çok kuyruk, redisq durmuş, parking
  dolu.

Ardından frontend testleri, `lint` ve `build`. Görünüme kullanıcı bakar.

## Kapsam dışı

- API, worker ve veritabanı değişmez.
- Geçmiş grafikleri: API geçmiş değer tutmuyor.
- Worker'ın çalışması gerekip gerekmediğini bilmek: Off, bekleyen işi olmayan
  kapalı worker demektir.
- RabbitMQ'ya ulaşılamadığında bütün kuyrukların 0 ve kapalı görünmesi: bugünkü
  davranış.
