# Intel Report — tasarım

## Amaç

Bir oyuncu EVE'den kopyaladığı **D-scan** çıktısını ve/veya **Local** pilot
listesini tek bir kutuya yapıştırır. Killreport metni otomatik tanır, gemileri
ve pilotları kendi veritabanıyla eşleştirir ve bir istihbarat raporu gösterir.
Oyuncu isterse raporu **süreli bir linkle** filosuyla ya da Discord'da paylaşır.

Rapora bakan kişi (çoğunlukla bir FC) iki soruya cevap arar: **"karşımda ne
var?"** ve **"bu pilotlar tehlikeli mi, ne uçuruyorlar?"** Benzer araçlar
(referans: dscan.icu) yalnızca sayar. Killreport'un farkı, local'deki her pilot
için **killmail verisinden** istihbarat eklemesidir.

Sıralama kararı (2026-12-08): Intel Report → Battle Report → Roam Report. Bu
doküman yalnızca Intel Report'u kapsar.

## Hedefler

- D-scan ve Local metnini, ayrı ya da **tek kutuda karışık** yapıştırılmış
  hâlde otomatik tanımak.
- D-scan: özet sayılar, gemi sınıfına göre gruplar, capital ve yapı vurgusu,
  grid üstü / grid dışı ayrımı, mümkünse sistem tespiti.
- Local: alliance/corp dökümü ve pilot başına killmail istihbaratı.
- D-scan ↔ Local: gemi adında ismi geçen pilotu o gemiyle eşleştirmek
  ("Titan pilotu: Crystal Matilda").
- Paylaşım: kısa link, oluşturanın seçtiği süre (1 saat / 24 saat / 7 gün),
  rapor oluşturulduğu anın görüntüsü.

## Hedef dışı (bu sürümde yok)

- **Ortak filo tespiti** ("bu 12 kişi son günlerde aynı killmail'lerde"). En
  güçlü istihbarat olur, ama büyük bir local'de pahalı bir sorgu. İkinci aşama.
- Rapor geçmişi, kullanıcıya bağlı rapor listesi, rapor düzenleme.
- Yeni veritabanı tablosu (Yaklaşımlar'a bakın).

## Anti-hedefler

- **Ücretli katman ya da para ile ilgili hiçbir özellik.** CCP lisansı (CLAUDE.md).
- **Resolver'dan ESI çağrısı.** Tanınmayan isimler kuyruk ve worker üzerinden
  çözülür (CLAUDE.md, "Never call ESI directly from a resolver").
- **dscan.icu'nun görünümünü ya da markasını kopyalamak.** Fikir aynı, tasarım
  Killreport'un kendi düz (flat) tasarım dili: `rounded-*` yok.
- **Ham killmail tablolarını sınırsız taramak.** Pilot istatistikleri her zaman
  pilot ID listesi ve 30 günlük pencereyle sınırlı, toplu sorgularla hesaplanır.

## Yaklaşımlar

- **A) Tek tablo, sonuç `jsonb` kolonunda:** basit, ama projede JSON kolonu
  yok, yeni bir desen getirir. Reddedildi.
- **B) İlişkisel tablolar** (`intel_reports`, `intel_report_ships`,
  `intel_report_pilots`): projenin desenine uyar, ama kullanıcı yeni tablo
  istemedi. Analiz durumsuz bir işlem, saklanacak tek şey paylaşılan sonuç.
  Reddedildi.
- **C) Yalnızca ham metni saklayıp her açılışta hesaplamak:** "anlık görüntü"
  kararına ters, yarın açılan link yarının verisini gösterir. Reddedildi.
- **D) Veriyi linkin içine gömmek:** hiçbir şey saklanmaz, ama 500 kişilik bir
  local sıkıştırılsa bile birkaç bin karakter eder, Discord'un 2000 karakter
  sınırına sığmaz. Süre dolması da olmaz. Reddedildi.
