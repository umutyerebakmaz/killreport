# zKillboard geçmiş aktarımı ve Rust `worker:zkillboard`

Tarih: 2026-11-29 · İlgili: #315 (`worker:zkillboard`, 1. tablo)

## Amaç ve neden

zKillboard'dan bize geçen bir oyuncu giriş yaptığında, **bütün** killmail
geçmişi eksiksiz ve hatasız bizde olsun. Bugün bir kullanıcının elinde yalnızca
son ~90 günü var (ESI sync'i, #349) ve canlı akışın (redisq) gördükleri.
Örnek: General XAN (`365974960`) zKillboard'da 6.539 kill ve 565 kayıpla, 2007-12
ile 2026-11 arasında 90 aktif aya yayılıyor. Bizde ise 332 kill ve 78 kayıp var,
2026-06'dan itibaren. Geçmişinin ~%6'sı.

Aynı iş #315'teki `worker:zkillboard` satırını da kapatır: worker Rust'a taşınır.
Seri boyunca olduğu gibi "düzelterek taşıyoruz, TypeScript tarafında da".

## Bugün nasıl çalışıyor

- Kuyruk `zkillboard_character_queue`. Onu yalnızca elle çalıştırılan üç script
  besler: `queue:character` (`queue-character-killmails.ts`),
  `queue:character:zkillboard` ve `queue:zkillboard` (`queue-zkillboard-sync.ts`).
  Mesaj `{userId, characterId, characterName, queuedAt}`; `characterId` üçünde de
  dolu, `userId` dış karakterde `null` ya da `0`. Sitede bir düğme ya da girişte
  bir tetikleyici **yok**.
- `worker-zkillboard-sync.ts`: prefetch 1. `userId` varsa `users`'tan token'ı
  okur ve süresi dolmuşsa **sync'i atlar**, oysa token hiç kullanılmaz; zKillboard
  token istemez.
- `getCharacterKillmailsFromZKill` (`services/zkillboard.ts`):
  `/api/characterID/{id}/page/{n}/`, en fazla `MAX_PAGES = 100`, sayfalar arası
  10 sn. Bütün sayfalar bellekte toplanır, en sonda `publishKillmailDetails` ile
  veritabanında olmayanlar `esi_killmail_detail_queue`'ya konur
  (`announce: false`, priority 1). Detay worker'ı her killmail için ESI'ye gider.
- 404 dışında bir HTTP hatası (`throw` aynı `try`'ın içinde) `catch → break` ile
  yutulur: yarım liste başarılı sayılır, mesaj ack'lenir. JSON çözülemezse de
  `break`.
- User-Agent `Killreport App - Contact: your@email.com`.

## zKillboard hakkında doğrulananlar (2026-11-29)

Kaynak: <https://zkillboard.com/api/docs/> ve
<https://github.com/zKillboard/zKillboard> (`view/api.php`, `classes/Util.php`,
`classes/MongoFilter.php`, `classes/Feed.php`, `classes/Price.php`).

1. **Sayfa tavanı 100, sayfa 200 kayıt.** `Util.php`:
   `page value > 100 not allowed`. Bir filtre kombinasyonuyla en fazla 20.000
   killmail. `page/101/` **HTTP 200** ve `{"error":"page value > 100 not allowed"}`
   döner; hata 4xx değildir.
2. **Sıralama** `killID` azalan, değiştirilemez (`asc`, `limit`,
   `beforeKillID`, `startTime` vb. kapalı).
3. **Verinin sonu** `[]` ile 200 döner.
4. **Ay dilimi:** `characterID/X/year/Y/month/M/page/N/`. `month` bir killID
   aralığına çevrilir. `kills/` ve `losses/` ayrımı da birleştirilebilir.
   Her dilim kendi 20.000'lik penceresidir.
5. **İstatistik:** `/api/stats/characterID/X/` ay ay `shipsDestroyed` ve
   `shipsLost` verir (`months["YYYYMM"]`).
   **Oyuncu attacker'ı olmayan killmail'leri saymaz** (zKillboard'un `npc`
   işareti), **kapsülleri sayar.** 2026-11-29'da 365974960 karakteri üzerinde
   canlı çalıştırmayla ölçüldü: kill'ler kapsül dahil bizde 6538 (+2
   self-kill), zKillboard 6539; kayıplar bizde toplam 615, 52'si yalnızca NPC,
   190'ı kapsül; NPC hariç 563, zKillboard 565. NPC hariç ay ay kayıplar
   202607 = 15, 202608 = 15, 202610 = 6, 202611 = 16, hepsi zKillboard'la
   birebir. Bu maddenin önceki hali ("kapsülleri saymaz": General XAN'ın
   2026-07 ve 2026-08 kayıplarında kapsül hariç 30 = 15 + 15) iki aylık bir
   rastlantıydı: o aylardaki kapsül sayısı NPC-only kayıp sayısına denk
   geliyordu. Kural düzeltildi.
