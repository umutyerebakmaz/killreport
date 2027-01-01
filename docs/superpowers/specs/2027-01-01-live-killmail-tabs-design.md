# Detay sayfalarında canlı killmail akışı — tasarım

**Tarih:** 2027-01-01
**Branch:** `feat/live-killmail-tabs`

## Amaç ve neden

Bir detay sayfasının Killmails sekmesinde bekleyen kullanıcı, o sayfayı
ilgilendiren yeni killmail'i sayfayı yenilemeden görsün. Davranış `/killmails`
sayfasındaki canlı akışla aynı olsun.

**Kapsam:** character, corporation, alliance, faction, region, constellation ve
solar system sayfaları.

**Kapsam dışı:**

- Filtre seçilmiş `/killmails` (gemi, değer, security vb.); akış orada bugünkü
  gibi kapalı kalır. Sonra aynı altyapıya eklenebilir.
- Sağdaki Top kartlarının canlı güncellenmesi.
- Worker'lar ve veritabanı; migration yok.

## Bugünkü durum

- `newKillmail` argüman almıyor, her killmail'i her aboneye gönderiyor
  (`backend/src/resolvers/killmail/subscriptions.ts`).
- Canlı akış mantığı `frontend/src/app/killmails/page.tsx` içinde; akış yalnız
  filtresiz ilk sayfada açık.
- Region, constellation ve system sayfaları ortak `KillmailsTab` bileşenini
  kullanıyor. Diğer dördü listeyi kendi `page.tsx`'inde çiziyor.
- `killmail_filters` satırı, killmail ile aynı transaction'da yazılıyor;
  `NEW_KILLMAIL` commit'ten sonra yayınlanıyor. Yani olay geldiğinde satır hazır.
- Toplu geçmiş aktarımları (zKillboard, `killmail_refs`) yayın yapmıyor, akışa
  düşmez.

## Yaklaşımlar

1. **Filtreyi sunucuda yapmak (seçilen).** Tarayıcıya yalnız ilgili killmail
   gider. Bedeli: abonelik başına bir eşleşme kontrolü.
2. **Tarayıcıda filtrelemek.** Her sekme bütün killmail'leri ve eşleşme için
   saldırgan listelerini alır; büyük savaşlarda ağır.
3. **Listeyi aralıklarla yeniden çekmek.** Basit, ama gecikmeli ve liste
   cache'ine takılır.

## Tasarım

### Şema (`Killmail.graphql`)

```graphql
input LiveKillmailScope {
  characterId: Int
  corporationId: Int
  allianceId: Int
  factionId: Int
  regionId: Int
  constellationId: Int
  systemId: Int
}

newKillmail(scope: LiveKillmailScope): Killmail!
```

`KillmailFilter` yeniden kullanılmaz: aboneliğin uygulamadığı alanları
(`shipTier`, `minValue` vb.) kabul edip sessizce yok saymış olurdu.

`scope` verilmezse ya da boşsa bugünkü davranış sürer. Birden fazla alan
verilirse hepsi sağlanmalı.

### Servis

`backend/src/services/killmail/live-killmail.service.ts`, düz fonksiyonlar.
Resolver yalnız bunu çağırır.

- **Eşleşme:** `filtersMaterialized` ile aynı kural. Character, corporation,
  alliance ve faction için kurban **ya da** saldırganlardan biri; konum için
  eşitlik.
- **Tek sorgu:** `killmail_filters` satırı killmail başına bir kez okunur ve o
  olayı işleyen bütün aboneler paylaşır. Bellekte sınırlı sayıda, kısa süre
  tutulur. Kapsamsız aboneler bu sorguyu hiç tetiklemez.
- **Hata:** satır yoksa ya da okunamazsa loglanır, killmail kapsamlı abonelere
  gönderilmez, abonelik kopmaz. Başarısız okuma saklanmaz.

### Frontend

**Ortak hook** `frontend/src/hooks/useLiveKillmails.ts`: `/killmails`
sayfasındaki tampon, satır animasyonu, günlük toplamlar ve toplam sayı artışı
buraya taşınır. Kapsamı, sayfa boyutunu ve akışın açık olup olmadığını alır.
`/killmails`, `KillmailsTab` ve dört varlık sayfası bunu kullanır.
`/killmails`'in görünür davranışı değişmez.

**Ne zaman açık:** Killmails sekmesi aktif ve 1. sayfadayken. Sekme, sayfa,
sayfa boyutu ya da varlık değişince tampon temizlenir.

**Günlük ISK:** kurban sayfanın varlığıysa değer `iskLost`'a, değilse
`iskDestroyed`'a eklenir; sunucudaki `lossOf` ile aynı kural. `addToDay` bunun
için genişler. Konum sayfalarında kayıp yoktur. Faction için abonelik belgesine
`victim.factionId` eklenir.

**Satır rengi:** abonelik bilerek `attackers` göndermiyor ve öyle kalır. Kapsamlı
akışta gelen killmail'de varlık kurban değilse mutlaka saldırgandır; bu yüzden
`attackers` alanı olmayan satır, varlık sayfasında yeşil çizilir. Faction
sayfasında satırlar bugün renksiz, öyle kalır.

**Boş liste:** hiç killmail'i olmayan bir sayfada ilk canlı killmail boş durumun
yerini alır.

## Bilinen sınır

Bağlantı koptuğunda ya da akış kapalıyken gelen killmail'ler sonradan
eklenmez; liste sorgusu yenilenince görünürler. `/killmails` bugün de böyle.

## Doğrulama

- **Servis testleri:** her kapsam alanı için eşleşen ve eşleşmeyen killmail,
  kurban ve saldırgan tarafı, boş kapsam, birden fazla alan, eksik satır,
  aynı olay için tek sorgu.
- **Frontend testleri:** hook'un tamponu ve temizlenmesi, `iskLost` ayrımı,
  `attackers`'sız satırın rengi; `/killmails` testleri geçmeye devam eder.
- **Tam set**, çünkü şema ve servis değişiyor; backend codegen önce.
- **Gözle kontrol** kullanıcıda: büyük bir alliance ya da yoğun bir region
  sayfasında bekleyip yeni killmail'in gelişini izlemek.