- **E) Durumsuz analiz + paylaşımda Redis'e TTL ile yazmak (seçilen):** Analiz
  bir API çağrısıdır, hiçbir şey saklamaz. "Paylaş" denince sonuç Redis'e
  süreli yazılır, süre dolunca Redis kendisi siler. Link kısa, temizlik
  zamanlayıcısı yok. Bedeli: Redis kalıcı depo değil, sıfırlanırsa açık linkler
  ölür. Birkaç saatlik istihbarat için kabul edildi.

## Akış

1. Kullanıcı `/intel` sayfasında kutuya metni yapıştırır.
2. Frontend metni API'ye gönderir (yapıştırma anında, kısa bir debounce ile).
3. API satırları sınıflandırır (D-scan / Local / tanınmayan), veritabanıyla
   eşleştirir ve sonucu döner. Hiçbir şey saklanmaz.
4. Kullanıcı "Paylaş"a basar ve süre seçer. API metni **sunucuda yeniden
   analiz eder** (istemcinin gönderdiği sonuca güvenilmez), sonucu Redis'e
   yazar ve kısa ID'yi döner.
5. Link `/intel/{id}` sahibine ve paylaştığı herkese aynı görüntüyü gösterir,
   süre dolana kadar.

## Metni tanıma (parser)

Saf fonksiyon, `utils/` altında, yan etkisiz. Her satır ayrı sınıflandırılır,
böylece karışık yapıştırma da çalışır.

### D-scan satırı

