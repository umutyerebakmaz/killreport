# Battle Report düzenleme, kişisel raporlar ve önizleme — tasarım

Tarih: 2026-12-19 · Branch: `feat/battle-report-edit`

## Amaç

Bugün bir Battle Report'un aralıkları (sistem + başlangıç + bitiş) oluşturulduğu
anda donuyor; sahibi yalnız takımları değiştirebiliyor. Aynı aralıklar kim
gönderirse göndersin aynı raporu döndürüyor, yani iki oyuncu aynı kesitten
kendi raporunu yapamıyor. Ve form, kaydetmeden önce hangi satırda ne olduğunu
göstermiyor.

Kullanıcının istediği:

- **Her oyuncu kendi raporunu istediği kesitten yayınlayabilsin.** Aynı
  aralıkları başkası da gönderse herkes kendi raporunu alır ("kimse uğraşmaz,
  uğraşan da yapabilsin").
- **Raporun aralıkları sonradan düzenlenebilsin, yalnız sahibi tarafından.**
  Diğer taraf aynı raporu düzenlemez, kendi sürümünü oluşturur.
- **Kaydetmeden önce her satırın önizlemesi** (br.evetools'un Analyze adımı).
- **Formda yeni satır, bir önceki satırın başlangıç ve bitişini kopyalasın.**

## br.evetools'ta gözlenen (2026-12-19, Chrome'dan, hiçbir şey gönderilmeden)

- Aynı sistem ve aralık için birden çok rapor var (listede 3L3N-X,
  19 Aralık 02:00–04:00 için 2 takımlı ve 3 takımlı iki ayrı rapor);
  kullanıcı da kendisi deneyip doğruladı.
- Düzenleme rapor sayfasının kendisinde: üstte sistem/başlangıç/bitiş/"+"
  alanları, takımlar « » oklarıyla taşınır. Bir değişiklikte "teams changed"
  ve **Create new BR** düğmesi çıkar; **Update BR** sahibi olmayan (girişsiz)
  ziyaretçide gizli kalır.
- Oluşturma formunda **Analyze**: her satır için kayıp ISK, pilot, killmail,
  çatışma süresi ve ilk–son kill saati, ya da "No killmails for that timing".
  Sonra Create Battle Report.
- "+" ile eklenen satır üstteki satırın saatleriyle açılır (formun varsayılanı
  da aynı olduğu için kesin değil).

## Hedefler

- Aynı aralıklarla birden çok rapor olabilir; oluşturma ve düzenleme hiç
  çakışma hatası vermez.
- Sahip, raporunun aralıklarını rapor sayfasında değiştirip **Update** ile
  kaydeder; rapor ID'si ve linki aynı kalır.
- Giriş yapmış herkes, rapor sayfasında aralıkları değiştirip **Create new BR**
  ile kendi raporunu açar.
- Kaydetmeden önce (yeni raporda ve düzenlemede) satır başına önizleme.
- Düzenlemeden sonra rapor sayfası, liste satırı ve istatistikler yeni
  aralıkları yansıtır.

## Hedef dışı

- Sistem başına ayrı zaman modelini değiştirmek (kullanıcı br.evetools'un
  hassas ayarı yüzünden vazgeçti).
- Çatışmaya katılan diğer tarafların aynı raporu düzenlemesi (kullanıcıyla
  tartışıldı: taraflar birbirinin raporunu bozar, son kaydeden kazanır).
- Türetilmiş raporların kaynağına bağlanması ve "bu çatışmanın diğer
  raporları" listesi — sonraki adım.
- Sahibi olmayan (sahiplik öncesi) eski raporları düzenlenebilir yapmak.
- Rapor silme, sahiplik devri.
- Pilot isim listesini panoya kopyalama: kullanıcı kararıyla Roam Report'un işi, ayrı planda.

## Anti-hedefler

- Var olan raporlardan herhangi birinin kaybolması ya da başka bir rapora
  birleşmesi. Migration satır silmez.
- Sahibi dışında birinin bir raporun aralıklarını ya da takımlarını
  değiştirebilmesi.

## Yaklaşımlar

**Benzersizlik.** Bugün `battle_reports.ranges_hash` unique ve
`createBattleReport` aynı hash'i bulursa var olan raporu döndürüyor
(`backend/src/services/battle-report/battle-report.service.ts:83-86`).

- 1. Oyuncu başına benzersizlik — `(creator_character_id, ranges_hash)`
     unique; aynı oyuncunun çift gönderimi kopya açmaz, ama düzenleme kendi
     başka raporuyla çakışabilir.
- **2. Benzersizlik yok — kullanıcı seçti** ("çakışma olmasın, herkes kendi
  raporunu yayınlar"); br.evetools da böyle.

**Düzenlemenin yeri.**

- Ayrı `/battle-reports/[id]/edit` sayfası — ilk taslaktaki öneri.
- **Rapor sayfasında yerinde, Update + Create new BR** — br.evetools'taki
  gözleme göre seçildi; bir oyuncunun başkasının raporunu az değiştirip kendi
  raporu yapması, "herkes kendi raporunu yayınlar" fikrini tamamlar.

**Diğer tarafların katkısı.**

- Katılan tarafların (karakterinin corp/alliance'ı takımlarda olanlar) aynı
  raporu düzenlemesi — reddedildi: bozma ve son-kaydeden-kazanır sorunu.
- **Herkes kendi sürümünü Create new BR ile açar** — seçildi.

## Tasarım

### Veritabanı

- `ranges_hash` üzerindeki unique kısıt kalkar. Kolon kalır: killmail
  verisinin Redis cache'i (`battle-report:raw:v4:{rangesHash}`) ve
  per-request DataLoader (`services/dataloaders.ts:1357`) aralıkların hash'ine
  bağlı; aynı aralıklı raporlar aynı hesaplanmış veriyi paylaşır.
- Hash ile veritabanında arama kalmıyorsa index de gerekmez (builder kararı).
- Migration `backend/prisma/CLAUDE.md`'deki diff-and-deploy prosedürüyle;
  `prisma migrate dev` yok. Öncesi ve sonrası `battle_reports` satır sayısı
  aynı.

### Önizleme (yeni okuma sorgusu)

```graphql
battleReportPreview(ranges: [BattleReportRangeInput!]!): BattleReportPreview!
```

- Kayıt yapmaz. **Giriş ister** _(benim kararım)_: önizlemenin tek kullanımı
  bir rapor açmak ya da güncellemek, ikisi de giriş istiyor; girişsiz bir
  ziyaretçinin 10 satırlık ağır sorgular göndermesine kapı açmaz. Oluşturma
  gibi `rate-limit.plugin.ts` ile sınırlanır.
- **Doğrulama tüm istek için** _(benim kararım)_: biçimi bozuk girdi
  (`start >= end`, 24 saatlik pencere dışı, bilinmeyen sistem, 1–10 satır
  dışı) `createBattleReport` ile aynı kuralla tüm isteği
  `BAD_USER_INPUT` ile reddeder; form bunları zaten istemcide de yakalar.
  Geçerli girdide sonuç **satır satır** döner ve kill'i olmayan satır diğerlerini
  gizlemez. Satırlar birleştirilmeden, kullanıcının yazdığı gibi hesaplanır;
  birleştirme yalnız kaydedilen raporda olur.
- Her girdi satırı için: sistem, killmail sayısı, pilot sayısı, kayıp ISK,
  ilk ve son kill zamanı (kill yoksa sayılar 0, zamanlar null). Ayrıca toplam
  killmail sayısı ve 1–5000 sınırına uyup uymadığı, böylece form kaydı
  açmadan önce bilir.
- **Sınır aşılırsa yalnız sayılar** _(benim kararım)_: toplam 5000'i aşarsa
  ağır hesaplama (pilot, ISK, süre) yapılmaz; satırlar yalnız killmail
  sayısıyla döner, pilot/ISK/zaman alanları null. Bu yüzden o üç alan şemada
  nullable.
- Yeni bir read service (CLAUDE.md'deki ikinci stil: plain function,
  `redis.get` → `$queryRaw` → `redis.setex`, cache anahtarında aralıkların
  hash'i). Var olan `getBattleRaw` / `countBattleKills` yeniden kullanılabiliyorsa
  kullanılır.

### Oluşturma

- `createBattleReport`'tan "hash varsa var olanı döndür" dalı ve `upsert`
  kalkar; her geçerli gönderim yeni satır açar.
- Çift tıklamaya karşı koruma frontend'de: gönderim sürerken düğme kapalı.
- Schema açıklamasındaki "same ranges always return the same report"
  cümlesi kalkar (`BattleReport.graphql:17-25`).

### Düzenleme (backend)

```graphql
updateBattleReport(
  id: ID!
  ranges: [BattleReportRangeInput!]!
  teams: [[String!]!]
): BattleReport!
```

- **Tek mutation, tek Update düğmesi** (kullanıcı kararı, 2026-12-19, A):
  sahip aralıkları, takımları ya da ikisini birden değiştirip tek seferde
  kaydeder; kaydedilmemiş takım değişikliği kaybolmaz. `ranges` her zaman
  gönderilir (değişmediyse mevcut aralıklar). `teams` gönderilirse
  `teamsProblem` kuralıyla doğrulanır, sonra kaydedilmiş yerleşim gibi
  `resolveTeams` ile yeni aralıklara taşınır: yeni birimler yerleşir, savaşta
  olmayanlar (ve ekrandaki eski birimler) düşer, boşalan takım gider, ikiden az
  takım kalırsa sıfırdan bölünür _(review bulgusu, 2026-12-19: olduğu gibi
  kaydetmek listede yeni birimleri kaçırıyordu)_. Gönderilmezse aşağıdaki
  kural uygulanır.
- `updateBattleReportTeams` ve sayfadaki ayrı "Save teams" düğmesi kalkar
  _(benim kararım: tek çağıran bizim frontend)_.

- Yetki `updateBattleReportTeams` ile aynı: girişsiz `UNAUTHENTICATED`,
  sahibi olmayan ya da sahipsiz raporda `FORBIDDEN`, bilinmeyen ID'de
  `NOT_FOUND`.
- Doğrulama `createBattleReport` ile aynı (kill 1–5000 dahil) →
  `BAD_USER_INPUT`. Ortak kısım bir yardımcıya çıkar.
- Güncellenen alanlar: `ranges`, `ranges_hash`, `kills`, `pilots`,
  `isk_destroyed`, `unit_ships`, `teams`. `id`, `creator_character_id`,
  `views`, `created_at` değişmez.
- **`teams` gönderilmezse takımlar yeni veriye göre yeniden yazılır** _(benim kararım; builder
  kontrolü buldu)_: liste satırı `battle_reports.teams` kolonunu doğrudan
  okuyor (`battle-report-list.service.ts:114,132`), `resolveTeams` ise yalnız
  rapor sayfasında çalışıyor; kolon olduğu gibi kalırsa liste artık raporda
  olmayan alliance'ları gösterir. Bu yüzden güncellemede
  `resolveTeams(eski takımlar, yeni veri)` sonucu kaydedilir: kaydedilmiş
  yerleşim korunur, yeni birimler yerleşir, gidenler düşer. Sonuçta
  `teamsProblem`'ın reddedeceği bir durum kalırsa (ikiden az dolu takım,
  boş takım) takımlar sıfırdan `splitTeams` ile bölünür.
- **Okuma yarışı** _(benim kararım)_: her okumada çalışan istatistik
  eşitlemesi (`syncBattleReportStats`) yalnız `id` ile yazıyor; güncellemeden
  önce başlamış bir okuma eski aralıkların toplamlarını yeni satırın üstüne
  yazabilir. Yazma `ranges_hash` da eşleşirse yapılır.
- Sonra `invalidateBattleReportListPage` (başarısızlık kaydı bozmaz, uyarı
  loglanır). `Query.battleReport` response cache'i 0.

### Rapor sayfası (frontend)

- Sayfanın üstünde, raporun aralıklarıyla dolu `RangeRowsForm` (bugün
  `/battle-reports/new`'deki bileşen). Varsayılan hali bugünkü salt-okunur
  başlık gibi kapalı olabilir; açma biçimi builder'ın.
- **Analyze** her satırın önizlemesini satırın altında gösterir.
- Aralıklar değişince:
  - sahibe **Update** (→ `updateBattleReport` aralıklar ve o anki takımlarla,
    sayfa yeni veriyle yenilenir); takım taşıyınca da aynı Update düğmesi
    görünür (br.evetools'taki "teams changed" gibi);
  - giriş yapmış herkese **Create new BR** (→ `createBattleReport` yeni
    aralıklarla, yeni raporun sayfasına gider; yeni raporun sahibi o oyuncu,
    takımları otomatik bölünür);
  - girişsiz ziyaretçiye "Rapor oluşturmak için giriş yap".
- Paylaşım kartı (OG görseli) `revalidate = 900` ile 15 dakikaya kadar eski
  aralıkları gösterebilir; kabul edildi.
- Takımları taşıma bugünkü gibi yalnız sahibe açık; Create new BR yalnız
  aralıkları taşır; takımlar taşınmaz, yeni rapor kendi otomatik bölünmesiyle
  başlar (kullanıcı kararı, 2026-12-19). Yeni sahip takımları sonra düzenler.

### Yeni rapor sayfası

- `/battle-reports/new` aynı formu kullanır; Create'ten önce Analyze.

### Satır kopyalama

- "+" ile eklenen satır son satırın başlangıç ve bitişini kopyalar; sistem
  boş gelir. Son satırda tarih yoksa yeni satır boş başlar. (Kullanıcı
  onayladı.)

## Doğrulama

- Servis: aynı aralıklarla iki ayrı rapor; `updateBattleReport` yetki
  dalları, doğrulama, güncellenen ve değişmeyen alanlar; önizleme satır
  sırası, kill'siz satır, sınır bayrağı.
- Frontend: satır kopyalama; Update / Create new BR / girişsiz görünürlüğü;
  önizleme gösterimi.
- Tam set (`qa` agent'ı arka planda): resolver/servis + `.graphql` + Prisma
  şeması + migration.

## Builder'a kalanlar

- `ranges_hash` index'inin gerekip gerekmediği.
- Ortak doğrulama yardımcısının adı ve yeri.
- Rapor sayfasında formun varsayılan açık/kapalı hali.
