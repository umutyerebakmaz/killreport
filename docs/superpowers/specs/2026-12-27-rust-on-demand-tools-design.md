# Rust'ın son 6 script'i: elle çalıştırılan araçlar (tasarım)

Tarih: 2026-12-27 · Dal: `feat/rust-on-demand-tools` · #315, tablo 5

## Amaç ve kapsam

#315'te Rust karşılığı olmayan 6 satır kaldı. Hepsi elle çalıştırılıyor,
hiçbirinin zamanlayıcısı yok. Bu PR ile liste 75'te 75 olur.

| Komut                         | Ne yapar                                                    |
| ----------------------------- | ----------------------------------------------------------- |
| `queue:user-killmails`        | Giriş yapmış kullanıcıları killmail sync kuyruğuna koyar    |
| `queue:corporation-killmails` | Aynısını corporation sync kuyruğu için yapar                |
| `sync:character`              | Bir pilotun zKillboard sayfalarını alır                     |
| `fetch:killmail`              | Tek bir killmail'i ESI'den alıp kaydeder                    |
| `repair:killmail-derived`     | `killmail_filters` satırı olmayan killmail'leri onarır      |
| `doctor:topology`             | Evren tablolarındaki boşlukları raporlar, hiçbir şey yazmaz |

Kapsam dışı: Node dosyalarını silmek, systemd birimlerini Rust'a çevirmek ve
API sunucusunun içindeki 10 dakikalık sync (`killmail-sync-cron.ts`). API Node
olarak kaldığı için o da Node'da kalır.

## Node'da bulunan hatalar

1. **İki kuyruk script'i pratikte kimseyi kuyruğa koymuyor.** Access token'ı
   en az 5 dakika daha geçerli olanları seçiyorlar; token girişten yaklaşık
   20 dakika sonra doluyor. Oysa worker token'ı kendisi yeniliyor.
   Corporation script'i ayrıca `users.corporation_id` dolu olsun istiyor, bu
   sütun ise hiç yazılmıyor. Yerelde 2 kullanıcı var, ikisinin de refresh
   token'ı var, iki script de 0 kullanıcı seçiyor. 10 dakikalık sync doğru
   kuralı kullandığı için veri eksik kalmadı.
2. **`repair:killmail-derived` faction'ları kaybediyor.** Victim ve
   attacker'ların `faction_id` sütununu okumuyor, onardığı filtre satırına
   NULL ve boş liste yazıyor.
3. **`repair:killmail-derived` iki kez sayabilir.** İki kopyası aynı anda
   çalışırsa ikisi de aynı killmail'i seçip leaderboard'u iki kez artırabilir.
4. **`repair:killmail-derived` takılabilir.** Her seferinde en eski 500
   satıra bakıyor. Onarılamayan 500 satır birikirse sonrakilere hiç ulaşamaz.
5. **`sync:character` zKillboard kuralını çiğneyebilir.** Bütün süreçlerin
   paylaştığı 10 saniyelik aralığa uymuyor, yalnızca kendi sayfaları arasında
   bekliyor. `worker:zkillboard` ile aynı anda çalışırsa istekler sıklaşır.
6. **`sync:character` yarım kalınca "tamamlandı" diyor.** Bir sayfa hata
   verirse döngüden çıkıp başarı özeti basıyor.
7. **"999 = bütün geçmiş" doğru değil.** zKillboard 100'den büyük sayfayı
   reddediyor, yani bu yol en fazla 20.000 killmail görür.

Yerelde filtre satırı eksik killmail yok (0), yani 2, 3 ve 4 bugün bir veriyi
bozmuş durumda değil.

## Yaklaşımlar

Beş script için tek makul yol var: script başına bir crate, var olan ortak
parçalarla. Açık olan `sync:character`:

1. **Sayfadaki killmail'leri doğrudan kaydetmek (seçilen).** zKillboard'un
   sayfası killmail'in tamamını içeriyor (denendi: 16 elemanın 16'sı).
   `worker:zkillboard`'un sayfa kaydetme kodu aynen kullanılır. ESI'ye istek
   gitmez, ayrıca `worker:killmail-detail` çalıştırmak gerekmez.
2. **Node gibi detay kuyruğuna koymak.** Davranış aynı kalır, ama elimizde
   olan her killmail için ESI'ye bir istek daha gider.