Örnek (Ek A'daki gerçek tarama):

```text
73790    我是小萌新    Revelation Navy Issue    26.963 km
626    刷怪    Vexor    -
```

Format: `tip ID ⇥ nesneye verilen isim ⇥ tip adı ⇥ mesafe`.

- Sütunlar sekme (`\t`) ya da boşlukla ayrılmış olabilir. Kopyalama aracına
  göre sekmeler boşluğa dönüşebiliyor, ikisi de kabul edilir.
- **Ortadaki isim tamamen serbesttir.** Çince, Kiril, `&lt;/localiz` gibi yarım
  HTML parçaları, tek boşluklar içerebilir. Bu yüzden parser yalnızca
  **baştaki sayıya** (tip ID) ve **sondaki mesafeye** güvenir, ortayı yok sayar.
  Tip adı da kullanılmaz, çünkü oyun dili farklı olabilir. Tip bilgisi ID'den
  `types` tablosundan gelir.
- Satır kalıbı: `^(\d+)\s+.*\s+(<mesafe>|-)\s*$`.
- Mesafe: sayı ve birim (`m`, `km`, `AU`). Sayı, istemcinin diline göre binlik
  ve ondalık ayırıcı olarak `.` ya da `,` içerebilir (`26.963 km`,
  `6.549 m`). Mesafe yalnızca grid ayrımı ve sıralama için kullanılır. Tam
  sayısal değeri ayrıştırmak builder'ın işi; belirsiz bir ayırıcı rapor
  sonucunu değiştirmez.
- `-`: nesne **grid dışı**. Mesafesi olan bir **gemi** ya da yapı **grid
  üstü**. Gök cisimleri (güneş, gezegen, ay, kapı, istasyon, asteroid kuşağı)
  grid dışındayken de AU cinsinden mesafe gösterir. Bu yüzden grid ayrımına ve
  özet sayılara **girmezler**, yalnızca sistem tespitinde kullanılırlar.
- **Gök cismi ismi:** sistem tespiti ortadaki isme ihtiyaç duyar. Sütunlar
  sekmeyle ya da **iki veya daha fazla boşlukla** ayrılmışsa isim ikinci
  sütundur. Tek boşluklu girdide isim ile tip adının sınırı güvenilir
  bulunamaz. O durumda sistem tespiti yapılmaz, raporun geri kalanı etkilenmez.
  (Benim kararım: sistem tespiti "elinden geleni yap" niteliğinde.)

### Local satırı

EVE local listesi kopyalanınca her satırda bir pilot ismi olur. Bir satır,
D-scan kalıbına uymuyorsa ve EVE karakter ismi kurallarına uyuyorsa local
satırı sayılır: 3–37 karakter, harf, rakam, boşluk, `'`, `-` ve `.`. İkisine de
uymayan satır "tanınmadı" olarak sayılır ve sonuçta adedi gösterilir.

### Sınırlar

- Metin en fazla **200 KB**, D-scan en fazla **2000 satır**, Local en fazla
  **1500 isim**. Aşılırsa API anlaşılır bir hata döner. (Benim kararım: EVE'nin
  en büyük local'leri bu sınırın altında kalır, sorgu maliyetini sınırlar.)

## D-scan sonucu

- **Özet:** toplam nesne, gemi, capital, yapı ve diğer sayıları. Grid üstü ve
  grid dışı ayrı ayrı.
- **Gemiler** (kategori 6): `item_groups.name`'e göre gruplanır (Interceptor,
  Logistics, Strategic Cruiser...). Her grubun altında tip ve adet. Gruplar
  adede göre azalan sırada.
- **Capital uyarısı:** capital grubundaki gemiler ayrıca en üstte listelenir.
  Kesin grup listesi builder'ın işi, en az: Titan, Supercarrier, Carrier,
  Dreadnought (Lancer dahil), Force Auxiliary, Capital Industrial Ship, Jump
  Freighter.
- **Yapılar:** Structure (65) ve Starbase (23) kategorileri ayrı listelenir.
- **Diğer:** deployable, drone, wreck ve benzerleri tek bir "diğer" grubunda
  sayılır.
- **Gök cisimleri** (kategori 2 Celestial ve 3 Station) hiçbir sayıya girmez,
  yalnızca sistem tespitinde kullanılır.
- **Sistem tespiti:** taramada güneş, gezegen, kapı ya da istasyon gibi gök
  cisimleri varsa isimleri `planets`, `stargates`, `stations` ve
  `solar_systems` tablolarıyla eşleştirilir ve sistem, takımyıldız, bölge ve
  güvenlik seviyesi gösterilir. Eşleşme yoksa sistem boş kalır. Örnekteki
  taramada gök cismi yok, sistem bulunamaz.
- Veritabanında bulunmayan bir tip ID'si "bilinmeyen tip" olarak sayılır. Ek
  A'daki 38 farklı tipin hepsi 2026-12-08'de veritabanında vardı.

## Local sonucu

### İsimden pilota

- İsimler `characters` tablosunda **birebir** (büyük/küçük harf dahil) aranır.
  Oyundan kopyalanan local listesi isimleri tam yazımlarıyla verir, bu yüzden
  harf duyarsız arama gerekmez. Tabloda bugün isim indeksi yok (172 bin
  satır). Prisma şemasına düz bir **`@@index([name])`** eklenir ve migration
  `backend/prisma/CLAUDE.md` prosedürüyle oluşturulur. (Benim kararım:
  `lower(name)` ifade indeksini Prisma tanımlayamaz. O indeks kalıcı bir drift
  olur ve her gelecekteki migration'a bir `DROP INDEX` ayıklama adımı ekler.)
- Pilot durumları üç tanedir:
  - **Bulundu:** `characters`'ta var, istatistikler hesaplanır. Killmail'i
    yoksa "kayıt yok" yazar.
  - **Çözümleniyor:** `characters`'ta yok, ESI'a soruluyor.
  - **Bulunamadı:** ESI de tanımadı. Bir yazım hatası ya da karışık
    yapıştırmada isim sanılan bir metin olabilir ("Fleet up in 5" gibi).
- Bulunamayan isimler bir kuyruğa yazılır. Bir worker ESI `POST
/universe/ids/` ile isimleri ID'ye çevirir ve ID'leri mevcut karakter
  bilgisi kuyruğuna verir. O worker karakteri `characters`'a yazar. ESI'ın
  tanımadığı isimler Redis'e **olumsuz sonuç** olarak yazılır
  (`intel:unknown-name:{isim}`, 24 saat TTL). Bu süre içinde yeniden
  kuyruğa yazılmazlar ve "bulunamadı" gösterilir. `esiClient` bugün yalnızca
  `get` destekliyor (`esi-client.ts:90`), bu yüzden ortak istemciye bir `post`
  metodu eklenir. Kuyruk/worker adı ve tam akış builder'ın işi. Projenin
  kuralları geçerli: `esi_*` öneki, `x-max-priority: 10`, her ESI isteği
  `esiClient` üzerinden.
- `/intel` sayfasında "çözümleniyor" pilot varken analiz 5 saniyede bir
  otomatik tekrarlanır, en fazla 1 dakika boyunca. (Benim kararım.)
- Paylaşılmış bir rapor açıldığında "çözümleniyor" durumundaki pilotlar
  veritabanında yeniden aranır. Artık bulunanlar hesaplanır ve Redis'teki
  kayıt **kalan süresi korunarak** (`KEEPTTL`) güncellenir. (Benim kararım:
  aksi hâlde paylaşılan rapor ilk saniyedeki eksiklerle donup kalır.)
- **Response cache:** `response-cache.plugin.ts` her query'yi varsayılan
  olarak 2 dakika cache'liyor (`config/cache.ts:44`). `intelAnalysis` ve
  `intelReport` cache dışı bırakılır, yoksa çözümlenen pilotlar ve süre dolması
  görünmez.

### Pilotun güncel alliance/corp'u

`characters.corporation_id` / `alliance_id` haftada bir yenileniyor
(`queue:characters`, pazartesi). Kavgadan önce corp değiştiren pilot eski
alliance'ında görünebilir. Bu yüzden: pilotun son 30 gündeki **en son
killmail'i** `characters.updated_at`'ten daha yeniyse, oradaki
corp/alliance kullanılır, değilse `characters`'taki. Bu bilgi istatistik
sorgusu zaten killmail'lere baktığı için ek maliyet getirmez. (Benim kararım:
ESI `/characters/affiliation/` ile anlık yenileme ikinci bir kuyruk ve worker
ister. İlk sürüm için fazla, gerekirse sonra eklenir.)

### Grup dökümü

Alliance'a, alliance'ı olmayanlar için corporation'a göre gruplanır: isim,
ticker, local'deki pilot sayısı ve grubun son 30 gündeki kill sayısı. Kill
sayısı mevcut `alliance_kill_stats` / `corporation_kill_stats` günlük
tablolarından okunur. Ham tablolar taranmaz.

### Pilot başına istihbarat (son 30 gün)

| Bilgi                 | Tanım                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Son aktivite          | Pilotun saldırgan ya da kurban olduğu en son killmail'in zamanı                                                                            |
| En çok uçtuğu gemiler | Saldırgan ve kurban olarak göründüğü killmail'lerdeki gemi tipleri, adede göre ilk 3                                                       |
| Kill / kayıp          | Saldırgan olduğu `DISTINCT killmail_id` sayısı / kurban olduğu killmail sayısı                                                             |
| ISK verimliliği       | kill ISK / (kill ISK + kayıp ISK), `killmails.total_value` ile                                                                             |
| Solo oranı            | Kill'lerinden `attacker_count = 1` olanların oranı                                                                                         |
| Bayraklar             | **Capital:** capital grubunda bir gemi uçurdu. **Black Ops:** Black Ops uçurdu. **Cyno:** cyno takılı bir gemi kaybetti (`killmail_items`) |

- Hepsi **pilot ID listesi** ile toplu sorgulanır (her bilgi için bir sorgu ya
  da tek bir birleşik sorgu, pilot başına sorgu yok). `attackers` ve
  `victims`'ta `(character_id, killmail_id)` indeksleri var. Sorgu biçimi
  builder'ın işi.
- Killmail'i olmayan pilot "kayıt yok" olarak gösterilir. Bu, "çözümleniyor"
  durumundan farklıdır.
- Pilotlar varsayılan olarak tehlikeye göre sıralanır: önce bayraklılar, sonra
  son 30 gündeki kill sayısı.

## D-scan ↔ Local eşleştirmesi

EVE'de varsayılan gemi adı `<gemi sınıfı> - <pilot adı>` şeklindedir (Çince
istemcide `短剑级 - imminer1`). Pek çok pilot bunu değiştirmez ya da kendi
ismini gemi adında bırakır (`Ahulamumu's Stiletto`). D-scan'deki gemi adlarında
local'deki bir pilotun ismi geçiyorsa, o gemi **olası pilotuyla** eşleştirilir.

