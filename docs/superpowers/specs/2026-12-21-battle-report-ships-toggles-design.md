# Battle Report — Ships sekmesinde Types / Groups ve Lost / Dmg

Kısa tasarım; 2026-12-21'de sohbette onaylandı.

## Amaç

Ships sekmesinde filoyu iki eksende okuyabilmek: gemi tipi ya da gemi grubu
(Cruiser, Battleship…) başına, ve kayıplar ya da verilen hasar üzerinden.
br.evetools'taki types/groups ve lost/dmg ayrımları; görünüm bizim
tasarımımız, onlarınki kopyalanmaz.

## Kapsam

- İki düğme çifti, tablist satırının sağında, yalnızca Ships sekmesi
  açıkken. Pilots'taki sıralama düğmesiyle aynı yerleşim ve stil:
  `role="group"` içinde `button button-secondary button-sm`, seçili olan
  `aria-pressed`. Etiketler: `Types` / `Groups` ve `Lost` / `Dmg`.
  Grupların `aria-label`'ı: `Group ships` ve `Ship figures`.
- Seçim bütün takım sütunlarına birden uygulanır, sayfanın state'inde
  tutulur; URL ya da localStorage'a yazılmaz.

### Types / Groups

- **Types** (varsayılan): bugünkü satırlar, gemi tipi başına bir satır.
- **Groups**: gemi grubu başına bir satır. Satırın adı grubun adı; resmi
  gruptaki en çok uçulan gemi (eşitlikte `shipsByTeam` sırasındaki ilk).
  Alt satırda grup adı yerine grubun kaç farklı tip içerdiği yazılır:
  `3 types` (tek tipse `1 type`). Involved, Lost, Loss value ve hasar
  gruptaki tiplerin toplamı.

### Lost / Dmg

- **Lost** (varsayılan): sütunlar Involved, Lost, Loss value. Sıra bugünkü:
  pilot sayısı, eşitlikte kaybedilen ISK.
- **Dmg**: sütunlar Involved, Damage, `%` (o takımın Ships tablosundaki
  toplam hasarın payı, tam sayıya yuvarlanmış). Sıra: hasar, eşitlikte
  pilot sayısı. Hasar `formatDamage` ile yazılır; sıfır hasar `-`.

## Hasar nereden gelir

Backend ve sorgu değişmez. `report.ships` satırlarında hasar yok, ama
`report.pilots[].ships[]` her pilotun her gemisi için `damageDealt` taşıyor.
Takım × gemi tipi başına hasar, pilotun `unitKey`'i üzerinden `byTeam` ile
takıma ayrılıp `shipType.id`'ye göre toplanır ve aynı tipin `ShipRow`'una
eklenir.

Bilinen sınırlar (spec'e yazılı kabul):

- Karakteri olmayan saldırganların (yapılar, pilotsuz corp'lar) hasarı pilot
  listesinde yok; Ships'teki toplam takım kartındaki hasardan düşük
  çıkabilir. `%` bu yüzden takım kartına değil, tablonun kendi toplamına
  göredir (benim kararım: sütun 100'e toplanır, kartla çelişen bir payda
  göstermez).
- Gemisi bilinmeyen pilot gemileri ve `report.ships`'te satırı olmayan bir
  tipe düşen hasar gösterilmez; Ships zaten gemisi bilinmeyen satırı
  atıyor.

## Uygulama

- `utils/battleReport.ts`, saf fonksiyonlar:
  - `ShipRow`'a `damage: number` alanı; `shipsByTeam` pilotları da alır
    (ya da ayrı bir `withShipDamage(rows, pilots, teams)` adımı — plan
    belirler) ve hasarı doldurur.
  - `groupShipRows(rows)`: tip satırlarını `shipType.group.id`'ye göre
    toplar; grubu olmayan tip kendi satırında kalır.
  - `sortShipRows(rows, by: 'lost' | 'damage')`.
- `ShipsTab`: `figures: 'lost' | 'damage'` ve gruplanmış satırları
  gösterebilecek şekilde başlık/alt satır prop'ları.
- `app/battle-reports/[id]/page.tsx`: iki state ve iki düğme çifti.
- Testler: hasarın tip ve takım başına toplanması, gruplama toplamları ve
  resim seçimi, iki sıralama, `ShipsTab`'ın iki sütun düzeni, sayfada
  düğmelerin yalnızca Ships açıkken görünüp satırları değiştirmesi.

## Kapsam dışı

- Backend ve GraphQL değişikliği.
- Karaktersiz saldırganların hasarını Ships'e katmak (backend ister).
- Takım başına ayrı düğmeler.

## Değerlendirilen yaklaşımlar

1. **Hasarı frontend'de pilot gemilerinden toplamak** (seçilen): değişiklik
   yok, veri zaten sayfada; bedeli karaktersiz hasarın eksik kalması.
2. `report.ships`'e backend'de `damageDealt` eklemek: toplam tam olur ama
   resolver, SQL ve codegen ister; fark küçük.
3. Dmg modunda Lost sütunlarını da yerinde tutmak: tek bakışta her şey,
   ama satır dar sütunlarda kalabalıklaşır; mod ayrımının anlamı kalmaz.
