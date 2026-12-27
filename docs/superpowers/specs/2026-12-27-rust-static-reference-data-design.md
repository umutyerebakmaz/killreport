# Rust statik veri 1: eşya ve dogma script'leri (tasarım)

Tarih: 2026-12-27 · Dal: `feat/rust-static-reference-data` · #315, tablo 4

## Amaç ve neden

Kullanıcı kararı: statik veri script'lerinin tamamı Rust'a geçsin, takip
#315 üzerinden yürüsün. 32 script iki PR'a bölündü. Bu belge birincisi:
eşya, dogma ve ırk/fraksiyon verisi, 14 script. Evren zinciri (region'dan
asteroid belt'e, 18 script) ikinci PR'ın ayrı tasarımıdır.

Önce bu grup, çünkü yerel veride eksikler burada (2026-12-27):

| Veri            | ESI   | Bizde | Eksik                                              |
| --------------- | ----- | ----- | -------------------------------------------------- |
| Item group      | 1.634 | 1.415 | 220; 7.467 eşyanın (176 grup) grubu tabloda yok    |
| Dogma attribute | 2.938 | 2.867 | 71; hepsi son yüklemeden (2026-09-02) sonra gelmiş |
| Dogma effect    | 3.515 | 3.417 | 98; aynı nedenle                                   |
| Category        | 48    | 48    | Yok                                                |

## Node'da bulunan hatalar

1. **Grup listesinin ikinci sayfası okunmuyor.** `/universe/groups/`
   `X-Pages: 2` dönüyor (1.000 + 634). `queue-item-groups.ts` yalnızca
   ilkini alıyor. Eksik 220 grubun 189'u ikinci sayfada.
2. **Yayında olmayan dogma kayıtları "yayında" yazılıyor.** ESI dogma
   uçlarında bu alanları yalnızca `true` iken gönderiyor: eksik 169 kaydın
   hiçbirinde `false` yok, alan ya `true` ya hiç yok. Node'daki
   `published ?? true` yüzünden yerel 6.284 dogma satırının tamamı
   `published = true`.
3. **Sıfır değerler boş yazılıyor.** `default_value || null` ve
   `effect_category || null`, 0'ı NULL yapıyor. Tabloda 0 olan tek satır
   yok; `loPower` (effect 11) kategorisi ESI'de 0, bizde NULL olur.
4. **Var olan satır güncellenmiyor.** Dogma worker'ları ve `type-dogma`
   tabloda bulduğunu atlıyor. CCP bir geminin değerini değiştirince bizde
   eskisi kalıyor.

## Kararlar

Kullanıcının onayladıkları (2026-12-27):

- Mevcut kalıp: script başına bir crate, aynı kuyruk, aynı mesajlar.
- Worker'lar hiçbir satırı atlamaz, var olanı ESI'nin değeriyle günceller.
  Bu, `queue:types` için 2026-11-16'da verilen "yalnızca eksikler" kararını
  değiştirmez; `types` bu PR'da yok.
- Rust, 2. ve 3. hatayı taşımaz: gelmeyen boolean `false`, 0 ise 0 yazılır.
  Görünen etkisi: GraphQL'de dogma `published`, `default_value` ve
  `effect_category` doğru değerleri döner. Frontend bu üçünü kullanmıyor.
- Node dosyaları sonra silinecek, ama silinene kadar doğru çalışır:
  yukarıdaki dört hata Node'da da düzeltilir.

## Yaklaşımlar

1. **Script başına bir crate (seçilen).** Taşınan 37 script'in kalıbı. Node
   ile yan yana çalışır, tek komutla geri dönülür. Bedeli: çok sayıda küçük,
   birbirine benzeyen crate.
2. **Tek genel crate.** Daha az kod; "her alana bir kuyruk, bir worker"
   düzenini bozar.
3. **CCP'nin SDE dosyasından toplu yükleme.** ESI'ye istek gitmez, ama bu
   taşıma değil yeni bir tasarım. Alan kapsamı da doğrulanmadı.

## Tasarım

### Kuyruk yayıncıları (`backend-rs/queues/`)

| Crate                    | ID kaynağı                                        | Kuyruk                           | `source`                 |
| ------------------------ | ------------------------------------------------- | -------------------------------- | ------------------------ |
| `queue-categories`       | `/universe/categories/`                           | `esi_category_info_queue`        | `queue-categories`       |
| `queue-item-groups`      | `/universe/groups/`, bütün sayfalar (`get_paged`) | `esi_item_group_info_queue`      | `queue-item-groups`      |
| `queue-missing-groups`   | `types`'ta geçip `item_groups`'ta olmayan gruplar | `esi_item_group_info_queue`      | `queueMissingGroups`     |
| `queue-dogma-attributes` | `/dogma/attributes/`                              | `esi_dogma_attribute_info_queue` | `queue-dogma-attributes` |
| `queue-dogma-effects`    | `/dogma/effects/`                                 | `esi_dogma_effect_info_queue`    | `queue-dogma-effects`    |
| `queue-type-dogma`       | `SELECT id FROM types ORDER BY id`                | `esi_type_dogma_queue`           | `queue-type-dogma`       |

- Hepsi `mq::publish_entities` kullanır; "queued" satırı ancak broker her
  mesajı onaylayınca yazılır. `queue-missing-groups` önceliği Node'daki
  gibi 5, ötekilerde öncelik yok.
- `queue-missing-groups` tek bir anti-join sorgusudur. Eksik yoksa
  RabbitMQ'ya bağlanmadan 0 ile çıkar.
- Bir sayfa ya da liste alınamazsa hiçbir şey basılmaz, çıkış kodu 1.

### Info worker'ları (`backend-rs/workers/`)

`worker-info-categories`, `worker-info-item-groups`,
`worker-info-dogma-attributes`, `worker-info-dogma-effects`. Her biri kendi
tablosunun tek yazarıdır ve `runner` üzerinde çalışır: ESI'den kaydı al,
`ON CONFLICT (id) DO UPDATE` ile yaz, `created` ya da `updated` bildir.
`updated_at` açıkça yazılır (veritabanı varsayılanı yok).

| Tablo              | Zorunlu alanlar       | Gelmezse `false`                                                     | Gelmezse NULL                                                                                    |
| ------------------ | --------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `categories`       | `name`                | `published`                                                          |                                                                                                  |
| `item_groups`      | `name`, `category_id` | `published`                                                          |                                                                                                  |
| `dogma_attributes` | `name`                | `published`, `stackable`, `high_is_good`                             | `display_name`, `description`, `unit_id`, `icon_id`, `default_value`                             |
| `dogma_effects`    | `name`                | `published`, `is_offensive`, `is_assistance`, `disallow_auto_repeat` | `display_name`, `description`, `effect_category`, `pre_expression`, `post_expression`, `icon_id` |

Boş metin (`""`) Node'daki gibi NULL yazılır.

### `worker-type-dogma`

Bir eşyanın `type_dogma_attributes` ve `type_dogma_effects` satırlarını
ESI'deki listeyle eşitler.

1. Eşya `types`'ta yoksa uyarı yazılır, ESI'ye gidilmez, `Unchanged`.
2. `GET /universe/types/{id}/`; yalnızca `dogma_attributes` ve
   `dogma_effects` okunur, gelmeyen liste boş sayılır.
3. Tek transaction içinde, iki tablo için ayrı ayrı: ESI'nin artık
   listelemediği satırlar silinir, kalanlar upsert edilir. Değeri aynı olan
   satıra dokunulmaz.
4. `dogma_attributes` / `dogma_effects` tablosunda olmayan ID'ler Node'daki
   gibi atlanır ve bir uyarı satırında listelenir.

Hiçbir satır değişmediyse `Unchanged`, değiştiyse `Updated`. Transaction önce eşyanın
`types` satırını kilitler; aynı eşya iki kez kuyruktaysa sırayla işlenir,
kilitlenme olmaz. Tekrarlanan ID bir kez yazılır. `type_id` taşımayan yanıt
hatadır, satırlar silinmez.
ESI hatasında hiçbir satır silinmez, çünkü silme başarılı yanıttan sonradır.

### Tek seferlik işler

`worker-races`, `worker-bloodlines`, `worker-factions`: listeyi al, tek
`UNNEST` ifadesiyle upsert et, çık. Node'dan iki fark: boş liste hatadır ve
yazma hatasında çıkış kodu 1 olur (Node hatayı loglayıp 0 ile çıkıyor).
Listede artık olmayan satırlar silinmez.

### Node düzeltmeleri

- `ItemGroupService.getItemGroupIds` bütün sayfaları okur.
- `worker-info-dogma-attributes` ve `-effects`: var olanı atlamaz,
  günceller; satırı kuran saf fonksiyonlar `services/dogma/` altındadır.
- `worker-type-dogma`: var olanı atlamaz. ESI dogma döndürmezse eski
  satırlar silinir. Silip yeniden yazan mevcut transaction kalır.

### Ortak

- 14 crate `killreport-rs` komut listesine, 14 `:rs` script'i
  `backend/package.json`'a eklenir. Node script'leri kalır.
- `runner`, `mq` ve `esi` değişmez.
- Zamanlayıcı eklenmez; bunlar elle çalıştırılan işlerdir.
- `backend/docs/workers/type-enrichment-workers.md` güncellenir: Rust
  komutları, "var olanı atlar" anlatımının Rust'ta geçersiz olduğu ve
  çalıştırma sırası.

**Çalıştırma sırası:** category → item group → dogma attribute ve effect →
type dogma. Son adım bilinmeyen dogma ID'lerini atladığı için en sonda.

## Test

- **ESI yanıtı:** gerçek örneklerle ayrıştırma. `published` yokken `false`,
  `default_value: 0` ve `effect_category: 0` yazılınca 0, `""` yazılınca NULL.
- **Veritabanı (`sqlx::test`):** yeni satır, güncelleme, `created_at`'in
  korunması.
- **`type-dogma`:** değişen değer, ESI'den kalkan attribute, bilinmeyen ID,
  aynı ID'nin iki kez gelmesi, hiç değişiklik olmaması, dogma'sı boşalan
  eşya, `types`'ta olmayan eşya, ESI hatasında satırların durması.
- **Kuyruklar:** iki sayfanın okunması, sayfa hatasında hiçbir şey
  basılmaması, `queue-missing-groups` sorgusu.
- **Node:** iki sayfanın okunması; dogma satırında gelmeyen `published`
  ve 0 değerler.

## Kabul

Kullanıcı Rust komutlarını yerelde sırayla çalıştırdıktan sonra:

- `item_groups` 1.634, `dogma_attributes` 2.938, `dogma_effects` 3.515 ya da
  fazlası; `types`'ta grubu olmayan eşya 0.
- `published = false` olan dogma satırları görünür.
- `type-dogma` ikinci çalıştırmada neredeyse tamamen `unchanged` bildirir.

`type-dogma` yaklaşık 54.000 istek atar: saniyede 50 istekle en az 18
dakika. ESI'nin kendi sınırı bunu uzatabilir.

## Hedef dışı

- `queue:types` ve `worker:info:types`: Rust sürümleri var, yalnızca eksik
  eşyaları ekler.
- systemd servislerinin Rust'a geçirilmesi ve Node dosyalarının silinmesi.
- Frontend.

## Bilinen sınır

`types`'a sonradan eklenen bir eşyanın dogma'sı, `queue:type-dogma`
yeniden çalışana kadar gelmez. Bugün de böyle.