- **Koşul:** aynı analizde hem D-scan hem Local satırı olmalı ve D-scan'in orta
  sütunu ayrılabilmeli (sekme ya da iki veya daha fazla boşluk, sistem
  tespitiyle aynı kural).
- **Kural:** gemi adı, local'deki bir pilot ismini **büyük/küçük harf duyarlı**
  ve **kelime sınırında** içeriyorsa eşleşir. Yani isim, adın başında, sonunda
  ya da boşluk, `-`, `'`, `*` gibi bir ayırıcının yanında olmalı. 4 karakterden
  kısa isimler (`yy9` gibi) yanlış eşleşme riskiyle atlanır. Bir gemi adı
  birden fazla isimle eşleşirse en uzun isim seçilir. (Benim kararım.)
- **Gösterim:** D-scan tarafında geminin yanında "olası pilot: X", Local
  tarafında pilotun satırında "D-scan'de: Erebus". Bir capital gemi eşleşirse
  capital uyarısında da görünür: **"Erebus — olası pilot: Crystal Matilda"**.
- Bu bir **ipucudur**, kesin bilgi değil. Arayüz bunu "olası" diye açıkça
  belirtir: gemi adı serbest metindir, başka birinin ismi de yazılmış olabilir.
- Maliyet: yalnızca bellekte metin eşleştirmesi, veritabanı sorgusu yok.
- Ek A ve Ek B ile beklenen sonuç: 53 gemiden 3 eşleşme. Erebus → Crystal
  Matilda, Stiletto → imminer1, Stiletto → Ahulamumu.

