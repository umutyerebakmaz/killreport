# Battle Report listesi ve menü bağlantısı — tasarım

Tarih: 2026-12-11. Ana tasarım:
[2026-12-10-battle-report-design.md](2026-12-10-battle-report-design.md).

## Amaç

Battle Report'a bugün yalnızca killmail sayfasındaki düğmeden ulaşılıyor.
Menüden doğrudan bir bağlantı ve kaydedilmiş raporları gösteren bir
`/battle-reports` sayfası isteniyor: hem yeni rapor oluşturmak hem de
başkalarının oluşturduklarına göz atmak kolaylaşsın. Referans
br.evetools.org'un "recent BRs" listesi; görünümü kopyalanmaz, sitenin kendi
tasarım dili kullanılır.

## Hedefler

- `/battle-reports`: en yeni rapor en üstte, sayfa başına 25 satır, altta
  sayfa numaraları. Satıra tıklamak raporu açar. Sayfa başında
  "New battle report" düğmesi `/battle-reports/new`'e gider.
- Satır: sistem adları, UTC tarih ve saat aralığı ile süre, iki takımın
  alliance/corp logoları (taraf başına en fazla 4, fazlası `+N`), pilot
  sayısı, kill sayısı, toplam ISK.
- Menü: tek başına duran INTEL bağlantısı "TOOLS" menüsüne dönüşür; içinde
  Intel ve Battle Reports. Footer'a Battle Reports bağlantısı.

## Hedef dışı

Arama, filtre, raporu oluşturan kişi (raporlar anonim oluşturulur, kimin
oluşturduğu kaydedilmez).

## Yaklaşımlar

- **A. Yalnızca kayıttan okunanlar** (sistemler, zaman, takım adları): ucuz,
  migration yok; kill, pilot ve ISK görünmez.
- **B. A + kill, pilot, ISK, oluşturulurken kaydedilir** — **seçilen.**
  Listeyi bilgi verici yapan ISK ve kill sayısı. Satır başına okuma anında
  hesap (20 satır = 20 ağır sorgu) dışlandı.

## Veri

`battle_reports`'a üç nullable kolon: `kills INTEGER`, `pilots INTEGER`,
`isk_destroyed DOUBLE PRECISION`. Yalnızca `ADD COLUMN`; satır silinmez.
`backend/prisma/CLAUDE.md` prosedürüyle (diff → elle temizlenmiş SQL →
`migrate deploy`), satır sayıları öncesi ve sonrası kaydedilerek.

- **Oluşturma:** `createBattleReport` zaten ham veriyi hesaplıyor; üç değer
  aynı veriden yazılır.
- **Güncel tutma:** `battleReport(id)` her okumada ham veriyi zaten
  yüklüyor; değerler kayıttakinden farklıysa üç kolon güncellenir (aynıysa
  yazma yok). Sonradan gelen killmail'ler, rapor bir kez açıldığında listeye
  yansır.
- **Eski satırlar:** migration'dan önceki raporlarda değerler `null`; liste
  "—" gösterir, ilk açılışta dolar.
- Tanımlar rapor sayfasıyla aynı: kill = kill kümesindeki killmail sayısı,
  pilot = rapor sayfasının pilot sayısı (karakter başına bir), ISK = kill
  kümesinin toplam değeri.

## Backend

- Service: `listBattleReports(page)` — `redis.get` → sorgu → `redis.setex`,
  anahtar `battle-report:list:{page}`, TTL 60 s (yeni raporlar bir dakika
  içinde görünür). Sorgu yalnızca `battle_reports`'u okur; killmail'lere
  dokunmaz. `ORDER BY created_at DESC, id`, `LIMIT 25 OFFSET`.
- GraphQL: `Query.battleReports(page: Int): BattleReportList!` — `items` ve
  sayfalama bilgisi (sitedeki mevcut liste sorgularının biçimiyle aynı).
  Satır tipi: `id`, `createdAt`, `start`, `end` (tüm aralıkların en erken
  başlangıcı ve en geç bitişi), `systems: [SolarSystem!]!`, `teamA`,
  `teamB` (birim listeleri: tür + id, alliance/corp/character çözümü
  DataLoader ile), `kills`, `pilots`, `iskDestroyed` (nullable).
- Takım birimleri kayıtlı `teams` JSON'undan okunur; sıralama kayıttaki
  sıra. Logo kısaltması (`+N`) frontend'in işi.
- `page` 1'den küçükse 1; sayfa boyutu sabit 25.

## Frontend

- `/battle-reports/page.tsx`: liste, boş durumda "No battle reports yet" ve
  oluşturma düğmesi. Sayfalama sitedeki mevcut bileşenle, `?page=` URL'de.
- Satır bileşeni `components/BattleReport/` altında, yalnızca sunum.
- Saatler UTC, mevcut `battleReport` yardımcılarıyla biçimlenir.
- `navItems.ts`: INTEL → `TOOLS` grubu (`match: ['/intel',
'/battle-reports']`), öğeler INTEL ve BATTLE REPORTS. `navItems.spec.ts`
  güncellenir.

## Builder'a kalanlar

Satırın tam yerleşimi ve dar ekranda nasıl kırılacağı; açıklama metinleri.
