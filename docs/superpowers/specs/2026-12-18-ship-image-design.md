# ShipImage — kısa tasarım

Tarih: 2026-12-18 · Branch: `refactor/ship-image`

## Amaç

Gemi görseli, tier köşesi (`ShipTierCorner`) ve tier rozeti (`ShipTierBadge`)
bugün dokuz yerde elle bir araya getiriliyor; her biri rozeti kendi boyutunda,
kimi köşesiz, kimi rozetsiz koyuyor. Tek bir `ShipImage` bileşeni bunları aynı
kuralla çizsin. Ayrıca verisi olmayan bir gemi bugün T1 kahverengisiyle
çiziliyor; bilinmeyen ile T1 ayrılsın.

## Kapsam

- Yeni `frontend/src/components/ShipImage/ShipImage.tsx`.
- `getShipTier` (`frontend/src/utils/shipTier.ts`) T1 ile bilinmeyeni ayırır.
- Sekiz kullanım yeri `ShipImage`'e geçer: `KillmailRow`,
  `KillmailSummaryCard`, `AttackerRow`, `TopShipsCard`, `IntelDscanPanel`,
  `IntelLocalPanel`, `ReportListRow`, BR `ShipIcon` (`ShipIcon` silinir,
  Pilots ve Ships sekmeleri doğrudan `ShipImage` kullanır).
- Branch'teki mevcut commit (faction köşe çizgisi rengi, kart rozetinin köşeye
  oturması) bu PR'ın parçası olarak kalır.

## Kapsam dışı

- **`KillmailCard`** (Most Valuable kartı): gemi render'ı kartın arka planı,
  köşe hover'da beliriyor, rozet `size-10`. Bir tile değil, kendi düzeninde
  kalır; yalnız yeni tier değerlerini kullanır.
- **Timeline grafiği** (canvas): yalnız `TIER_CORNER_VAR` haritası yeni tier
  değerlerine göre güncellenir.
- **Backend**: dokunulmaz. Dogma için C seçildi — types worker'a ek iş yok;
  yeni gemilerin tier'ı her EVE sürümünden sonra `yarn sde:meta-groups` ile
  gelir. O runbook adımı ve script'in Windows `/tmp` yolu ayrı bir PR'da.

## Yaklaşımlar (dogma için)

- A. Types worker dogma'yı da yazar — tek ESI isteği, ama
  `type_dogma_attributes` tablosuna iki worker yazar; "her worker tek tablo"
  kuralını bozar.
- B. Types worker yeni type ID'sini `esi_type_dogma_queue`'ya atar — kural
  korunur, ikinci ESI isteği.
- **C. Hiçbiri; SDE yeniden import'u runbook'a girer** — kullanıcı seçti.
  Kasım 2026'daki 18 gövde bu yolla düzeldi.

## Tasarım

**Tier.** `ShipTier` şu olur:
`'T1' | 'T2' | 'T3' | 'faction' | 'officer' | 'unknown'`.

- `metaGroupId` varsa: bugünkü harita; rozetsiz her grup (Tech I, Abyssal, …)
  `'T1'`.
- `metaGroupId` yok, dogma var: bugünkü fallback; sonuç yoksa `'T1'`.
- İkisi de yok, ya da type hiç yok: `'unknown'`.

Rozet yalnız T2, T3, faction ve officer için çizilir (bugünkü gibi).

**Köşe renkleri.** T1 bugünkü kahverengi (`amber-800`), T2/T3/faction kendi
token'ları, **unknown nötr gri** (`white/20` gibi, kahverengi değil).

**`ShipImage` API'si.**

```tsx
<ShipImage
  shipType={type} // { id, name, metaGroupId?, dogmaAttributes? } | null | undefined
  size={32} // px: 64, 40, 32, 24 …
  className="…" // sarmalayıcıya ek sınıf (hover opaklığı vb.)
  priority // isteğe bağlı, EveImage'e geçer
>
  {/* isteğe bağlı üst katman: ReportListRow'daki adet etiketi */}
</ShipImage>
```

- Sarmalayıcı `relative`, `size × size`, `bg-white/5`.
- Her zaman köşe çizer; tier rozeti varsa sol üstte, **görselin 3/8'i**
  boyutunda (64→24, 40→15, 32→12, 24→9 px; inline style ile, sınıf
  tablosu yok).
- `shipType` yoksa: aynı boyutta nötr tile, ortasında soru işareti
  (`AttackerRow` ve `IntelLocalPanel`'deki bugünkü boş hal).
- Link, tooltip, gap gibi şeyler çağıranda kalır.

## Görünürde değişenler

Tekdüzelik bunları getiriyor; sayfada bakılacak yerler:

- `AttackerRow`, `TopShipsCard`, `IntelLocalPanel`, `KillmailSummaryCard`:
  artık köşe çizgisi de var.
- `ReportListRow` (BR listesi): artık tier rozeti de var.
- Rozet boyutları 3/8 kuralına iner: `KillmailSummaryCard` 20→24 px,
  `AttackerRow`/`TopShipsCard`/`IntelLocalPanel` 16→12 px.
- `KillmailSummaryCard`'daki `border-amber-900/80` kalkar; köşe onun yerini
  alır.
- Verisi olmayan gemi kahverengi değil gri köşeyle çizilir.

## Doğrulama

- `shipTier.spec.ts`: T1 / unknown ayrımı, mevcut durumlar.
- `ShipImage.spec.tsx`: rozet boyutu 3/8, rozetsiz tier'lar, boş tile,
  children.
- Var olan spec'ler (ör. `ReportListRow.spec.tsx`, `ShipsTab`, `PilotsTab`)
  geçmeye devam eder.
- Tablo satırı: logic + `.tsx` yapısı → `yarn test`, `yarn workspace frontend
build`, `lint` sayısı main'le karşılaştırılır, `prettier --check`.

## Builder'a kalanlar

- Unknown gri tonunun tam değeri (token adı dahil).
- `IntelDscanPanel` ve `KillmailRow`'daki link/tooltip sarmalayıcılarının
  `ShipImage` etrafına nasıl oturacağı.