## Paylaşım ve Redis

- **Anahtar:** `intel:report:{id}`. `id` 10 karakterlik rastgele base62
  (`crypto.randomBytes`). `response-cache.plugin.ts` içindeki `invalidate`,
  `*{Tip}:{id}*` desenini tarıyor. `intel:report:` önekli anahtarlar bu
  desenle eşleşmez.
- **Değer:** analiz sonucunun JSON'u, oluşturulma zamanı ve seçilen süre. Ham
  metin saklanmaz, sonuç yeterli.
- **TTL:** 3600 / 86400 / 604800 sn, varsayılan 86400.
- **Anlık görüntü:** sonuç paylaşım anında hesaplanır ve donar. Tek istisna
  yukarıdaki "çözümleniyor" pilotları.
- Süresi dolmuş ya da hiç var olmamış bir ID için sayfa "Bu raporun süresi
  dolmuş" mesajı gösterir.
- Kötüye kullanıma karşı: mevcut GraphQL rate-limit eklentisi (IP başına
  dakikada 100 istek, `server.ts:104`) ve yukarıdaki boyut sınırları.

## GraphQL

`backend/src/schemas/Intel.graphql`, `extend type Query` / `extend type Mutation`:

- `intelAnalysis(text: String!): IntelResult!` — **query**: durumsuz, yan
  etkisiz. Tanınmayan isimleri kuyruğa yazması, cache'e benzer bir yan etki
  sayılır ve kabul edilir.
- `shareIntelReport(text: String!, ttl: IntelReportTtl!): IntelReport!` —
  **mutation**: sunucuda yeniden analiz eder, Redis'e yazar.
