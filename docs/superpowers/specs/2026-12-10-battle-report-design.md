# Battle Report — Tasarım

Tarih: 2026-12-10
Durum: taslak, kullanıcı onayı bekliyor

## Amaç

Bir çatışmanın killmail'lerini bir sayfada toplamak, tarafları ayırmak ve her
tarafın kaybını, gemilerini ve hasarını göstermek. Rapor paylaşılabilir bir
linktir. Referans `br.evetools.org`'dur (örnek:
`https://br.evetools.org/br/6b180a9be0b8956c8044edce`); hangi bilginin
gösterileceği için referanstır, görünüşü kopyalanmaz.

Battle Report, Roam Report'un motorudur. Sıra Intel → BR → Roam olarak
belirlendi (2026-12-08). Bu yüzden hesaplama "killmail kümesi + takımlar →
istatistik" biçiminde kurulur; Roam yalnızca kümeyi farklı seçer.

Kullanıcının isteği: önce kendi tasarımımızla temel yapıyı kurmak, ayrıntılara
sonra bakmak.

## Hedefler

- Sistem + zaman aralıklarından bir BR oluşturmak ve kalıcı bir linkle açmak.
- Tarafları otomatik ayırmak; linki açan herkesin alliance'ları kendi ekranında
  takımlar arasında taşıyabilmesi.
- Takım başına özet, pilot listesi, gemi tipi özeti ve zaman çizelgesi.
- Killmail sayfasından tek tıkla BR oluşturma.

## Hedef olmayanlar (ilk sürüm)

- Damage ve Composition sekmeleri.
- Taşınmış takım dağılımını kaydetmek ya da yeni link olarak paylaşmak.
- İkiden fazla takım.
- BR listesi, arama, "son BR'ler" sayfası.
- Otomatik çatışma tespiti (kullanıcı aralık seçmeden BR önermek).
- Roam Report.

## Anti-hedefler

- Paylaşılmış bir linkin içeriğini başkasının değiştirebilmesi.
- Leaderboard tablolarına ya da `killmails` üzerinde geniş bir taramaya dayanan
  bir sorgu: BR sorgusu her zaman sistem + zaman aralığıyla sınırlıdır.
- Resolver içinde veritabanı sorgusu.
- Ücretli ya da girişe bağlı bir özellik.

## Kısıtlar

- Saatler UTC'dir (EVE saati). Girdi, depolama ve gösterim UTC.
- `prisma migrate dev` yasak; tablo `backend/prisma/CLAUDE.md`'deki
  diff-and-deploy yöntemiyle eklenir.
- Yeni okuma yolu, `alliance-stats.service.ts` gibi düz `async function`
  service olur: `redis.get` → `$queryRaw` → `redis.setex`; anahtarda her
  parametre bulunur.
- `::BIGINT` sonuçları önbelleğe almadan önce `Number()` ile çevrilir.
- Değerler killmail'de kayıtlı `total_value` ve kill günü fiyatlarıyla
  hesaplanmış değerlerdir; BR kendi fiyatını hesaplamaz.
- Arayüz düz tasarım: `rounded-*` yok.
- `killmails(solar_system_id, killmail_time)` index'i mevcut; sorgu bunu
  kullanacak biçimde yazılır.

## Yaklaşımlar

1. **Tanımı sakla, her açılışta hesapla (seçilen).** Tabloda yalnızca aralıklar
   ve takım ataması durur. Service istatistiği SQL ile hesaplar, Redis'te
   tutar. Geç gelen kill'ler rapora kendiliğinden girer; Roam aynı motoru
   kullanır. Bedeli her önbellek kaçırmasında bir sorgu.
2. **Sonucu oluşturma anında JSON olarak dondur.** Okuma hızlı, ama geç gelen
   kill'ler kaybolur ve iki doğruluk kaynağı oluşur.
3. **Worker ile toplu tablolar.** Birkaç yüz kill'lik bir rapor için kuyruk,
   worker ve tablo fazla; uyumsuzluk riski getirir.

Kullanıcı 1'i seçti.

## Kararlar

### Kayıt

Yeni tablo `battle_reports` (model `BattleReport`):

