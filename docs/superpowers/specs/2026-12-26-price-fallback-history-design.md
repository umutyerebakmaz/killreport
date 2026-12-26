# Kesinleşmemiş kill'lerin geçici fiyatı: tasarım

Tarih: 2026-12-26 · Dal: `feat/price-fallback-history`

## Amaç ve neden

Bir killmail'in fiyatı, gereken piyasa günleri yüklenene kadar geçicidir ve
bugün doğrudan `market_prices.sell` değerinden gelir. Bu değer tek bir uçuk
satış emriyle bozulabiliyor: 140513660 numaralı Porpoise kaybı ~210M yerine
178B göründü, çünkü Shining Loparite'ın tek satış emri 34M, alış emri 6.368
ISK idi. Elimizde o eşyanın gerçek işlem ortalaması olsa bile bakılmıyor.

2026-12-26 yerel veritabanında 139.518 kill kesinleşmemiş durumda.

## Ölçüm

10 Aralık'ın kesin fiyatı bilinen ~8.300 eşyası; geçmiş olarak yalnızca
6 Aralık ve öncesi kullanıldı (canlı kill'in gerçek durumu):

|                                    | `market_prices.sell` | Yüklü geçmiş  |
| ---------------------------------- | -------------------- | ------------- |
| Kesin fiyatın 0,67–1,5 katı içinde | 4.758 / 8.383        | 7.247 / 8.280 |
| 3 kattan fazla şişik               | 1.443                | 380           |
| 10 kattan fazla şişik              | 800                  | 196           |

Yerel satış fiyatları 19 Kasım'dan kalma olduğu için `sell` sütunu biraz
dezavantajlı.

## Kural

`kill_date_prices` içinde, kesin kural sonuç vermediğinde sırayla:

1. `[D-30, D]` penceresinin yüklü günlerinde değer varsa `min(son, medyan)`:
   kesin kuralın aynısı, eksik günlerle.
2. Yoksa `[D-365, D-31]` aralığındaki en yeni ortalama.
3. Yoksa `market_prices.sell`.
4. O da yoksa 0.

`settled` hesabı değişmez: bu dört yol da `settled = false` döner ve günlük
iş kill'i sonradan kesin fiyatla yeniden hesaplar. Kesin fiyatlar aynı kalır.

## Yaklaşımlar

1. **Önce yüklü geçmiş (seçilen).** Yukarıdaki kural.
2. **`sell`'i alış fiyatının 100 katıyla sınırlamak.** 893 uçuk fiyatın
   360'ını yakalıyor, doğru olan 1.801 fiyatı da kesiyor.
3. **`sell`'i hiç kullanmamak.** Oyuna yeni gelen eşyalar geçmişleri
   oluşana kadar 0 ISK görünür.

## Yapılacaklar

- Yeni migration: `CREATE OR REPLACE FUNCTION kill_date_prices`. Tablo ve
  satır değişmez; eski migration dosyası olduğu gibi kalır. Uygulama
  `backend/prisma/CLAUDE.md` prosedürüyle, `migrate deploy` ile.
- Fonksiyonu eski migration'dan yükleyen Rust testleri yeni dosyaya geçer.
- `kill_date_prices.rs` testleri: `incomplete_window_falls_back_to_sell` ve
  `lookback_gap_is_unsettled` artık geçmiş fiyatını bekler. Yeni testler:
  kısmi pencerede uçuk son gün, hiç geçmiş yokken `sell`, kesin fiyatın
  değişmemesi.
- "Geçici değer = `market_prices.sell`" diyen yorumlar ve belgeler:
  `killmail-value/src/lib.rs`, `backend/docs/guides/{en,tr}/prices.md`,
  `backend/docs/workers/market-history.md`, `CLAUDE.md` (Kill-date prices).
- Rust ve Node kodunda mantık değişmez; hepsi aynı fonksiyonu çağırıyor.

## Mevcut kill'ler

Kayıtlı değerler kendiliğinden değişmez. Migration'dan sonra bir kez
`yarn prices:kill-date:rs` çalıştırılır (`worker:market-history:rs` ve
`worker:backfill-values:rs` açıkken): eksik günleri yükler ve kesinleşmemiş
kill'leri yeniden hesaplar. Elle ve kullanıcı tarafından.

## Hedef dışı

- Kesin kuralda ince piyasa koruması (bir günlük uçuk işlem ortalaması).
  Geçici fiyatta da birkaç eşyada kalmaya devam eder.
- 90 günlük killmail detay cache'inin güncellenen değerleri geç göstermesi:
  bundan hemen sonra ayrı iş.
- `Type.jitaPrice` ve fiyat worker'ları.
