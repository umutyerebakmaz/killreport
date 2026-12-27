# Rust statik veri 2: evren zinciri (tasarım)

Tarih: 2026-12-27 · Dal: `feat/rust-universe-chain` · #315, tablo 4

## Amaç ve neden

Statik veri script'lerinin Rust'a geçişi iki PR'a bölündü. Birincisi (#400,
14 script) birleşti. Bu belge ikincisi: region'dan asteroid belt'e 9 kuyruk
yayıncısı ve 9 worker, toplam 18 script. Bitince tablo 4 tamamlanır.

Yerel veri tam: 114 region, 1.184 constellation, 8.490 system, 8.089 star,
68.407 planet, 344.457 moon, 40.928 belt, 13.978 stargate, 5.210 station.
Adsız satır yok, yörünge numaralarında boşluk yok. Yani bu PR eksik veri
kapatmaz; geçişi bitirir ve ileride yapılacak bir yenilemeyi güvenli kılar.

## Node'da bulunan hatalar

1. **Var olan satır güncellenmiyor.** `worker-regions` ve
   `worker-constellations` tabloda bulduğunu atlıyor. CCP bir adı ya da
   açıklamayı değiştirirse bizde eskisi kalır.
2. **Mesaj kaybolabilir.** `worker-solar-systems` ve `worker-planets`, alt
   mesajları broker onayını beklemeden gönderip kendi mesajını ack'liyor. O
   anda bağlantı koparsa bir sistemin gezegenleri ya da bir gezegenin ayları
   sessizce eksik kalır.
3. **Onarım, ayları gereksiz yere yeniden kuyruğa atıyor.** `queue-planets`
   adsız gezegenin aylarını ve belt'lerini veritabanından okuyup mesaja
   koyuyor, `worker-planets` de onları 1'den başlayarak yeniden
   numaralıyor. Aradan bir ay eksikse kalanların `orbit_index`'i yanlış
   yazılır. Oysa bu satırlar zaten var; adsız olanları `queue-moons` ve
   `queue-asteroid-belts` buluyor.

## Kararlar

Kullanıcının daha önce onayladıkları:

- Mevcut kalıp: script başına bir crate, aynı kuyruklar, aynı mesajlar.
  Node ve Rust birbirinin mesajını okuyabilir.
- Worker'lar hiçbir satırı atlamaz.
- Hatalar Node'da da düzeltilir; Node dosyaları sonra silinecek.
- Rust worker'ları iş bitince kapanmaz, `📊 final` satırını yazıp bekler.
  Node'un topoloji worker'ları 5 saniye sonra kapanıyordu.

Bu belgede önerilenler (onayına sunulan):

- **Değişmeyen satıra dokunulmaz.** Upsert yalnızca bir değer farklıysa
  yazar, değilse `Unchanged` bildirir. Bu tablolarda `updated_at` yok, yani
  bilgi kaybolmaz. Tam bir yenilemede 490.000 gereksiz yazma olmaz ve
  özet satırı CCP'nin gerçekte neyi değiştirdiğini gösterir.
- **`name` zorunludur.** Yanıtta ad yoksa bu bir hatadır; Node var olan adı
  NULL ile ezerdi. Yereldeki 480.000 gök cisminin hepsinin adı var.
- **`queue-planets` boş `moonIds` ve `asteroidBeltIds` gönderir** (3. hata).

## Yaklaşımlar

Script başına bir crate kararı PR 1'de verildi. Burada açık olan, `runner`'ın
topoloji mesajlarını nasıl taşıyacağı. Bugün yalnızca tek bir ID taşıyan
mesajları tanıyor.

1. **`runner`'a varsayılanı olan küçük ekler (seçilen).** Yeni bir
   `handle_body` kancası mesajın ham gövdesini verir; topoloji worker'ı onu
   kendi tipine çevirir. Var olan 33 worker'ın mantığı değişmez. Bedeli:
   gövde iki kez ayrıştırılır, ESI isteğinin yanında ölçülemeyecek kadar
   küçük.
2. **`Worker`'a mesaj tipi eklemek.** Tip açısından daha temiz, ama 33
   worker'ın ve testlerinin hepsine dokunur.
