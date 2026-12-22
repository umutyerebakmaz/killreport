# Killmail tablolarında gün başına ISK destroyed ve ISK lost

**Tarih:** 2026-12-22

## Amaç

Killmail tablolarının gün başlığında, killmail sayısının yanında o gün yok
edilen toplam ISK sarı renkle (`text-isk`) görünsün:

```text
2026-12-22  (755 killmails)  101.99B
```

## Kararlar

- **Tutar:** `total_value` toplamı. Tablo satırları ve Battle Report'taki "ISK
  destroyed" da bu değeri kullanıyor; düşen loot dahildir.
- **Yazı:** Başlıkta yalnızca tutar durur; "ISK destroyed" ve "ISK lost"
  tooltip'te ve ekran okuyucu metnindedir.
- **Bakiye:** Liste tek bir varlığa aitse üçüncü bir tutar, destroyed − lost,
  gösterilir: artıda yeşil ve yukarı borsa oku, ekside kırmızı ve aşağı ok.
  Yalnızca kill ya da yalnızca kayıp olan günde tek rakam bakiyedir, sarı ya
  da kırmızı tutar ayrıca yazılmaz. Genel listelerde bakiye yoktur.
- **Kapsam:** Sayfadaki satırlar değil, filtreye uyan o günün tüm
  killmail'leri; yanındaki sayıyla aynı küme.
- **Kayıplar:** Filtre bir karakter, corporation, alliance veya faction
  içeriyorsa onun kayıpları ayrı ve kırmızı (`text-destroyed`) gösterilir:
  `5.00M`. Sarı tutar o zaman kayıpları içermez; ikisinin toplamı
  günün toplamıdır. Kural satır rengiyle aynı: kurban o varlıksa kayıptır.
  Filtrede birden çok varlık varsa en dar olanı geçerlidir.
- **Yer:** `KillmailsTable` kullanan her sayfa.
- **Canlı akış:** `/killmails` ilk sayfasında gelen her killmail sayacı 1,
  tutarı kendi `totalValue` değeri kadar artırır; ikisi aynı anda güncellenir.
- **Veri gelmeden önce:** Tutar gösterilmez. Sayfadaki 25 satırın toplamı günün
  toplamı gibi okunurdu.

## Yaklaşımlar

1. **`killmailsDateCounts` sorgusuna `iskDestroyed` alanı (seçilen).** Aynı
   tarama, tek istek. 584 bin killmail'de sorgu 67-89 ms'den 73-76 ms'ye geldi.
2. Tarayıcıda satırları toplamak: yalnızca sayfadaki 25 killmail'i sayar.
3. Ayrı bir sorgu: aynı taramayı ikinci kez yapar.

## Kapsam dışı

Yeni bir tablo veya migration.
