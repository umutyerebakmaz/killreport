# Killmail konteyner içerikleri — tasarım

Tarih: 2026-12-01 · Dal: `feat/killmail-container-items`

## Amaç ve neden

ESI bir killmail'de konteynerin içindekileri, o eşyanın kendi `items`
alanında iç içe verir. Bizim iki yazıcımız da (Rust
`backend-rs/crates/killmail-writer`, Node `backend/src/services/killmail-writer.ts`)
bu iç seviyeyi okumuyor (`killmail-writer/src/detail.rs:1-4`, `DetailItem`
struct'ında `items` alanı yok). Sonuç:

- killmail değeri eksik çıkıyor: konteyner sayılıyor, içi sayılmıyor;
- killmail sayfasında bu eşyalar hiç görünmüyor;
- zKillboard'dan gelen kullanıcılar toplamlarımızı zKillboard'unkiyle
  tutmaz görüyor.

Hedef, zKillboard'dan gelenlerin kusursuz bir geçmiş görmesi ve ISK
toplamlarının eşya satırlarıyla birebir tutması (bkz. kill-date prices
spec'i, aynı hedefin devamı).

## ESI'nin verdiği

Kaynak: `https://esi.evetech.net/meta/openapi.json`, 2026-12-01'de okundu,
şema `KillmailsKillmailIdKillmailHashGet`.

- `victim.items[]` elemanı: `flag`, `item_type_id`, `quantity_destroyed`,
  `quantity_dropped`, `singleton`, `items[]`.
- İç `items[]` elemanı aynı alanlara sahip ama **kendi `items` alanı yok**:
  iç içelik tam bir seviye.
- Gerçek örnek, killmail 19123869: kargodaki (flag 5) Medium Standard
  Container'ın içinde flag 0 ile 16 Navy Cap Booster 800.

İç içe eşya taşıyan iki tür üst eşya var (EVE-KILL'in 112 killmail'lik test
korpusundan):

1. **Kargodaki konteynerler** (flag 5). İçindekiler çoğunlukla flag 0.
2. **Hangardaki toplanmış gemiler** (Ship Hangar 90, Fleet Hangar 155).
   İçindekiler o geminin **kendi fit'i** ve gerçek slot flag'leri taşır
   (11–34, 87, 92–94). Örnek: killmail 49460219, Nyx'in hangarındaki Claw.

Silahtaki mermi bu mekanizma **değil**: ESI onu silahla aynı `flag`'e sahip
ayrı bir üst seviye eşya olarak verir; `helpers/fitting-helper.ts:17-18`
bunu flag'e bakarak eşleştirir ve değişmeden kalır.

Ölçüm (yerel veritabanı, 2026-12-01): 283.097 killmail'in ~1.736'sı (%0,6)
bir konteyner (grup 12, 340, 448, 649) ya da flag 90/155'te bir gemi
taşıyor.

## Başkaları nasıl yapıyor

|          | zKillboard                                                                                                                         | EVE-KILL (Shrike)                                                               |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Saklama  | Ham ESI killmail'i; okurken düzleştirir, içeriğe `inContainer = 1`, flag'ini konteynerinkiyle değiştirir (`classes/Kills.php:202`) | Düz tablo, `item_index` + `parent_index` (`migrations/00001_baseline.sql:1606`) |
| Değer    | İçerik dahil                                                                                                                       | İçerik dahil, her eşyanın kendi miktarıyla                                      |
| Gösterim | Konteynerin hemen altında "— " ile                                                                                                 | Konteynerin hemen altında girintili                                             |

EVE-KILL'in yaklaşımında bir tutarsızlık var: "üst eşya yok" bir yerde
NULL, başka yerlerde 0 kabul ediliyor, oysa 0 numaralı eşya gerçek bir eşya
ve çoğu zaman bir konteyner (`api/killmails.go:662`).

## Hedefler

1. Her killmail'in iç içe eşyaları `killmail_items`'a, konteynerine bağlı
   olarak yazılır; Rust ve Node yazıcısı aynı sonucu üretir.
2. İçerikler killmail değerine katılır.
3. Killmail sayfasında içerikler konteynerin (ya da hangardaki geminin)
   hemen altında, girintili listelenir.
4. Daha önce kaydedilmiş ~1.736 aday killmail ESI'den yeniden çekilip
   eşyaları ve değerleri düzeltilir.

## Hedef dışı

- Hangardaki bir geminin fit'ini ayrı bir fit tekerleği olarak çizmek.
  İçindekiler o geminin altında düz liste olarak görünür; flag'leri
  saklandığı için ileride çizilebilir.
- Ham ESI killmail JSON'unu saklamak.
- Onarım worker'ının Node sürümü (yeni iş, `worker-market-history` gibi
  yalnız Rust).
- İç içe eşyaları ayrı bir tabloya taşımak.

## Olmaması gerekenler (çalışsa bile başarısızlık sayılır)

- Hangardaki bir geminin modülleri ya da mermileri, kurbanın kendi fit
  slotlarında görünmesi.
- Bir eşyanın değerinin iki kez sayılması (konteyner ile içeriği ayrı
  eşyalardır; konteynerin kendi fiyatı yalnızca bir kez sayılır).
- Mevcut eşya satırlarının ya da killmail'lerin kaybolması (CLAUDE.md:
  "Never lose rows"). Onarım yalnızca yeniden çekilmiş ve ESI'den başarıyla
  okunmuş bir killmail'in eşyalarını değiştirir.

