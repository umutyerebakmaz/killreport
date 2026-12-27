# systemd birimlerini Rust'a geçirmek — tasarım

**Tarih:** 2026-12-28
**İlgili:** #315, `backend/docs/ops/systemd.md`,
[CI'da Linux binary'leri](2026-11-21-ci-linux-binaries-design.md),
[öldürme günü fiyatları](2026-12-01-kill-date-prices-design.md)

## Amaç ve neden

Kuyruk ve worker script'lerinin hepsi Rust'a taşındı, ama
`deploy/systemd/` altındaki birimler hâlâ `/usr/bin/yarn` ile Node
çalıştırıyor. Bu iş birimleri `killreport-rs` binary'sine çevirir. Sunucu
kurulduğunda doğrudan Rust ile açılır.

## Hedefler

- 31 birim `killreport-rs <crate>` çalıştırır.
- Öldürme günü fiyatlarının günlük zinciri zamanlanır. Bugün hiç birimi yok,
  bu yüzden sunucuda `values_settled` hiç `true` olmazdı.
- `systemd-units.guard.spec.ts` yeni envanteri birebir doğrular.
- `systemd.md` Rust'ı anlatır ve ilk kurulumun sırası doğrudur.

## Hedef dışı

- API (`killreport-backend`), frontend ve veritabanı yedeği değişmez.
- Node dosyaları silinmez. Rust birimleri bir süre sorunsuz çalıştıktan sonra
  ayrı bir iş olur; #315 o zamana kadar açık kalır.
- Mevcut saatler, birim adları, bellek sınırları ve üç `backfill-values`
  kopyası değişmez. Bellek sınırları gerçek ölçümden sonra düşürülür.
- Sunucuya dokunulmaz, bir şey kurulmaz.

## Yaklaşımlar

1. **Hepsi tek PR'da (seçildi).** Canlı bir kurulum olmadığı için sunucu
   doğrudan Rust ile açılır. Bedeli, bir sorun çıkarsa hangi birimden
   geldiğinin loglardan bulunması.
2. **Birim birim, küçük PR'larla.** Kasım'daki karar buydu. Çalışan bir
   sunucuda daha güvenli, ama sunucu yokken 31 PR'ın karşılığı az.
3. **`worker-redisq` hariç hepsi.** #315'teki yan yana deneme şartını korur,
   ama ana killmail akışı Node'da kalır.

Bu seçimle `worker-redisq` için istenen yan yana deneme şartı **kalkar**.
Rust redisq yerelde kullanılıyor, ama Node ile aynı akış üzerinde
karşılaştırılmadı. #315'in metnine bu karar yazılır.

## Tasarım

### Çevrilen 31 birim

Her birimde aynı değişiklik yapılır:

```diff
-Environment=NODE_ENV=production
-Environment=LOG_LEVEL=debug
+Environment=NO_COLOR=1
-ExecStart=/usr/bin/yarn worker:info:alliances
-KillSignal=SIGINT
-SuccessExitStatus=130
+ExecStart=/var/www/killreport/backend-rs/bin/killreport-rs worker-info-alliances
```

Zamanlanmış ve elle çalışan işler (`Type=oneshot`) ayrıca
`SuccessExitStatus=SIGTERM` alır. Bu işler sinyali dinlemez; systemd oneshot
birimlerde SIGTERM ile bitmeyi hata sayar ve durdurulan iş `failed` görünürdü.

`USE_REDIS_PUBSUB=true` satırı `worker-sov-campaigns` ve `worker-sov-map`
birimlerinde kalır. `RUST_LOG` verilmez, log seviyesi `info` olur.

Crate adı çoğu birimde birim adıyla aynıdır. Farklı olanlar:

| Birim (`killreport-…`)    | Crate                           |
| ------------------------- | ------------------------------- |
| `worker-alliances`        | `worker-info-alliances`         |
| `worker-corporations`     | `worker-info-corporations`      |
| `worker-characters`       | `worker-info-characters`        |
| `worker-types`            | `worker-info-types`             |
| `worker-backfill-values@` | `worker-backfill-values`        |
| `worker-sov-campaigns`    | `worker-sovereignty-campaigns`  |
| `worker-sov-map`          | `worker-sovereignty-map`        |
| `worker-sov-structures`   | `worker-sovereignty-structures` |
| `worker-sov-snapshot`     | `worker-sovereignty-snapshot`   |
| `worker-sov-correlate`    | `worker-sovereignty-correlate`  |
| `snapshot-alliances`      | `worker-alliance-snapshots`     |
| `snapshot-corporations`   | `worker-corporation-snapshots`  |

### Yeni birimler: günlük fiyat zinciri

| Birim (`killreport-…`)            | Komut                               | Çalışma              |
| --------------------------------- | ----------------------------------- | -------------------- |
| `worker-market-history`           | `worker-market-history`             | sürekli, 460M / 512M |
| `queue-market-history`            | `queue-market-history`              | her gün 07:00 UTC    |
| `queue-backfill-values-unsettled` | `queue-backfill-values --unsettled` | her gün 08:00 UTC    |

