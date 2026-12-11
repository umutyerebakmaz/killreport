# Battle Report: ikiden fazla takım ve rapor sahipliği — tasarım

Tarih: 2026-12-11. Önceki tasarımlar:
[2026-12-10-battle-report-design.md](2026-12-10-battle-report-design.md),
[2026-12-11-battle-report-list-design.md](2026-12-11-battle-report-list-design.md).

## Amaç

EVE'de bir kavgaya çoğu zaman üçüncü, bazen dördüncü bir taraf girer. Battle
Report bugün her şeyi iki takım (A, B) olarak kuruyor: kayıt `{a, b}`,
GraphQL `teamA`/`teamB`, rapor sayfasında her birimin tek bir "karşı takıma
at" oku, listede iki takım.

İstenen: rapor yine otomatik iki takımla oluşsun, ama **raporu hazırlayan**
takımları esnekçe düzenleyebilsin — birimleri takımlar arasında taşısın,
Team C, gerekirse Team D açsın. Düzenleme kaydedilir; linki açan herkes ve
liste sayfası hazırlayanın kurduğu takımları görür.

"Hazırlayan kim?" sorusu için EVE girişiyle sahiplik seçildi: raporu
oluşturan karakter kaydedilir, düzenleme yetkisi yalnızca ondadır.

## Hedefler

- Otomatik bölme oluşturulurken iki takım üretir (bugünkü gibi).
- Sahip, rapor sayfasında takımları düzenler: birimi herhangi bir takıma
  taşır, yeni takım ekler (en fazla 4), değişiklikleri kaydeder. Kayıttan
  sonra da istediği zaman yeniden düzenleyebilir.
- Kaydedilen takımları herkes görür: rapor sayfası 2–4 takım gösterir,
  liste satırı 2–4 takımı gösterir.
- Rapor oluşturmak EVE girişi gerektirir.

## Hedef dışı

- Takımlara özel isim vermek (A, B, C, D sıralı harflerdir).
- Sahipliği devretmek, ortak düzenleyici, corp/alliance yetkisi.
- Rapor silmek.
- Aynı aralıklar için birden fazla rapor (`ranges_hash` benzersiz kalır).
- Otomatik bölmenin kendisinin üç takım bulması.

## Yaklaşımlar

- **1. Düzenleme anahtarı** — oluşturan tarayıcıya gizli anahtar; giriş
  gerekmez ama tarayıcı temizlenince ya da başka cihazda hak kaybolur.
- **2. EVE girişi ile sahiplik** — **seçilen.** Hak kaybolmaz, her
  cihazda çalışır; bedeli rapor oluşturmanın giriş istemesi.
- **3. Kaydetmeden önce düzenle, sonra kilitle** — sahiplik gerekmez ama
  sonradan fark edilen hata düzeltilemez ve aynı aralıklar zaten kayıtlıysa
  yeni takımların ne olacağı belirsiz.

## Veri

`battle_reports` tablosunda:

- **`creator_character_id INT NULL`** (yeni). Oluşturan karakterin ID'si.
  Bu özellikten önce kaydedilmiş raporlarda `NULL` kalır.
- **`teams`** biçimi `{ "a": [...], "b": [...] }` yerine **dizi dizisi**
  olur: `[["alliance:1", ...], ["corporation:2", ...], ...]`. Sıra harfi
  belirler: 0 → A, 1 → B, 2 → C, 3 → D. 2 ile 4 arası takım.

Migration mevcut satırları dönüştürür, satır kaybetmez:
`teams = jsonb_build_array(teams->'a', teams->'b')`. Prosedür
`backend/prisma/CLAUDE.md`'deki diff-and-deploy; satır sayısı önce ve sonra
kaydedilir (iş `database` ajanına).

## Kurallar