- `intelReport(id: ID!): IntelReport` — süresi dolmuşsa `null`.
- `IntelReportTtl` enum'u: `ONE_HOUR`, `ONE_DAY`, `ONE_WEEK`.
- `IntelReport { id, createdAt, expiresAt, result: IntelResult! }`.
- Tip ayrıntıları builder'ın işi. Kurallar: proje GraphQL pratikleri
  (memory: graphql-best-practices), camelCase alanlar.

## Katmanlar

- `utils/` (ya da `helpers/`): parser, saf fonksiyon.
- `services/intel/`: analiz (veritabanı eşleştirme ve pilot istatistikleri)
  ile paylaşım (Redis okuma/yazma). Düz `async function` biçimi (CLAUDE.md,
  "the service layer").
- `resolvers/intel/`: yalnızca servisleri çağırır.
- Kuyruk ve worker: tanınmayan isimler için, mevcut ingest deseninde.

## Frontend

- `/intel`: büyük bir metin kutusu ve yapıştırınca otomatik analiz. Sonuç iki
  sütun: D-scan ve Local. "Paylaş" düğmesi, süre seçimi ve oluşan linki
  kopyalama.
- `/intel/[id]`: paylaşılan rapor, yalnızca okuma. Başlıkta sistem (varsa),
  oluşturulma zamanı (UTC) ve kalan süre.
- Gemi ve pilot isimleri mevcut detay sayfalarına bağlanır (`/characters/{id}`
  vb.).
- Düz tasarım, `rounded-*` yok. Görsel doğrulama kullanıcının işi.

```text
/intel/Xk3p9Q  · Jita · 12:04 UTC · 23 saat kaldı
┌ D-scan (53 · grid 44 / dışı 9) ┐ ┌ Local (23) ───────────────────────┐
│ ⚠ Capital: Erebus, Revelation NI│ │ ALLY-A 14 · ALLY-B 9              │
│ Attack BC   11  Naga NI ×10 …   │ │ Pilot X  [CORP] 2s önce  Sabre×14 │
│ Strat Cr     4  Loki ×2 …       │ │   ⚑ cyno  K 41 / L 3  %93 ISK     │
└─────────────────────────────────┘ └───────────────────────────────────┘
```

## Testler

- Parser: Ek A'daki tarama bir fixture dosyasına konur. Ondan: 53 D-scan
  satırı, 44 grid üstü, 9 grid dışı, Naga Navy Issue ×10, capital olarak
  Erebus, Revelation Navy Issue ve Apostle. Ayrıca boş metin, sınır aşımı ve
  tanınmayan satırlar.
- Parser: Ek B'deki local de bir fixture dosyasına konur. Ondan: 230 local
  satırı, hepsi isim kuralına uyar. İlk satır `41401` yalnızca rakam ama gerçek
  bir pilot, local'e düşmeli, D-scan'e değil. Ek A ile Ek B birleştirilmiş
  karışık metin: 53 D-scan + 230 local satırı.
- D-scan ↔ Local: Ek A + Ek B ile tam olarak üç eşleşme (yukarıda). Kısa isim
  ve kelime sınırı kuralları için ayrı vakalar.
- Servis: eşleştirme, pilot istatistikleri ve "çözümleniyor" akışı. Bilgi
  için: 2026-12-08'de Ek B'deki 230 ismin 185'i `characters` tablosunda
  birebir bulunuyordu (harf duyarsız arama da 185). Bu sayı veri değiştikçe
  değişir, testler sabit fixture veriyle yazılır.
- Paylaşım: TTL, süresi dolmuş ID ve `KEEPTTL` ile güncelleme.

## Builder'a bırakılanlar

- Mesafe sayısının tam ayrıştırılması.
- Capital grup ID listesinin kesin hâli.
- Pilot istatistik sorgularının biçimi.
- Tanınmayan isimler için kuyruk/worker adı ve Rust karşılığının gerekip
  gerekmediği.