Aradaki bir saat, 07:00'de kuyruğa giren günlerin yüklenmesi içindir.
Yükleme uzarsa sorun olmaz: kesinleşmeyen killmail ertesi gün yeniden
hesaplanır.

Elle çalıştırılan `killreport-queue-backfill-values` aynen kalır ve bütün
killmail'leri yeniden hesaplar. Ondan ayrılsın diye yeni birimin adı farklı.

`worker-killmail-items` ve `scan:entities` için birim eklenmez: biri tek
seferlik bir onarım, öbürü bugün de elle çalıştırılıyor.

### `.env` okuma farkı

Node (`dotenv`) ile Rust (`dotenvy`) aynı `backend/.env` dosyasını iki yerde
farklı okur:

- Tırnaksız ya da çift tırnaklı değerdeki `$`, Rust'ta değişken adı sayılır.
  `$` içeren bir şifre bozulur. Tek tırnak içine alınınca ikisi de aynı okur.
- Tırnaksız değerde boşluk Rust'ta hatadır. Okuma o satırda durur, sonraki
  satırlar yüklenmez. `runner::init` bu hatayı bugün yutuyor. `REDIS_URL` ya
  da `ESI_MAX_RPS` gibi isteğe bağlı bir ayar böylece sessizce kaybolur.

İki şey yapılır:

- `runner::init`, dosya varsa ama okunamıyorsa bir uyarı loglar. Uyarı
  satırın **içeriğini yazmaz**, çünkü içinde şifre olabilir. Dosyanın hiç
  olmaması bugünkü gibi sessiz geçer.
- `systemd.md` bu iki kuralı yazar.

### Guard spec

- Envanterde 31 birim `script` yerine `crate` taşır, üç yeni birim eklenir.
- Bir birim `script` ve `crate`'i birlikte taşıyamaz (tip düzeyinde).
- Rust birimi sabit argüman taşıyabilir (`--unsettled`). `ExecStart`, crate ve
  argümanlarıyla birebir karşılaştırılır.
- `/usr/bin/yarn` çalıştırabilen yalnızca iki birim vardır: `backend` ve
  `frontend`. Yeni bir Node birimi eklenirse test kırılır.

### Dokümanlar

- `systemd.md`: envanter tabloları, _Enable_ satırı, kapanış ve bellek
  bölümü ile timer sayısı (yedekle birlikte 19) güncellenir. _Moving a unit to Rust_ bölümü,
  binary kurulumu ve Node'a dönüş yolu olarak yeniden yazılır.
- İlk kurulumda binary, birimler başlatılmadan **önce** kurulur. Ardından
  `killreport-rs doctor-topology` çalıştırılır: salt okunurdur, `.env`,
  PostgreSQL ve RabbitMQ bağlantısını gösterir.
- Güncelleme adımlarına yeni binary'yi kurmak eklenir. `git pull` tek başına
  worker'ları güncellemez.
- Arşiv `/tmp` yerine `mktemp -d` klasöründe açılır.
- Sunucudaki `backend-rs/bin/`, `.gitignore`'a eklenir.
- Zincirin zamanlanmadığını ya da birimlerin Node çalıştırdığını söyleyen
  yerler düzeltilir: `market-history.md`, `backfill-values-guide.md`, iki
  fiyat rehberi (en, tr) ve `CLAUDE.md`'deki zamanlama listesi.

## Kenar durumlar

- **Binary kurulu değil:** birim başlamaz (`203/EXEC`). Sürekli worker'lar
  5 saniyede bir yeniden dener, binary gelince açılır.
- **Eski binary:** birim, binary'de olmayan bir komut isterse 2 koduyla çıkar
  ve `systemctl --failed` ya da yeniden başlama döngüsü olarak görünür.
- **Geri dönüş:** bir birimin değişikliği geri alınır, kopyalanır,
  `daemon-reload` ve `restart` yapılır. Kuyruklar ve mesajlar iki dilde aynı.
  Zamanlanan fiyat zincirinin ilk adımı ve `worker-market-history` yalnızca
  Rust'ta var, onların Node'a dönüşü yok.
- **Durdurma:** Rust SIGTERM'ü dinler. Eldeki mesajları 30 saniyede
  bitiremezse süreç öldürülür, mesajlar RabbitMQ'ya döner.

## Doğrulama

- Guard spec önce kırmızı görülür, sonra birimler değiştirilir.
- `runner` için `.env` uyarısının testi: bozuk satır uyarı verir, satırın
  içeriği uyarıda geçmez.
- Backend testleri, `tsc`, Rust testleri, clippy, fmt ve Prettier.
- Yerelde systemd yok, birimler burada **çalıştırılamaz**. CI'da
  `systemd-analyze` varsa timer ifadeleri orada denetlenir. Birimlerin gerçek
  denemesi sunucunun ilk kurulumudur.