- **Oluşturma:** `createBattleReport` girişsiz çağrılırsa
  `UNAUTHENTICATED`. Yeni rapor `creator_character_id = context.user.characterId`
  ile kaydedilir. Aralıklar zaten kayıtlıysa mevcut rapor döner, sahibi
  değişmez; başka biri için salt okunurdur.
- **Düzenleme yetkisi:** `creator_character_id` giriş yapmış karakterle
  eşitse. `NULL` olan eski raporları kimse düzenleyemez (benim kararım;
  sahipsiz bir raporu ilk gelenin sahiplenmesi kötüye kullanıma açık).
- **Kaydedilebilir takımlar:** 2–4 takım; boş takım kaydedilmez (sahip
  boşalan takımı istemcide düşer, sonraki harfler kayar); her takımda en az
  bir birim, yani en az iki dolu takım; bir birim tek takımda; anahtarlar
  biçimce geçerli birim anahtarı (`alliance:`, `corporation:`,
  `character:` + sayı). Raporda bugün görünmeyen bir anahtar reddedilmez —
  okumada bugün de olduğu gibi tutulur.
- **Sonradan beliren birimler:** okumada bölme algoritması kayıtlı takımları
  `fixed` olarak alıp yeni birimleri yerleştirir (bugünkü davranış),
  artık N takımla (aşağıda).
- **Kaydedilen şey ekrandakidir:** sahip kaydettiğinde istemci ekranda
  gördüğü takımların tamamını gönderir — okumada otomatik yerleştirilmiş
  birimler dahil; sahip onları görüp onaylamıştır, artık sabittir. Okumada
  `resolveTeams`'in düşürdüğü kayıtlı anahtarlar (bugünkü veride olmayan)
  böylece kayıttan da düşer; killmail verisi yalnızca büyüdüğü için bu
  pratikte olmaz (benim kararım). "Kaydedilmemiş değişiklik var" = ekrandaki
  takımlar sayfa yüklendiğinde gelen `teams`'ten farklı.
- **Okumada boş takım:** kayıtlı bir takımın bütün anahtarları bugünkü
  veride yoksa takım `[]` olarak döner ve boş kart olarak görünür; harfler
  kaymaz, liste ile rapor sayfası aynı harfleri gösterir (benim kararım).
  Efficiency ve sekmeler boş takımı sıfır değerli bir takım olarak işler.
- **Sahip olmayan izleyici:** bugünkü gibi takımları kendi ekranında
  oynatabilir (taşıma, takım ekleme dahil), kaydedemez. Ekranda bunun
  kaydedilmediği yazar.

## Bölme algoritması (`team-split.ts`)

N takıma genelleşir; **iki takımla sonuç bugünküyle birebir aynıdır**,
mevcut `team-split.spec.ts` değişmeden geçmelidir.