3. **`EntityQueueMessage`'a topoloji alanları eklemek.** En az kod, ama her
   worker'ın mesajı ilgisiz isteğe bağlı alanlar taşır ve eksik bir
   `solarSystemId` ayrıştırmada yakalanmaz.

## Tasarım

### Ortak: `crates/universe-topology` (yeni)

`topology-messages.ts`'in karşılığı: altı kuyruk adı ve altı mesaj tipi, hem
yazma hem okuma yönünde. Alan adları ve sıraları Node ile aynıdır.

| Mesaj         | Alanlar (`queuedAt` ve `source` dışında)                                |
| ------------- | ----------------------------------------------------------------------- |
| Star          | `starId`, `solarSystemId`                                               |
| Stargate      | `stargateId`, `solarSystemId`                                           |
| Station       | `stationId`, `solarSystemId`                                            |
| Planet        | `planetId`, `solarSystemId`, `orbitIndex`, `moonIds`, `asteroidBeltIds` |
| Moon          | `moonId`, `solarSystemId`, `planetId`, `orbitIndex`                     |
| Asteroid belt | `beltId`, `solarSystemId`, `planetId`, `orbitIndex`                     |

`moonIds` ve `asteroidBeltIds` gelmezse boş sayılır; öteki alanlar
zorunludur.

### Ortak: `mq` ve `runner`

- `mq::publish_bodies`: hazır gövdeleri yayınlar ve her birinin broker
  onayını bekler. Düz tamsayı gövdeler (region, constellation, solar system)
  ve topoloji mesajları bunu kullanır.
- `Publisher::publish_bodies`: worker'ların aynı işi `ctx` üzerinden yapması
  için. Varsayılanı hata döndürür, böylece testlerdeki 16 sahte yayıncıya
  dokunulmaz; gerçek yayıncı bunu uygular.
- `Worker::handle_body`: varsayılanı bugünkü `handle_message`'ı çağırır.
- `OUTPUT_QUEUE` yerine `OUTPUT_QUEUES` (liste): solar system dört, planet
  iki kuyruğa yazar. Bugün bu sabiti kullanan üç worker'da tek satır
  değişir, davranış aynı kalır.

### Kuyruk yayıncıları (`backend-rs/queues/`)

| Crate                                                          | ID kaynağı                            | Mesaj       |
| -------------------------------------------------------------- | ------------------------------------- | ----------- |
| `queue-regions`, `queue-constellations`, `queue-solar-systems` | ESI listesi, filtresiz                | Düz tamsayı |
| `queue-stars`, `queue-stargates`, `queue-stations`             | `name IS NULL` satırlar, ID sırasıyla | Topoloji    |
| `queue-planets`, `queue-moons`, `queue-asteroid-belts`         | `name IS NULL` satırlar, ID sırasıyla | Topoloji    |

- "queued" satırı ancak broker her mesajı onaylayınca yazılır.
- Onarım yayıncıları iş yoksa RabbitMQ'ya bağlanmadan 0 ile çıkar.
- Liste ya da sorgu başarısızsa hiçbir şey basılmaz, çıkış kodu 1.
- `orbit_index` NULL ise Node'daki gibi 0 gönderilir. Yerelde böyle satır
  yok.

### Kök worker'lar

- **`worker-regions`**: `name`, `description` (boş metin NULL).
- **`worker-constellations`**: `name`, `region_id`, konum.
- **`worker-solar-systems`**: tek satır yazar (`name`, `constellation_id`,
  `security_status`, `security_class`, `star_id`, konum), sonra star,
  stargate, station ve planet mesajlarını yayınlar, onayları bekler ve ancak
  ondan sonra ack'ler. `position_2d_x` ve `position_2d_y` sütunlarına
  dokunmaz; onları `sde:map-2d` doldurur. Bu anahtarların her biri yanıtta
  hiç olmayabilir (Thera'nın `stargates`'i yok). `orbitIndex`, `planets`
  dizisindeki sıradır ve 1'den başlar. Satır değişmese de mesajlar yayınlanır.

### `worker-planets`

Node'daki yazma sırası korunur, çünkü bir ESI hatası zinciri kesmemeli:

1. Satır yalnızca mesajdan yazılır (`solar_system_id`, `orbit_index`).
2. Moon ve belt mesajları yayınlanır, onaylar beklenir.
3. ESI'den `name`, `type_id` ve konum alınıp güncellenir.

### Yaprak worker'lar

`worker-stars`, `worker-stargates`, `worker-stations`, `worker-moons`,
`worker-asteroid-belts`: ESI'den al, mesajdaki üst ID'lerle birlikte tek
seferde upsert et. Sütunlar Node ile aynıdır; `services` gelmezse boş liste.

### Hatalar

| Durum                             | Davranış                                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Gök cismi 404                     | Uyarı; satır mesajdaki bilgiyle yazılır, ack. Var olan ad ve konum korunur.                                   |
| Region, constellation, system 404 | Ortak yol: uyarı, ack, satır yazılmaz.                                                                        |
| 420 / 429                         | Ortak yol: hemen yeniden kuyruğa, deneme yakılmaz.                                                            |
| Üst satır henüz yok (foreign key) | Ortak yol: 30 saniye sonra yeniden, 5. denemede park.                                                         |
| Bozuk mesaj                       | Ortak yol: yeniden denenir, sonra park. Node ack'leyip siliyordu; artık iz kalır.                             |
| Yayın sırasında bağlantı kopması  | Mesaj ack'lenmez, broker yeniden teslim eder. Alt mesajlar iki kez gidebilir; upsert olduğu için zararsızdır. |

### Node düzeltmeleri

- `worker-regions` ve `worker-constellations` var olanı atlamaz.
- `queue-planets` alt ID listelerini boş gönderir.
- `worker-solar-systems` ve `worker-planets`, ack'ten önce alt mesajların
  broker onayını bekler.

### Kayıt ve belgeler

- 18 crate `killreport-rs` komut listesine, 18 `:rs` script'i
  `backend/package.json`'a eklenir. Node script'leri kalır. Zamanlayıcı
  eklenmez.
- `universe-topology-chain.md` ve `universe-topology-run.md`: Rust
  komutları, worker'ların kapanmadığı, onarımın ay listesi taşımadığı.

**Çalıştırma sırası:** region → constellation → solar system → planet →
star, station, belt, moon → stargate.

## Test

- **Mesajlar:** Rust gövdesi Node'unkiyle alan alan aynı; eksik üst ID
  ayrıştırmada reddedilir.
- **`runner`:** `handle_body` varsayılanı eski davranışı korur; çok kuyruklu
  bildirim; `publish_bodies` onayı (gerçek RabbitMQ testi, varsayılan
  olarak atlanır).
- **Her worker (`sqlx::test`):** yeni satır, değişen değer, değişmeyen satır
  `Unchanged`, adsız yanıtın satırı bozmaması.
- **Gök cisimleri:** 404'te adsız satır; var olan adın 404'te korunması.
- **Solar system:** eksik anahtarlar, dört kuyruğa giden mesajlar, 2D
  konumun korunması, yayın hatasında mesajın ack'lenmemesi.
- **Planet:** ESI hatasında satırın ve alt mesajların durması.
- **Onarım sorguları:** yalnızca adsız satırlar, ID sırası.

## Kabul

1. Birleşmeden önce ben, geçici bir veritabanında ve ayrı bir RabbitMQ
   vhost'unda birkaç sistemle zincirin tamamını çalıştırıp sonucu yerel
   verinle karşılaştırırım. Senin verine ve kuyruklarına dokunulmaz.
2. Senin tam çalıştırman **isteğe bağlıdır**, çünkü veri zaten tam. Region ve
   constellation birkaç dakikadan kısa sürer. `solar-systems` ise 68.407
   gezegen mesajı doğurur, yani başlarsa zincirin sonuna kadar gitmek
   gerekir: yaklaşık 490.000 istek, saniyede 50 istekle en az 2 saat 45
   dakika.

## Hedef dışı

- ESI'den kalkmış bir gök cisminin satırını silmek. Bugün de silinmiyor.
- `doctor:topology` ve `sde:map-2d`.
- systemd servislerinin Rust'a geçirilmesi ve Node dosyalarının silinmesi.
- Şema, GraphQL ve frontend.