- GraphQL tip ayrıntıları.
- Sayfa düzeninin ayrıntıları.

## Ek A — örnek D-scan (2026-12-08, kullanıcıdan)

```text
73790    我是小萌新    Revelation Navy Issue    26.963 km
2998    Salvage    Noctis    6.199 km
29988    IOIO    Proteus    125 km
42685    旭日级    Sunesis    123 km
672    加达里穿梭机 - ceua jury    Caldari Shuttle    122 km
11176    Jaffy    Crow    99 km
19744    Space Tick    Sigil    86 km
28665    ^_^    Vargur    61 km
11969    Zoop Zoop    Arazu    55 km
11989    *SC奥内罗斯级    Oneiros    54 km
11978    曲剑级*&lt;/localiz    Scimitar    51 km
28665    屎    Vargur    43 km
22456    屎    Sabre    43 km
22428    Strasbourg 投送型    Redeemer    42 km
17736    111    Nightmare    40 km
32880    !! BAD FIT !!    Venture    38 km
95630    SARD制式    Naga Navy Issue    38 km
34828    Кровавый Джо (Байден)    Jackdaw    38 km
95630    SARD制式    Naga Navy Issue    38 km
11198    短剑级 - imminer1    Stiletto    37 km
95630    SARD制式    Naga Navy Issue    37 km
95630    SARD制式    Naga Navy Issue    37 km
95630    SARD制式    Naga Navy Issue    37 km
29990    嘿嘿    Loki    36 km
29986    Legion    Legion    36 km
17718    宁愿相信永爱不会绝迹    Phantasm    36 km
95630    SARD制式    Naga Navy Issue    36 km
17634    狞獾级海军型* - SSSZCS Haginen    Caracal Navy Issue    36 km
95630    SARD制式    Naga Navy Issue    36 km
22470    制式22222    Nighthawk    36 km
11198    Ahulamumu's Stiletto    Stiletto    36 km
95630    SARD制式    Naga Navy Issue    36 km
95630    摔    Naga Navy Issue    36 km
95630    SARD制式    Naga Navy Issue    35 km
47270    维德马克级* - Ravenuer    Vedmak    35 km
22444    **Rex Mikakka's Slei    Sleipnir    34 km
95629    The Oracle    Oracle Navy Issue    33 km
671    俄洛巴斯级* - Crystal Matilda    Erebus    31 km
631    奶香一刀    Scythe    31 km
47270    *iBeast-Basic Solo P    Vedmak    28 km
22440    i jiang のパンサー    Panther    24 km
37604    Vestal MOD I    Apostle    17 km
29984    红乔鹏    Tengu    6.549 m
33151    Brutiessx hd    Brutix Navy Issue    5.962 m
596    帝国号 - Srasha Makbema    Impairor    -
11188    *GOGOGO    Anathema    -
29990    呜呜呜呜呜    Loki    -
626    刷怪    Vexor    -
626    22    Vexor    -
33472    涅斯托级* - NMjc2    Nestor    -
81008    *模拟狂风级*装配    Squall    -
11188    真纯跑路    Anathema    -
605    苍鹭级* - Masasailen Anneto    Heron    -
```

## Ek B — örnek Local (2026-12-08, kullanıcıdan)

Aynı sistemden, Ek A ile birlikte yapıştırıldı.

