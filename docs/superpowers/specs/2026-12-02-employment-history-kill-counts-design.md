# Employment History: şirket başına kill ve loss sayıları — kısa tasarım

## Amaç

Karakter detay sayfasındaki Employment History sekmesinde her şirket satırı,
karakterin **o dönemde** o şirketteyken kaç kill'e katıldığını ve kaç kez
öldüğünü göstersin.

## Kapsam

- Hedef: satır başına iki sayı, `kills` ve `losses`.
- Kapsam dışı: ISK değeri, final blow sayısı, şirkete tıklayınca filtreli
  killmail listesi.

## Yaklaşımlar

- **A) Döneme göre (seçilen):** killmail'in `corporation_id`'si satırın
  şirketi olmalı ve `killmail_time` satırın `[startDate, endDate)` aralığına
  düşmeli. Aynı şirkete iki kez girilmişse her satır yalnızca kendi dönemini
  sayar.
- **B) Yalnızca şirkete göre:** daha basit, ama aynı şirketin iki satırında aynı
  toplam tekrarlanır. Bu yüzden reddedildi.

## Tasarım

- **Sayım kuralı:** kill, karakterin `attackers` içinde yer aldığı killmail'dir
  (zKillboard mantığı, final blow şartı yok). Loss, karakterin `victims` içinde
  olduğu killmail'dir. İkisi de `DISTINCT killmail_id` ile sayılır. Başlangıç
  dahil, bitiş hariç; güncel şirkette bitiş yoktur.
- **Şema:** `CharacterCorporationHistory` tipine
  `killLossTotals: KillLossTotals!` eklenir. `KillLossTotals { kills, losses }`
  tipi zaten var (`schemas/KillLossTotals.graphql`) ve
  `characterKillLossTotals`, `corporationKillLossTotals` ve
  `allianceKillLossTotals` da bu tipi döndürüyor. Satır tipine iki düz alan
  eklemek yerine mevcut tip yeniden kullanılır.
- **Field resolver ve DataLoader:** `killLossTotals` bir field resolver'dır ve
  yalnızca istemci bu alanı istediğinde hesaplanır. Bunun için ESI geçmişini
  okuyan sorguya maliyet eklenmez. Resolver,
  `context.loaders.corporationHistoryKillLossTotals.load(characterId)` çağırır.
  DataLoader bir istekteki bütün satırları karakter başına tek bir çağrıda
  birleştirir, böylece N+1 oluşmaz. Gelen `Map` içinden kendi `recordId`'sini
  alır; kaydı bulunmayan satır `{ kills: 0, losses: 0 }` olur. Bunun için
  servisin döndürdüğü satıra `characterId` eklenir. Bu alan şemada görünmez,
  yalnızca parent'ta taşınır.
- **Servis:** `character-corporation-history.service.ts` içine yeni bir düz
  fonksiyon eklenir: `getCorporationHistoryKillLossTotals(characterId)`. Bu
  fonksiyon `recordId → { kills, losses }` döndürür. Karakter başına tek bir
  `$queryRaw` çalışır: dönemler `LEAD(start_date)` ile kurulur, bunlar
  `attackers`/`victims` ve `killmails` ile birleştirilir ve `record_id`'ye göre
  gruplanır. `::BIGINT` değerler `Number()`'a çevrilir. DataLoader
  `dataloaders.ts` içinde bu servisi çağırır (`killmail-location.service`
  örneğindeki gibi).
- **Önbellek:** sayıların kendi anahtarı olur:
  `character:corporation-history-kill-loss:{characterId}`, TTL 300 saniye
  (canlı veri). Geçmişin önbelleği değişmez ve 7200 saniye olarak kalır. Böylece
  sık değişen sayılar ile seyrek değişen geçmiş birbirinin süresini bozmaz.
- **Frontend:** `CharacterCorporationHistory.graphql` dokümanı
  `killLossTotals { kills losses }` alanını ister. `EmploymentHistoryList` satırının sağında iki sayı gösterir: kill
  yeşil, loss kırmızı.

```text
[logo] Kenshin. [300M]                                  12 Kills   3 Losses
       2022.09.18 09:56 to 2026.01.17 18:13 (1217 Days)
```

- **Test:** servis spec'ine dönem sınırı (aynı şirkete iki giriş) ve boş sayı
  durumları; resolver için kaydı olmayan satırın `0/0` dönmesi; bileşen
  spec'ine iki sayının görünmesi.

## Uygulayıcıya kalanlar

- Sorgunun tam SQL biçimi (CTE veya LATERAL) ve sayıların tam yerleşimi ile
  renk sınıfları.

## Ek: ISK efficiency (2026-12-02)

- Satır `12 Kills   3 Losses` olarak kalır. Üzerine gelince açılan tooltip,
  ISK efficiency'yi gösterir: başlıkta yüzde, altında iki parçalı bir çubuk,
  en altta `12.40B destroyed` ve `1.80B lost` değerleri. Dönemde hiç ISK yoksa
  (0 ve 0) tooltip açılmaz.
- Sayıya göre oran gösterilmez. Sayılar zaten satırda görünüyor; ikinci bir
  oran, hangisinin esas olduğunu belirsizleştirir.
- GraphQL'e yeni bir nullable alan eklenir:
  `CharacterCorporationHistory.iskTotals: IskTotals`, tipi
  `IskTotals { iskDestroyed: Float!, iskLost: Float! }`. Paylaşılan
  `KillLossTotals` tipine dokunulmaz, çünkü onu başka üç sorgu da döndürüyor.
- Bir kill'in değeri saldıran sayısına bölünmez (zKillboard kuralı). Değeri
  henüz kesinleşmemiş killmail'ler bugünkü fiyatla sayılır.
- Kill, loss ve ISK aynı SQL'den, aynı önbellek kaydından
  (`character:corporation-history-stint-stats:{id}`, 300 saniye) ve aynı
  DataLoader çağrısından gelir. CTE'ler `MATERIALIZED` olarak tanımlanır.
- Kaybedilen ISK için `destroyed-fill` (#b50000) rengi kullanılır. Sitenin
  normal kırmızısı (`danger`), yeşilin yanında döteranopide ayırt edilemiyor
  (ΔE 4.2); `destroyed-fill` rahatça ayırt ediliyor (ΔE 19.7).