- Takım sayısı: `fixed` verilmişse onun uzunluğu, yoksa 2.
- **Yerleştirme:** sıra bugünkü gibi (`size` azalan, eşitlikte anahtar).
  Bir birim, `h(T)` (o takıma kenar ağırlıkları toplamı) **en küçük** olan
  takıma gider. En küçük `h` birden fazla takımda eşitse, bunlardan en
  küçük toplam `size`'a sahip olan; o da eşitse en düşük indeksli olan
  (boş takımın `size`'ı 0'dır). (İki takımda bu, bugünkü
  `d > 0 → B`, `d < 0 → A`, eşitlikte "A boşsa A, değilse küçük olan, eşitse
  A" kuralıyla aynı sonucu verir.)
- **İyileştirme:** en fazla 10 tur; sabit olmayan birim, kendi takımına
  düşmanlığı başka bir takıma düşmanlığından kesinlikle büyükse en düşük
  düşmanlıklı takıma geçer (eşitlikte en düşük indeks). Eşitlik asla
  taşımaz.
- Çıktı: takım başına anahtara göre sıralı dizi dizisi.

`backend/docs/battle-report/rules.md` aynı değişiklikle güncellenir.

## GraphQL

- `BattleReport.teams: [[String!]!]!` — `BattleReportTeams { a, b }`
  kalkar.
- `BattleReport.canEdit: Boolean!` — giriş yapmış karakter sahipse `true`.
- `BattleReport.creator: BattleReportCreator` — nullable;
  `{ characterId: Int!, name: String! }`, **`users` tablosundan**
  (`character_id`, `character_name`) okunur. Giriş yapan karakter
  `characters` tablosunda olmayabilir, `users`'ta mutlaka vardır; portre
  için ID yeterli. Sayfada "Hazırlayan" olarak gösterilir (benim kararım;
  raporlar artık anonim değil).
- Liste öğesi: `teamA`/`teamB` yerine `teams: [[BattleReportTeamUnit!]!]!`.
- Yeni mutation `updateBattleReportTeams(id: ID!, teams: [[String!]!]!): BattleReport!`.
  Girişsiz `UNAUTHENTICATED`, sahip değilse `FORBIDDEN`, rapor yoksa
  `NOT_FOUND`, kurallara uymayan takımlar `BAD_USER_INPUT`.

Branch henüz main'e girmediği için bu kırıcı şema değişiklikleri sorun
değil. İş mantığı ve doğrulama servis katmanında; resolver yalnızca çağırır.

## Önbellek

Ham veri önbelleği (`battle-report:raw:{rangesHash}`) takımları içermez,
etkilenmez. Liste önbelleği (`battle-report:list:{page}`) takımları içerir:
takım kaydı ilgili liste sayfalarını geçersiz kılmalı. `KEYS` taraması
kullanılmaz (CLAUDE.md'deki Redis uyarısı); yolu builder seçer — örneğin
raporun bulunduğu sayfayı hesaplayıp silmek ya da bilinen sayfa aralığını
silmek.

## Arayüz

- **Oluşturma sayfası:** girişsiz kullanıcıya formun yerine "Battle report
  oluşturmak için EVE ile giriş yap" ve giriş düğmesi. Killmail sayfasındaki
  "yeni BR" bağlantısı aynı kalır; girişten sonra kullanıcı oluşturma
  sayfasına döner.
- **Rapor sayfası, takım kartları:** 2 takım bugünkü gibi iki sütun; 3–4
  takımda geniş ekranda 3–4 sütun, dar ekranda alt alta. Her birim satırında
  tek ok yerine hedef takımı seçen küçük bir menü ("→ Team C" gibi).
  Kartların yanında "Takım ekle" (4 takımda gizli). Yeni takım, içine birim
  taşınana kadar boş görünür.
- **Kaydetme:** sahibe, kayıtlı takımlardan farklılık varsa "Takımları
  kaydet" ve "Geri al" görünür. Sahip olmayana bunların yerine
  "Değişiklikler kaydedilmez" notu.
- **Hazırlayan:** başlıkta oluşturan karakterin portresi ve adı (eski
  raporlarda gösterilmez).
- **Efficiency:** bir takımın "karşı taraf kaybı" = diğer tüm takımların
  ISK kaybı toplamı. Formül değişmez, yalnızca "karşı taraf" genelleşir.
- **Pilots, Ships, Timeline sekmeleri:** her takım için bir grup / sütun,
  2–4.
- **Liste satırı:** 2–4 takım yan yana; takım başına logo sınırı ve hull
  karoları bugünkü kurallarla.
- Tasarım kuralları: düz tasarım, `rounded-*` yok.

## Builder'a kalanlar

- Takım taşıma menüsünün tam görünümü ve dar ekran düzeni.
- Liste önbelleğinin nasıl geçersiz kılınacağı (KEYS olmadan).
- Girişten sonra oluşturma sayfasına geri dönüş mekanizması (mevcut auth
  akışına bakarak).
- `unit_ships` biçimi takımdan bağımsız, değişmez; listede takımlara
  dağıtımı yeni `teams` dizisine göre yapılır.