3. **Komutu kaldırıp `queue:character:rs`'i kullanmak.** O komut bütün
   geçmişi eksik aylarıyla alıyor. Ama "son 5 sayfaya hızlıca bak" ihtiyacını
   karşılamaz ve worker'ın açık olmasını ister.

## Tasarım

**Kuyruk script'leri.** Seçim kuralı 10 dakikalık sync ile aynı olur: refresh
token'ı olan ve 15 dakikadır sync edilmemiş kullanıcılar. Corporation tarafı
son yanıtı 403 olanları atlar; bu işareti yeni giriş temizler. `--force`
yalnızca 15 dakika kuralını kaldırır, `--full` bütün sayfaları gezdirir. Hiç
sync edilmemiş kullanıcı her zaman tam sync alır. Mesaj ve öncelik (5) aynı
kalır, broker onayı beklenir. Ortak sorgu küçük bir crate'te durur.

**`sync:character <id> [sayfa]`.** Varsayılan 50, üst sınır 100 sayfa; fazlası
istenirse 100'e indirilir ve bu söylenir. Paylaşılan 10 saniyelik aralık
kullanılır. Her sayfa gelir gelmez kaydedilir, yani yarıda kesilen iş
kaybolmaz. Eksik pilot, corporation, alliance ve type'lar bilgi kuyruklarına
gider, Discord'a ve canlı akışa duyuru gitmez. Bir sayfa 3 denemede de
alınamazsa komut kaydettiklerini özetler ve hata koduyla çıkar.

**`fetch:killmail <id> <hash>`.** ID pozitif sayı, hash 40 karakterlik
hexadecimal olmalı. ESI'ye ortak istemciyle gider, ortak killmail yazıcısıyla
kaydeder. Zaten kayıtlıysa bunu söyler ve başarıyla çıkar. 404 ve 422 için
ayrı, anlaşılır hata verir.

**`repair:killmail-derived [--apply]`.** `--apply` olmadan yalnızca rapor
verir. Her killmail tek transaction'da onarılır: satır kilitlenir, filtre
satırının hâlâ olmadığı doğrulanır, filtre satırı ve leaderboard artışı
birlikte yazılır. Böylece ikinci bir kopya ya da ikinci çalıştırma sayıyı
şişiremez. Faction'lar da okunur. Eksiklerin tamamı 500'lük parçalarla
gezilir; attacker'ı ya da victim'i olmayanlar bildirilip atlanır. Yazan SQL,
killmail yazıcısının kullandığıyla aynıdır.

**`doctor:topology`.** Aynı kontroller, aynı sorgular. Önerdiği onarım
komutları `:rs` hâlleridir. RabbitMQ'ya ulaşılamazsa bunu söyler; Node o
durumda "kuyruk yok" diyor.

**Node düzeltmeleri.** 1, 2, 3, 4 ve 6 Node'da da düzeltilir. 5'inci hata,
Node'da zaten bulunan paylaşılan aralık koduyla (`services/zkillboard/spacer`)
kapanır, 7'nci hata 100 sayfa sınırı ve belge düzeltmesiyle.

## Doğrulama

- Her crate için önce kırılan testler; veritabanı testleri `sqlx::test` ile,
  HTTP testleri sahte sunucuyla.
- `repair` için ayrıca: aynı killmail'i aynı anda onaran iki kopya sayıyı bir
  kez artırır; ikinci çalıştırma hiçbir şey yazmaz; faction'lar korunur.
- Yerel veritabanında `doctor` ve `repair` rapor kipinde Node çıktısıyla
  karşılaştırılır. Yazan komutlar geçici bir veritabanında denenir.
- Belgelerdeki eski iddialar düzeltilir (999 sayfa, geçerli token şartı).

## Riskler

- `queue:corporation-killmails` ilk kez gerçekten kullanıcı seçecek. Director
  ya da CEO olmayanlarda worker bir kez 403 alır, işaretler ve bir daha
  denemez; 10 dakikalık sync bugün de böyle çalışıyor.
- `sync:character` artık killmail'leri kendisi yazdığı için uzun sürer:
  sayfa başına en az 10 saniye, 50 sayfa için yaklaşık 8 dakika. Node da aynı
  hızda geziyordu.