6. **Her eleman ESI killmail'inin tamamı + `zkb`.** Doğrudan görüldü:
   `victim.items` 200/200 elemanda, `zkb.hash` 200/200 elemanda var.
7. **Hız ve engelleme:** sayısal limit yazılı değil ("space repeated requests
   out", `Retry-After`'a uy). `api.php`: query string → **403**; 5 dakikada
   40'tan fazla hatalı istek → `/api/blocked.json`'a **302**; "reinforced mode"
   → **503**; derin sayfada Mongo 30 sn zaman aşımı → 503. URL `/` ile biter.
   Açıklayıcı User-Agent ve `Accept-Encoding: gzip` istenir. Projedeki "aynı
   endpoint'e 10 sn" kuralı belgelerde yok; yine de korunur (aşağıda).
8. **Son 5 dakika** API'de gösterilmez. O aralığı redisq kapsar.
9. **Önbellek:** yanıtlar `max-age=3600` (Cloudflare). Bir saat içinde aynı URL
   aynı cevabı verebilir.
10. `zkb.totalValue` kill tarihindeki Jita fiyatıyla bir kez hesaplanır. Bizde
    kullanılmaz (aşağıda **Değerler**).

## Hedefler

- Giriş yapan kullanıcının karakterinin zKillboard'daki bütün geçmişi bize
  gelir; 20.000 tavanı yüzünden sessizce eksik kalmaz.
- Aktarım yarıda kalırsa bir sonraki çalışma eksik aylardan devam eder; hiçbir
  ay 7 gün içinde iki kez boşuna gezilmez.
- Aktarım sonunda eksiksizlik ay ay ölçülür ve loglanır.
- ESI'ye neredeyse hiç gidilmez: killmail sayfada gelir.
- Node worker'ı aynı davranışa getirilir (#315 kuralı).

## Hedef dışı

- `sync:character` doğrudan script'i ve kurum geçmişi
  (`getCorporationKillmailsFromZKill`).
- Kayıplardaki iç içe konteyner item'ları: `killmail-writer` bugün de atıyor
  (`backend-rs/crates/killmail-writer/src/detail.rs:3`). Sitedeki **bütün**
  killmail'leri etkileyen ayrı bir iş; bu aktarımdan sonra ele alınacak.
- Sitede "geçmişimi aktar" düğmesi ya da ilerleme göstergesi. Tetikleme yalnızca
  giriş.
- Kill tarihindeki fiyatla değer hesabı (yukarıda **Değerler**, sonraki proje).
- Canlı akışın kaçırdıklarını zKillboard'un günlük arşiviyle
  (`r2z2.zkillboard.com/history/YYYYMMDD.json`) dolduran saatlik bir iş
  (EVE-KILL'in `missed_killmails`'i gibi). Ayrı iş.

## Başkaları nasıl yapıyor: EVE-KILL

EVE-KILL/Shrike (`f0379ab`, 2026-11-25) karakter bazlı bir zKillboard aktarımı
yapmaz. Geçmişi bütün evren için gün gün alır: zKillboard'un günlük
`{id: hash}` arşivi (elle çalışan komut ve son 14 günü tarayan saatlik cron) ve
EVE Ref günlük arşivleri; giriş yapan kullanıcı için yalnızca ESI'nin son ~90
günü (bizdeki #349). Sayfa tavanına hiç girmez. Bizden aldığımız: zKillboard
değerlerini kullanmamak ("iki farklı cevap olmasın"), 403'ü de kısıtlama
saymak, tanımlayıcı User-Agent. Bizim yaptığımız ve onların yapmadığı: tek bir
karakterin 2007'ye kadar bütün geçmişini, bütün evreni indirmeden almak.

## Yaklaşım seçimi

Killmail'ler nereye gider (kullanıcı **B**'yi seçti):

- A: her sayfa yalnızca `killmail_refs`'e yazılır, yayıncı ve detay worker'ı
  ESI'den çeker. Mevcut düzenle aynı, ama 7.000 killmail = 7.000 ESI isteği.
- **B:** sayfadaki killmail doğrudan `killmail-writer` ile yazılır; yazılamayan
  `killmail_refs`'e düşer. ESI'ye gidilmez, geçmiş dakikalar içinde görünür.

Hangi aylar gezilir (benim kararım):

- Düz sayfalama: 20.000'de sessizce durur, en aktif oyuncularda eksik bırakır.
- Her seferinde bütün ayları gezmek: doğru ama her girişte yüzlerce istek.
- **İstatistikle eksik ayları gezmek:** önce `/api/stats/`, sonra yalnızca
  zKillboard'da bizden fazla killmail olan aylar. İlk girişte bütün aktif aylar,
  sonrakilerde neredeyse hiçbiri. İlerleme tablosu gerekmez; durum her seferinde
  karşılaştırmadan bulunur, `killmail_refs`'teki anti-join gibi kendini onarır.

## Tasarım

### Tetikleme: giriş

`handlers/auth-callback.handler.ts`, `queueOwnCharacterIfMissing`'in yanında
(`:110`): `zkillboard_character_queue`'ya
`{userId, characterId, characterName, queuedAt}` yayınlanır. Asla fırlatmaz
(yayın hatası loglanır, giriş etkilenmez), `queueOwnCharacterIfMissing` gibi.
Her girişte yayınlanır; işin olup olmadığına worker karar verir (aşağıda 2),
tekrar giriş ucuzdur. Priority 1 (toplu geçmiş). Elle çalışan üç script
olduğu gibi kalır.

### Worker (Rust `workers/worker-zkillboard`, Node aynı davranış)

Kuyruk adı, `x-max-priority: 10` ve mesaj şekli değişmez. Rust worker
`runner` üzerinde, prefetch `runner`'ın ortak kuralıyla (varsayılan 25;
`backend-rs/crates/runner/src/prefetch.rs`). Hızı prefetch değil, aşağıdaki
**ortak zKillboard aralığı** belirler; ESI limiter'ı ile aynı ilke (benim
kararım). Bunun iki sonucu var, ikisi de çözülür:

- **Aynı karakter için iki mesaj** (iki giriş) aynı anda işlenebilir.
  Karakter başına bir Redis kilidi alınır:
  `SET zkillboard:import:{characterId} <token> NX PX 1800000` (30 dk, bir
  teslimin tamamından uzun), istatistikten ve her sayfadan sonra süresi
  yenilenir, bitince yalnızca kendi token'ıyla silinir. Kilit
  alınamazsa: log, ack (çalışan aktarım işi bitirecek).
- **Uzun aktarım.** RabbitMQ'nun varsayılan `consumer_timeout`'u 30 dakika ve
  25 mesaj aynı aralığı paylaşırken her birinin süresi teslimden itibaren
  işler. Her mesajın **20 dakikalık bütçesi** vardır (teslimden itibaren).
  Bütçe dolunca o anki ayın sayfası bitirilir, aynı mesaj kuyruğa yeniden
  yayınlanır (onaylı, `Context::publisher`), sonra ack. Güvenli, çünkü 2. adım
  eksik ayları her seferinde yeniden hesaplar; yeniden yayın başarısızsa `Err`
  (mesaj ortak hata yolundan döner).
- **Devam imleci.** Ortak aralığı 25 mesaj paylaşınca her mesaj 20 dakikada
  ~5 istek atabilir; ayı her seferinde 1. sayfadan başlatmak 3+ sayfalık bir
  ayı hiç bitirmez. Bütçe bir ayın ortasında dolunca (kilit bırakılıp yeniden
  yayınlanmadan önce) `zkillboard:resume:{characterId}` =
  `{YYYYMM}:{dilim}:{sayfa}` yazılır (`dilim` `all|kills|losses`, `sayfa`
  sıradaki çekilecek sayfa), `EX 604800`. Sonraki mesaj eksik ve
  işaretsiz ayları bulduktan sonra imleci okur: ayı bunlardan biriyse önce o
  ayı imleçteki dilim ve sayfadan sürdürür (`kills` ise ardından `losses`;
  `all` zaten tavana çarpmıştır), sonra kalanları yeniden eskiye. Ay artık
  eksik değilse ya da imleç okunamıyorsa imleç yok sayılıp silinir. Ay
  bitince (işaretiyle birlikte) silinir. Redis yoksa ya da hata verirse imleç
  yok: uyarı, ay 1. sayfadan.