## Yaklaşımlar

1. **`parent_item_id` öz-referansı (seçilen).** `killmail_items`'a
   `parent_item_id BIGINT NULL REFERENCES killmail_items(id) ON DELETE CASCADE`.
   İlişkiyi veritabanı korur, sorgusu sade. Bedeli: önce üst eşya
   eklenip kimliği alınır, sonra içeriği; iç içelik tek seviye olduğu için
   her zaman tam iki adım.
2. **Sıra numarası (`item_index` + `parent_index`).** EVE-KILL'in yolu. Tek
   insert'te yazılır ama iki sütun gerekir ve ilişkiyi kod korur; EVE-KILL'in
   0/NULL hatası bu yaklaşımın tipik riski.
3. **İçerikleri konteyner satırına JSON olarak gömmek.** Elendi: tip bazlı
   sorgular (`queue-prices`, `queue-killmail-types`,
   `market_history_needs`, `kill_date_prices` çağrıları) içerikleri görmez.

Kullanıcı 1. yaklaşımı seçti (2026-12-01). Görünüm için de A'yı seçti:
içerik, konteynerin altında girintili.

## Tasarım

### Şema

- `killmail_items.parent_item_id BIGINT NULL`, `killmail_items(id)`'ye
  yabancı anahtar, `ON DELETE CASCADE`.
- `parent_item_id` üzerinde kısmi indeks (`WHERE parent_item_id IS NOT NULL`).
- Prisma modeli `KillmailItem`'e öz-ilişki eklenir.
- Migration, `backend/prisma/CLAUDE.md`'deki prosedürle yazılır
  (`migrate diff`, beş el yazısı tablonun `DROP`'larını ayıkla,
  `migrate deploy`). `database` ajanına verilir.
- Mevcut satırlar `parent_item_id = NULL` kalır, yani üst seviye; bu
  bugünkü anlamlarıyla aynı.

### Yazıcılar (Rust ve Node, aynı kurallar)

- `DetailItem` (Rust) ve Node'daki karşılığı, iç `items` listesini okur.
- Üst seviye eşyalar bugünkü gibi yazılır. İçeriği olan her üst eşyanın
  kimliği alınır ve içerikleri `parent_item_id` ile yazılır.
- Kimlik eşlemesi, `INSERT ... RETURNING` satır sırasına **güvenmez**
  (PostgreSQL bunu garanti etmez). Nasıl yapılacağı builder'a kalır;
  konteynerler nadir olduğu için içeriği olan her üst eşyayı tek tek
  `RETURNING id` ile eklemek kabul edilebilir.
- `item_type_id`'si null olan iç eşya, üst seviyedekiyle aynı şekilde
  atlanır ve sayılıp uyarı loglanır.
- Hepsi bugünkü kayıt transaction'ının içinde kalır.

