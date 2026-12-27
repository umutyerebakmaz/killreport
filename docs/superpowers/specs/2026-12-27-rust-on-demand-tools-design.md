# Rust'ın son 6 satırı: 2 araç taşınır, 4 komut kaldırılır (tasarım)

Tarih: 2026-12-27 · Dal: `feat/rust-on-demand-tools` · #315, tablo 5

## Amaç ve kapsam

#315'te Rust karşılığı olmayan 6 satır kaldı. Hepsi elle çalıştırılıyor,
hiçbirinin zamanlayıcısı yok. İlk tasarım altısını da taşıyordu; kullanıcıyla
konuşunca dördünün işini artık başka bir şeyin yaptığı görüldü.

| Komut                         | Karar      | Neden                                                                          |
| ----------------------------- | ---------- | ------------------------------------------------------------------------------ |
| `fetch:killmail`              | Rust'a     | Tek bir killmail'i elle eklemenin başka yolu yok                               |
| `doctor:topology`             | Rust'a     | Evren tablolarındaki boşlukları raporlayan başka bir şey yok                   |
| `queue:user-killmails`        | Kaldırılır | API sunucusu aynı kuyruğu 10 dakikada bir dolduruyor (`killmail-sync-cron.ts`) |
| `queue:corporation-killmails` | Kaldırılır | Aynı neden                                                                     |
| `sync:character`              | Kaldırılır | `queue:character:rs` + `worker:zkillboard:rs` eksik ayların tamamını alıyor    |
| `repair:killmail-derived`     | Kaldırılır | Bir kerelik onarımdı; killmail ile türetilen satırlar artık tek transaction'da |

Kuyruklara, worker'lara, 10 dakikalık sync'e ve veritabanına dokunulmaz.
Gerekirse silinen komutlar git geçmişinden geri alınır.

## Yaklaşımlar

1. **Altısını da taşımak.** İki kuyruk komutu, var olan sync'in elle çalışan
   bir kopyası olarak kalırdı.
2. **İkisini taşıyıp dördünü silmek (seçilen).**
3. **Dördünü Node dosyaları topluca silinene kadar bırakmak.** Bilinen
   hatalarıyla (geçerli token filtresi, kaybolan faction'lar) kullanılabilir
   kalırlardı.

## Tasarım

**`fetch:killmail <id> <hash>`** (`workers/fetch-killmail`). ID pozitif sayı,
hash 40 karakterlik hexadecimal olmalı; değilse istek atılmadan kullanım
yazısıyla hata kodu 1. ESI'ye ortak istemciyle gider, ortak killmail yazıcısıyla
kaydeder. Zaten kayıtlıysa bunu söyler ve başarıyla çıkar. 404 ve 422 için
ayrı, anlaşılır hata verir. Duyuru yapmaz. Sonunda eksik isimleri getiren
komutları (`scan:entities:rs` ve bilgi worker'ları) hatırlatır.

**`doctor:topology`** (`workers/doctor-topology`). Node ile aynı 7 referans
kontrolü, 6 isimsiz satır sayımı ve `killreport.parking` derinliği. Hiçbir şey
yazmaz, kuyruk tanımlamaz (passive declare). Onarım önerileri `:rs`
komutlarıdır. "Kuyruk yok" ile "RabbitMQ'ya ulaşılamadı" ayrı yazılır.

**Node.** `fetch-single-killmail.ts` aynı ID ve hash kuralını alır (bugün
`123abc` ve 10 karakterlik hash geçiyor). `doctor-topology.ts` kuyruğu
göremediğinde kesin konuşmaz.

**Silinenler.** Dört script ve testi, bunların `package.json` satırları ve
yalnızca onların kullandığı kod: `queues/publish-killmail-details.ts`,
`services/zkillboard.ts` (`services/zkillboard/` klasörü kalır).

**Belgeler.** Silinen komutları anlatan adımlar kaldırılır ya da yerini tutan
davranışa yönlendirilir.

## Doğrulama

- İki crate için önce kırılan testler; veritabanı `sqlx::test`, ESI sahte sunucu.
- `doctor` çıktısı yerel veritabanında Node çıktısıyla karşılaştırılır.
- `fetch` yerelde zaten kayıtlı bir killmail'le ve geçersiz bir hash'le denenir.
- Silinen adların depoda (eski spec ve planlar dışında) kalmadığı aranır.