- **Aralık beklemesi de bütçeye bağlı.** Bütçe kontrolü yalnızca istekten
  önceydi; ardından gelen aralık beklemesi sınırsızdı ve 25 rakiple teslim
  30 dakikayı aşabiliyordu. Bekleme mesajın bütçe sonunu alır: slot o andan
  sonra gelecekse slot alınmadan, istek atılmadan döner ve mesaj tam bir bütçe
  durması gibi biter (imleç, kilidi bırak, yeniden yayın). İstatistik isteği
  de bu sınırı tanır. İstatistiği alan mesajın ilk sayfası bütçeyi aşabilir,
  ama sınırsız beklemez: **sert tavan** teslimden itibaren 25 dakikadır
  (`HARD_CEILING`, Node'da `HARD_CEILING_MS`). İlk sayfanın slotu tavandan
  sonra gelecekse istek atılmaz ve mesaj bütçe durması gibi biter (hiçbir şey
  gezilmediği için `all:1`'de imleç yazılmaz, kilit bırakılır, yeniden
  yayın). Yani mesaj başına en az bir sayfa, tavana çarpılmadıkça geçerlidir.
  Önceki hali (ilk sayfa sınırsız bekler) 25 mesajlık rekabette mesajların
  ~%0,8'inde 30 dakikalık `consumer_timeout`'u aşabiliyordu.
- **Kilit bir teslimden uzun yaşar.** İstatistik beklemesi 20 dakikaya,
  ilk sayfanın beklemesi 25 dakikalık tavana kadar sürebilir; 600 sn'lik bir
  kilit o arada düşerdi ve yenileme (`GET == token` ise `PEXPIRE`) düşmüş
  anahtarı geri getiremez, worker kilitsiz devam ederdi. Bu yüzden kilidin
  süresi 30 dakikadır (`consumer_timeout`; en kötü teslim ~25,5 dk: tavan
  artı bir sayfa ve yazımı). Kilit istatistik dönünce ve her sayfadan sonra
  yine yenilenir; bu yalnızca payı korur.

1. **Karakter** = mesajdaki `characterId`. `users`'a bakılmaz, token
   okunmaz. `characterId` yoksa ya da pozitif değilse: log, ack.
   `runner::EntityQueueMessage` `characterId` okumadığı için
   (`runner/src/message.rs:15`) bu worker kendi mesaj tipini taşır ya da
   `runner` genişletilir (builder).
2. **Eksik aylar.** `/api/stats/characterID/{id}/` çekilir. Her `YYYYMM` için:
   - zKillboard: `shipsDestroyed`, `shipsLost`.
   - Bizde, o UTC ayında `killmail_time`'ı olan ve **en az bir oyuncu
     attacker'ı olan** (`attackers` içinde `character_id IS NOT NULL` bir
     satır, `EXISTS` ile; zKillboard'un `npc` killmail'leri sayılmaz)
     killmail'ler. Kapsüller sayılır, `types`'a
     join yok (bilinmeyen gemi tipi killmail'i düşürmez):
     kill = karakterin attacker olduğu, victim'ın kendisi olmadığı killmail'ler
     (killmail başına bir);
     kayıp = victim'ı karakter olan killmail'ler. Oyuncu attacker kuralı
     yalnızca kayıpları etkiler: bir kill'de karakterin kendisi zaten oyuncu
     attacker'dır. Ölçüm 1. bölümün 5. maddesinde.
   - Bizdeki kill < `shipsDestroyed` **ya da** bizdeki kayıp < `shipsLost` olan
     ay **eksiktir**. Eksik aylar yeniden eskiye gezilir (son geçmiş önce
     görünsün).
   - **Hiç tutmayan aylar.** Bazı aylar gezildikten sonra da eksik kalabilir:
     ESI'nin hiç vermediği killmail'ler (`killmail_refs`'te bekler), zKillboard
     istatistiğiyle listesinin farklı sayması. Her girişte bunları yeniden
     gezmemek için gezilen ay Redis'te işaretlenir:
     `zkillboard:walked:{characterId}:{YYYYMM}`, TTL 7 gün. İşaretli ay 7 gün
     boyunca eksik olsa da atlanır, sonra bir kez daha denenir (benim
     kararım). Eksikler 5. adımda loglanmaya devam eder.
   - Tek bir SQL ile bütün aylar sayılır, ay başına sorgu atılmaz.
   - İstatistik yanıtında `months` yoksa (hiç killmail yok): log, ack.
3. **Bir ay.** `characterID/{id}/year/{Y}/month/{M}/page/{n}/`, `n = 1…100`.
   Dur: `[]`, ya da 200'den az eleman. 100 tam sayfa = ay 20.000'i aşıyor:
   o ay `kills/` ve `losses/` dilimleriyle ayrı ayrı baştan gezilir. Bunlar
   da tavana çarparsa uyarı logu (kabul; bir ayda 20.000 kill pratikte yok).
4. **Bir sayfa.**
   - Her eleman: `killmail_id` ve `zkb.hash` zorunlu; yoksa log, atla. Elemanın
     **kendisi** (üst düzeyde `killmail_id`, `killmail_time`,
     `solar_system_id`, `victim`, `attackers`; `zkb` yok sayılır)
     `KillmailDetail` olarak çözülür, attacker listesi boş olmamalı.
     redisq'in `parse`'ı (`worker-redisq/src/r2z2.rs:110`) kullanılamaz: o
     R2Z2 zarfındaki `value["esi"]`'yi okur, burada `esi` anahtarı yok.
     Doğrulama: `/api/characterID/2124006812/page/2/` 200 elemanın 200'ünde
     bu anahtarlar ve `victim.items` vardı.
   - Sayfadaki ID'lerden `killmails`'te olanlar tek sorguyla düşülür.
   - Kalan her killmail `killmail_writer::save` ile yazılır (killmail başına
     kendi transaction'ı). Duyuru **yok**: ne `NEW_KILLMAIL` ne Discord.
   - Çözülemeyen ya da `save` hatası veren: `killmail_refs`'e
     `source = 'zkillboard'` (yayıncı ve detay worker'ı ESI'den çeker). Ref
     yazımı da başarısızsa `Err`: mesaj ortak hata yolundan tekrar denenir;
     yazılmış olanlar kalır, tekrar denemede 2. adım onları zaten bulur.
   - Sayfadaki killmail'lerde geçen, veritabanında olmayan karakter, kurum,
     ittifak ve tipler kendi info kuyruklarına (`esi_{entity}_info_queue`)
     yayınlanır; ESI'ye bu worker gitmez. Sayfa başına tekilleştirilir.
     Eksik bulma `worker-redisq/src/enrich.rs`'teki `missing` ile aynı kural.
5. **Sonuç ve doğrulama.** Gezilen her ay için 2. adımın sayımı tekrarlanır:
   `ay | zKillboard kill/kayıp | bizde kill/kayıp (NPC-only hariç)`. Tutmayanlar
   uyarı olarak loglanır (ör. `killmail_refs`'e düşenler, zKillboard'un
   önbellekli eski cevabı). Ack. Bir sonraki giriş yalnızca bunları gezer.

### zKillboard istemcisi

- **Ortak aralık:** zKillboard'a giden her istek (istatistik dahil) arasında
  **en az 10 sn**, makinedeki bütün süreçler için tek bir bütçe: istekten önce
  `SET zkillboard:api:next <token> NX PX 10000` alınır; alınamazsa anahtarın
  kalan süresi (`PTTL`) kadar beklenip tekrar denenir. Node ve Rust aynı
  anahtarı kullanır, yani yan yana çalışsalar da IP'den 10 sn'de bir istek
  çıkar. 10 sn proje kuralı (kök `CLAUDE.md`), belgelerin istediğinden sıkı.
  Redis'e ulaşılamazsa süreç içi 10 sn'lik yerel aralığa düşer (ESI
  limiter'ının yerel geri dönüşü gibi). `sync:character` ve kurum çekimi bu
  aralığı kullanmaz (kapsam dışı, elle çalışan araçlar). General XAN için
  ~1 istatistik + ~100 sayfa, ~17 dakika.
- User-Agent `Killreport - github.com/umutyerebakmaz/killreport`,
  `Accept-Encoding: gzip`, URL `/` ile biter, query string yok.
- Zaman aşımı 30 sn.
- **Hata sayılanlar** (hepsi `Err`, gezinme durur, yazılmış sayfalar kalır):
  ağ hatası, 5xx/503, 403, 429, **`blocked.json`'a 302** (yönlendirme
  izlenmez; `Location` kontrol edilir), gövdesinde `error` anahtarı olan 200,
  JSON olmayan gövde, dizi beklenen yerde dizi olmayan gövde.
- Worker içinde tekrar deneme döngüsü yok: tek deneme, hata ortak hata yoluna
  gider. Ortak yol yalnızca 420/429'u kısıtlama sayar: 60 sn bekler, deneme
  hakkı yakmadan yeniden kuyruğa koyar (`worker-error.ts:163-174`,
  `mq/src/failure.rs:147-156`). 403 ve 302'yi sıradan hata sayar: 30 sn sonra
  tekrar dener, 5 denemede park eder (`worker-error.ts:108-120`,
  `failure.rs:123-127`). Bu yüzden zKillboard istemcisi **403, 429 ve
  `blocked.json` 302'sini 429 durumlu bir hata olarak** döndürür; ortak yol
  değişmez. Diğerleri (5xx, `error` gövdesi, bozuk JSON) sıradan hatadır.
  Amaç 40 hata / 5 dk sınırına hiç yaklaşmamak.

### Değerler

ISK değerleri **bizim** hesabımızla, `killmail-writer`'ın bugünkü yoluyla
(`killmail-value`, `market_prices.sell`) hesaplanır; `zkb.*Value` kullanılmaz.
Gerekçe (kullanıcı): sayfadaki item değerleri bizim fiyatlarımızla gösterilir;
toplamı zKillboard'dan almak item toplamıyla ve dropped/destroyed ayrımıyla
tutmaz. Sonuç: eski bir killmail zKillboard'dakinden farklı bir toplam
gösterebilir; bu bilinçli.

Fiyat **bugünkü** Jita fiyatıdır. Kill tarihindeki fiyat (EVE-KILL'in yolu:
item başına kill gününden önceki son Jita günlük ortalaması, EVE Ref piyasa
geçmişinden) ayrı bir proje olarak bu aktarımın hemen arkasından gelir
(kullanıcı kararı, 2026-11-29). O gelince `backfill-values` bütün
killmail'leri yeniden hesaplar; bu aktarımın bir şeyi beklemesi gerekmez.

### Node

`worker-zkillboard-sync.ts` ve `services/zkillboard.ts` aynı davranışa gelir:
token kontrolü kalkar; istatistik + eksik ay; sayfa sayfa
`saveKillmail(detail, hash)` (duyurusuz) ve `recordRefs(..., 'zkillboard', now)`;
hatalar yutulmaz; aynı User-Agent. `publishKillmailDetails`'in bu worker'daki
kullanımı kalkar. `RefSource` birleşimine
(`backend/src/services/killmail-refs.ts:13`) `'zkillboard'` eklenir. Node
worker'ı da aynı kilit, ortak aralık, 20 dakikalık bütçe ve ay işaretini
kullanır. `getCorporationKillmailsFromZKill` ve `sync:character`
dokunulmaz.

### Script'ler

`worker:zkillboard:rs` (`backend/package.json`), Node script'i yanında kalır.
İkisi aynı kuyruğu tüketebilir: karakter kilidi ve ortak aralık ikisini de
kapsar, killmail PK'si ve `ON CONFLICT` kalan yarışları zararsız kılar.

Kuyruk kalıcıdır: worker çalışmıyorken girişlerin mesajları birikir, worker
açılınca işlenir. Aynı karakterin birikmiş mesajları ilkinden sonra 2. adımda iş
bulamaz (her biri bir istatistik isteği). Sürekli çalışan bir consumer
(systemd unit'i) bu işin kapsamında değil.

## Kısıtlar

- Her ESI isteği `esiClient` / `EsiClient`'tan geçer; bu worker ESI'ye gitmez.
- Veritabanı: yeni tablo yok, migration yok. `killmail_refs.source` serbest
  metin; `'zkillboard'` yeni bir değer.
- Worker havuzu `prisma-worker` / `db::worker_pool` (10 bağlantı).
- Saatler UTC: ay sınırları ve `discovered_at` uygulamadan UTC bağlanır.
- Yeni Redis anahtarları (hepsi TTL'li): `zkillboard:api:next`,
  `zkillboard:import:{characterId}`, `zkillboard:walked:{characterId}:{YYYYMM}`,
  `zkillboard:resume:{characterId}`.

## Builder'a kalanlar

- `runner`'ın mesaj tipini `characterId` okuyacak şekilde genişletmek mi, bu
  worker'a kendi mesaj tipini vermek mi.
- `missing`'in (`worker-redisq/src/enrich.rs`) paylaşılan bir crate'e
  taşınması.
- Sayım SQL'inin şekli (tek sorgu, ay başına satır).
- Testler: zKillboard istemcisi sahte sunucuyla (`[]`, kısa sayfa, 100 tam
  sayfa, `error` gövdesi, 302 `blocked.json`, 503); eksik ay kuralı NPC-only killmail'le ve kapsülle;
  sayfa yazımı (var olan atlanır, bozuk olan `killmail_refs`'e).