Bu yazıcılardan geçen her yol otomatik düzelir: canlı akış (`worker-redisq`
ve Node karşılığı), `worker-killmail-detail`, zKillboard aktarımı
(gömülü killmail'ler ESI biçiminde, iç `items` dahil).

### Değer

- İçerik, diğer eşyalar gibi kill günü fiyatıyla (`kill_date_prices`) ve
  **kendi** `quantity_destroyed` / `quantity_dropped` değerleriyle
  `destroyed_value` / `dropped_value`'ya katılır. ESI bu miktarları her
  eşyaya ayrı verdiği için en doğrusu bu (EVE-KILL de böyle yapıyor;
  zKillboard konteynerin durumunu kullanıyor).
- Blueprint kopyası kuralı (0,01 ISK) içerik için de geçerli. Kapsül
  kuralı yalnızca kurbanın gövdesine uygulanır, değişmez.
- Değişecek yerler: Rust `crates/killmail-value`, Node
  `helpers/calculate-killmail-values.ts`, killmail sayfasının
  `services/killmail/unit-prices.service.ts` ve
  `resolvers/killmail/fields.ts`. Üçü aynı sonucu vermeye devam eder.
- `killmail_filters.total_value` ve `values_settled` bugünkü yoldan
  güncellenir.

### GraphQL ve sayfa

- `KillmailItem` ve `FittingModule`'e `contents: [FittingModule!]!` /
  `contents: [KillmailItem!]!` eklenir (adı builder'a kalır; içi boşsa `[]`).
- `Killmail.items` ve `organizeFitting` yalnızca üst seviye eşyalarla
  çalışır (`parent_item_id IS NULL`). Böylece hangardaki geminin slot
  flag'li içerikleri kurbanın fit'ine karışmaz.
- İçerikler bir DataLoader ile yüklenir (CLAUDE.md: ilişki izleyen her
  alan DataLoader kullanır; gruplayan loader `[]` döner).
- Sayfada kargo, Ship Hangar, Fleet Hangar ve diğer liste bölümlerinde
  içerikler kendi konteynerinin hemen altında, girintili bir satır olarak
  gösterilir; her satır bugünkü gibi düştü/yok oldu rengini ve birim
  fiyatını taşır. Görsel ayrıntı builder'a kalır; kontrolü kullanıcı yapar.

### Eski kayıtların onarımı

Yeni, yalnız Rust bir kuyruk + worker çifti, mevcut desende:

- `backend-rs/queues/queue-killmail-items` → `esi_killmail_items_queue` →
  `backend-rs/workers/worker-killmail-items` (`runner` üzerinde).
  `package.json`: `queue:killmail-items:rs`, `worker:killmail-items:rs`.
  Kuyruk adı `queue-names.ts`'e ve `ensureAllQueuesExist`'e eklenir,
  `x-max-priority: 10` ile.
- **Kuyruk (zenginleştirme türü):** iç içe eşya taşıyabilecek bir üst eşyası
  olan ve henüz hiç içerik satırı olmayan killmail'leri yayınlar. Aday
  türlerin listesi (konteyner grupları, flag 90/155'teki gemiler ve başka
  ne varsa) builder tarafından gerçek veriye karşı doğrulanır. İçi boş
  konteyneri olan killmail her çalıştırmada yeniden kuyruğa girer; bu
  kabul edildi (az sayıda, el ile çalıştırılan bir iş).
- **Worker:** killmail'i `killmail_hash` ile `esiClient` üzerinden çeker;
  tek transaction'da o killmail'in `killmail_items` satırlarını siler,
  yazıcının eşya yazma fonksiyonuyla yeniden yazar, değerleri
  `killmail-value` ile yeniden hesaplar ve `killmails` ile
  `killmail_filters`'ı günceller. Kurban, saldırganlar ve leaderboard
  tablolarına dokunmaz (eşyalardan etkilenmezler).
- ESI 404/422 dönerse killmail'e dokunulmaz, uyarı loglanır.
- Önbellek temizlenmez: değişen değerler Redis ve yanıt önbelleğinde
  TTL'leri dolunca (en fazla birkaç saat) görünür. `worker-backfill-values`
  da değerleri böyle değiştiriyor; worker'a Redis bağımlılığı ve
  `KEYS` taramalı bir temizleme eklemek bu işe değmez. (Benim kararım.)
- Runbook: `backend/docs/workers/` altına kısa bir sayfa; fiyat kılavuzu
  (`backend/docs/guides/{en,tr}/prices.md`) değerin içerikleri de
  kapsadığını söyleyecek şekilde güncellenir.

### Testler

- Rust: iç içe killmail fixture'ı (killmail 19123869 biçiminde) ile yazıcı,
  değer ve onarım worker'ı; hangar gemisi fixture'ı ile "kurbanın fit'ine
  karışmaz".
- Node: yazıcı ve `organizeFitting` için aynı iki durum; Rust ile aynı
  fixture'lar.
- Rust ve Node eşliği, repodaki mevcut gelenekle sağlanır: Node spec'i aynı
  fixture'ı kullanır, aynı satırları bekler ve yorumla Rust testine işaret
  eder (`services/zkillboard/page.spec.ts:7` gibi). İki runtime'ı aynı
  veritabanında çalıştıran yeni bir test altyapısı kurulmaz. (Benim
  kararım.)

## Builder'a kalanlar

- Kimlik eşlemesinin tam SQL'i.
- GraphQL alan adı (`contents` önerisi) ve sayfadaki girintinin görünümü.
- Aday türlerin kesin listesi ve kuyruğun SQL'i.
- `worker-killmail-items`'ın prefetch değeri (runner kuralı varsayılan).