| Kolon         | Tip           | Not                                               |
| ------------- | ------------- | ------------------------------------------------- |
| `id`          | `text` PK     | 10 karakter base62, Intel'deki üreteçle aynı      |
| `ranges`      | `jsonb`       | `[{ systemId, start, end }]`, ISO 8601 UTC        |
| `ranges_hash` | `text` unique | kanonik `ranges`'in hash'i                        |
| `teams`       | `jsonb`       | `{ a: string[], b: string[] }`, birim anahtarları |
| `created_at`  | `timestamptz` |                                                   |

Kayıt kalıcıdır, süresi dolmaz. Oluşturulduktan sonra değişmez.

**Birim (takıma atanan şey):** alliance'ı olan için `alliance:{id}`, olmayan
için `corporation:{id}`. Alliance'ı olmayan bir NPC corp'taki pilot
(corp ID'si 1.000.000–1.999.999) için `character:{id}`: aynı başlangıç corp'undaki
ilgisiz pilotlar tek birimde toplanıp aynı takıma zorlanmasın. _(Kurucu kararı.)_

**NPC'ler ve yapılar** _(kurucu kararı)_:

- `character_id` boş ve corp'u NPC corp olan victim (rat) → kill rapora girmez.
- `character_id` boş ama corp'u oyuncu corp'u olan victim (yapı, deployable,
  fighter) → kill rapora girer; citadel çatışmaları BR'nin önemli bir kısmı.
- `character_id` boş ve corp'u NPC corp olan saldırgan (rat) → yok sayılır.
- `character_id` boş, oyuncu corp'lu saldırgan (yapının ateşi) → hasarı
  biriminin hasarına sayılır; pilot sayısına ve pilot listesine girmez.

**Aynı tanım tek kayıt** _(kurucu kararı)_: aralıklar kanonik biçime getirilir
(sisteme göre sıralı, aynı sistemde çakışan aralıklar birleştirilmiş). Aynı
kanonik aralıkla tekrar oluşturma yeni satır yazmaz, mevcut raporu döner. Bunun
için tabloda kanonik aralıkların hash'i (`ranges_hash`, unique) tutulur.
Oluşturma mevcut `rate-limit.plugin.ts` ile sınırlanır.

### Oluşturma

- `createBattleReport(ranges)` mutation'ı. Giriş gerekmez.
- Sınırlar: 1–10 aralık; her aralıkta `start < end`; tüm aralıklar tek bir
  24 saatlik pencereye sığmalı (en erken başlangıçtan en geç bitişe; 2026-12-11
  tarihinde "süre toplamı" kuralının yerine geçti, çünkü 8 sistemde aynı 13
  saat 104 saat sayılıyordu); sistem `solar_systems` içinde olmalı. Aşımlar
  `BAD_USER_INPUT`.
- Aralıklarda hiç kill yoksa rapor oluşturulmaz, `BAD_USER_INPUT` döner.
- 5.000'den fazla kill varsa da `BAD_USER_INPUT` _(kurucu kararı; en büyük
  çatışmalarda ölçüp gerekirse yükseltilir)_.
- Takımlar sunucuda otomatik ayrılır ve `teams` olarak kaydedilir.

### Otomatik takım ayrımı

Kümedeki her kill için victim birimi ile her saldırgan birimi arasına bir
"düşmanlık" kenarı (ağırlık: kill sayısı) eklenir. Birimler toplam
katılımına göre büyükten küçüğe dolaşılır; ilki A'ya konur. Sonrakiler için
`düşmanlık(A) − düşmanlık(B)` hesaplanır: pozitifse B'ye, negatifse A'ya; sıfırsa
(hiç kenarı yok) daha küçük takıma. Ardından bir iyileştirme turu: her birim için
karşı takıma geçmek toplam "takım içi düşmanlığı" azaltıyorsa geçirilir; değişiklik
kalmayana kadar (en fazla 10 tur). Aynı birimin kendi içindeki kenarlar (awox,
dost ateşi) yok sayılır. _(Kurucu kararı.)_ Algoritma saf bir fonksiyondur
(`utils/` ya da service içinde ayrı dosya) ve testlenir.

**Kayıtta olmayan birimler** _(kurucu kararı)_: sonradan gelen kill'ler
`teams`'te olmayan bir birim getirebilir. Okuma anında aynı algoritma, kayıtlı
birimler sabit tutularak yalnızca yeni birimleri yerleştirir. Kayıt değişmez.