```text
41401
Ace Hog
Adare Darmazaf
Ahulamumu
Aidan Harry
airdefense
Akar Ohu
Alessia Sava
Alex Moody
An Alliance Alt
AntonIvan
AnubisTTC
Arbanis
Arfsap Rocky
Arthur Hemanseh
Aslantic Ops
Ata Tat
ATLantis Celeste
ATLantis ZS
Avalon Xander
Babs Debuilder
BabyPikachu
Bad Turtok
BALCK JAWS
binbim01
Blessed TereofCalcutta Sukarala
Blood Awakening
Blue Dot
caicai 2
Canadian Lynx
CEDAYY
Cherry Cokehead
Cherry Trigger
ckBo3H9k
ckBo3H9k Eto
Clearwind Sherlock
cobra medion
Contingency-JCTX
CrazyCurt
Crystal Matilda
Curtisia
D-F-002
Daan Wolf
DANGERUS4U DEAD
DarkTT114514
De Ra
Dementor1905
Derfflinger
Derrick Outamon
Devon Deninnard
Doeast Otsito
Drock Andedare
Droid69
Eat Baobao
Egorka Kulikov
Elisabeth Andreev
Elko Black
EmpireSoldier Owen
Enteron Anabente
EVE Moon Creater
Ewa3
FaceKingGeorge IV
Father TR03
ffffffax
ForAeon
forcelong
forcepanda
Gallente Citizen 857
General XAN
George Mante
Giperboreec
Gryuoma
Hammond-ovo
Harry Sphincter
Hertzer Herrick
HeZiRui
HopeForBetterFuture
Hoshiguma
IAmSlartibartfast
Igloo420
iLLegaLe trans
imminer1
Irey Noxx
JaeDong Crew
JattiKaurShergill
Jeffrey 01
jesdon cape
Jett Astra
jian jame0
Jian-james
JJ SoulMate
Johnnny B
Joy Sunstrider
Joyce Trading
Jubah Musanji
Jukio
Jumping Gurl
Jxin
Kaaasss
Kammu
Kantaki Aoke
Karu Kasenumi
Kev Lar
kiddi captain
killer boy
Kim Myongsuk
Kira Babe
Kosler
Kotik Rocky
Kuben Alabel
Kushasai Kion
Kyrsan
L3nch3n
Lara Thandirel
laredo
Leckdock
Leykab
LiaoZiRui
lingzai2
LinZiRui
liotats
Little wind
Lord Brummer
LYG xiaozheng
Lyrial Era
MADENCI999
Majestiic
Major Killz
MakuAkizuki
mamimami hon
Mamour Moud Hemah
Manazuru
McF33
Mefras Sargo
Midemus
mike4587
minermonkey
Miss LuLu
Mojihito
MrMucuk Mucuk
MSXH
msxh6
my clone
Newt Inlocal
NF 404
niewi-Drakoryn
niewii-Astraleo
niewii-Astravyn
niewii-Echo
niewii-Miraitowa
niewii-starrism
niewii8866
niewii8888
nifter
Nirvanah Joringer
Not A Cookie
Nouze
Olivia Pillgrove
Onijiang
paper clipcc
Pere Pezh Nick
pifa laguna
Pikachu Detective
PUFU Avalhar
Purgatori
Pvt-Goldman 501st
Rabbi Palpatine
Renie Black
Rils
Riusay Issier
RizR Porok
RockApogee
RockPeak
RockSummit
Rus Kicks
Santraginus V
Saveken Viliana
scrappy sally
Selere
Self Righteous
selsa parissa
Sergej L4
Sergej LED
shanhu
Silent81
SilentSchof
Sloom25
Soljisk
Sr Chris
Ssirc
Stanley Phillip Gold
Stoschek
Super Marine
syduck
Tahleen
Tannikal
tao zi paopao
tao zi paopao1
Taphos Enceladus
The Grim Reaper9
the POP
Tig Random
Time Dilation
tolstije schechki
Trajano Tercios
TYRW-08
unrealk10
v-Hammond-v
VacSS
Valonia
Vanokc Alland
Vict0r Charante
villaconejo1
vitamincc Amatin
Vladika Logos
Vleyzine Adoulin
Wanda d'Hauler
WhyYouSoFW
wicked235
Wirbel
WLing super
Xaivada Skywalker
Xiao bai2
xiaoranran
XingLeng
Yorshka AGIOS
yy yy
yy9
yy9999999
ZuoYeXingLeng
```
