# Battle Report — Pilots sekmesinde Losses / Damage sıralaması

Kısa tasarım; 2026-12-20'de sohbette onaylandı.

## Amaç

Pilots sekmesinde pilotları iki şekilde sıralayabilmek: en çok kaybeden
önde (bugünkü sıra) ya da en çok hasar veren önde. br.evetools'taki
Losses / Damage ayrımı.

## Kapsam

- Tek düğme, bütün takım sütunlarına birden uygulanır. Sütunlar yan yana
  okunduğu için takım başına ayrı sıra karşılaştırmayı bozar.
- Düğme tablist satırının sağında durur ve yalnızca Pilots sekmesi açıkken
  görünür. Sekmelerle aynı stil: `button button-secondary button-sm`,
  seçili olan `aria-pressed` ile accent kenarlıklı (sekme olmayan bir aç-kapa düğmesi).
- **Losses** (varsayılan): bugünkü `sortPilots` sırası, yani kaybedilen
  ISK, eşitlikte verilen hasar.
- **Damage**: verilen hasar, eşitlikte kill sayısı, sonra kaybedilen ISK.
- Seçim sayfanın state'inde tutulur; URL ya da localStorage'a yazılmaz.

## Kapsam dışı

- Backend değişikliği. Sıralama tamamen frontend'de, eldeki pilot verisiyle
  yapılır.
- Ships sekmesindeki düğmeler (ayrı iş).

## Uygulama

- `utils/battleReport.ts`: `sortPilots(pilots, by: 'losses' | 'damage' = 'losses')`.
- `PilotsTab`: `sortBy` prop'u alır ve `sortPilots`'a geçirir.
- `app/battle-reports/[id]/page.tsx`: state ve düğme çifti.
- Testler: `sortPilots` için iki sıra; `PilotsTab` ve sayfa için Damage
  seçildiğinde sıranın değiştiği.

## Değerlendirilen yaklaşımlar

1. **Tek global düğme** (seçilen): sütunlar aynı ölçüte göre sıralanır.
2. Takım başına düğme: sütunlar farklı sıralanabilir, karşılaştırma bozulur.
3. Seçimi URL'ye yazmak: paylaşılan linkte sıra korunur ama istenmedi.