### Hesaplama (motor)

Service girdi olarak aralıkları ve takım atamasını alır, şunları döndürür:

- **Başlık:** sistemler (isim, güvenlik, bölge), ilk ve son kill zamanı
  (gerçek çatışma süresi), toplam kayıp ISK, pilot sayısı, kill sayısı.
- **Takım başına:** birim listesi (isim, birimden kaç pilot), pilot sayısı,
  kayıp ISK, kaybedilen gemi, verilen hasar, verimlilik
  `= karşı takımın kaybı / (kendi kaybı + karşı takımın kaybı)`.
- **Pilotlar:** takım başına; karakter, birim, uçtuğu gemiler (birden fazla
  olabilir), her gemi için kayıp değeri (kaybettiyse), verdiği hasar, katıldığı
  kill sayısı. Kayıp değeri yüksekten düşüğe, sonra hasara göre sıralı.
- **Gemiler:** takım başına gemi tipi; katılan pilot sayısı, kaybedilen adet,
  kayıp değeri.
- **Zaman çizelgesi:** bütün kayıplar zamana göre; her satırda zaman, victim,
  gemi, değer, killmail linki.

Takım atamasının ekranda değişebilmesi için hesaplama iki katmandır:

1. **Kümeye bağlı ham veri** (sunucu), birim düzeyinde önceden toplanmış:
   birim başına kayıp ISK, kaybedilen gemi, verilen hasar; pilot başına birim,
   gemiler, hasar, kill sayısı, kayıp değeri; (birim, gemi tipi) başına katılan
   pilot ve kayıp; kayıp listesi. Takım toplamı = takımdaki birimlerin toplamı,
   yani istemciye saldırgan satırları gönderilmez ve yük kill × saldırgan değil,
   pilot + kayıp sayısıyla büyür. Redis'te kanonik aralıklara göre önbelleklenir.
2. **Takıma bağlı toplamlar:** ham veriden, verilen takım atamasıyla
   hesaplanır. Bu fonksiyon saftır; hem sunucu (kayıtlı atamayla ilk açılış)
   hem istemci (kullanıcı bir alliance'ı taşıdığında) aynı mantıkla hesaplar.

### Önbellek

Anahtar `battle-report:raw:{ranges_hash}`. Son aralığın bitişi
24 saatten yeniyse 300 s, eskiyse 3600 s. Response cache'te BR sorguları
geliştirme sürerken TTL 0'dır (Intel'deki gibi).

### GraphQL

- `Query.battleReport(id: ID!): BattleReport` — yoksa `null`.
- `Mutation.createBattleReport(ranges: [BattleReportRangeInput!]!): BattleReport!`
- Tipler ve alan adları GraphQL iyi uygulamalarına göre planda belirlenir.

### Sayfalar

- `/battle-reports/new`: her satır bir sistem + başlangıç + bitiş (UTC)
  üçlüsüdür; "+" ile yeni satır eklenir, her satır silinebilir, en fazla 10
  satır. Her satırın kendi sistemi ve kendi saatleri vardır: farklı sistemler
  farklı saatlerde (bir çatışmanın komşu sisteme kayması) ya da aynı sistem
  iki ayrı saatte seçilebilir. Query string'den ön doldurulur
  (`?system=…&start=…&end=…`). Kaydedince `/battle-reports/{id}`.
- `/battle-reports/{id}`: başlık, yan yana iki takım kartı (özet + birimler,
  her birimde karşı takıma taşıma oku), altında üç sekme: **Pilotlar**,
  **Gemiler**, **Zaman çizelgesi**. Taşıma yalnızca ekrandaki görünümü değiştirir,
  sayfa yenilenince kayıtlı dağılım döner.
- Killmail sayfasında "Battle Report" düğmesi: `/battle-reports/new`'i o sistem
  ve kill saatinin ±1 saatiyle açar.

## Kurucuya bırakılanlar

- GraphQL tip ve alan adları, sekme bileşenlerinin bölünmesi.
- Saf takım-toplam fonksiyonunun sunucu ve istemci arasında nasıl paylaşılacağı
  (ortak paket ya da iki yerde aynı mantık + aynı test fixture'ı).
- Sistem seçicinin hangi mevcut bileşenden türetileceği.
- Sayfanın görsel düzeni, mevcut tasarım diliyle.
