# Intel rozetleri: 90 gün ve yeni rozetler: tasarım

Tarih: 2026-12-26 · Dal: `feat/intel-flags-90-days`

## Amaç ve neden

Rozetler bir pilotun savaşa ne getirebileceğini söyler. 30 günlük pencere,
ara veren ya da özel gemisini seyrek çıkaran pilotu kaçırıyor. Ayrıca kendi
corp'una saldıranlar, highsec gankçıları ve super/titan pilotları bugün
ayırt edilmiyor.

## Kararlar

Kullanıcı kararı: pencere uzayabilir, yeni rozetler eklenebilir. Pencerenin
90 gün olması, rozet listesi ve kurallar benim önerim.

- Bütün rozetler **90 günlük** pencereyi kullanır.
- Kill, loss, ISK, solo oranı, son aktivite ve en çok uçulan gemiler
  **30 günde kalır**. Alan adları (`kills30d` …) değişmez.

| Rozet    | Kural (son 90 gün)                                                                                                                 | Sayı ne sayar  |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| `AWOX`   | Kendi corp'undan başka bir pilotun gemisine son vuruşu yapmış. NPC corp'lar (ID < 2.000.000), kapsül, shuttle ve corvette sayılmaz | Böyle kill'ler |
| `GANKER` | Highsec'te (güvenlik ≥ 0,45), saldırganları arasında CONCORD (corp 1000125) olan bir gemi kaybetmiş                                | Böyle kayıplar |
| `SUPER`  | Supercarrier (grup 659) ile görülmüş                                                                                               | Görülme sayısı |
| `TITAN`  | Titan (grup 30) ile görülmüş                                                                                                       | Görülme sayısı |

- `CAPITAL` artık supercarrier ve titanı saymaz. Pilot ayrıca dread
  uçmuşsa iki rozeti birden taşır.
- D-scan'in capital sayımı değişmez: rozet için ayrı bir grup listesi
  kullanılır, `CAPITAL_GROUP_IDS` aynı kalır.

## Ölçüm (yerel veritabanı, son 90 gün)

- `AWOX`: sohbette önerilen geniş kural (aynı corp'tan herhangi bir
  saldırgan) 10.376 pilotu işaretliyordu; 26.311 kill'in yarısı kapsül,
  shuttle ve corvette idi. Son vuruş şartı ve bu gemilerin elenmesiyle
  7.599 kill, 2.959 pilot kalıyor. İnceleme, bunların yaklaşık %30'unun
  gemi değil deployable olduğunu gösterdi; kurbanın gemi (kategori 6) olması
  şartıyla 5.375 kill, 2.444 pilot.
- `GANKER`: 14.464 kayıp, 1.804 pilot.
- Hız: en aktif 187 pilot için, iki yeni kural dahil deneme sorgusu
  30 günde 438 ms, 90 günde 499 ms. Biten sorgu ~800 ms, eskisi ~520 ms.

## Yaklaşımlar

1. **Tek sorgu, 90 günlük tarama (seçilen).** `events` 90 günü okur; 30
   günlük istatistikler `FILTER` ile ayrılır. Bugünkü yapının devamı.
2. **Rozetler için ayrı sorgu.** Okuması kolay, ama aynı satırları iki kez
   tarar.
3. **Rozetleri killmail yazılırken biriktiren tablo.** En hızlı okuma; bu
   hızda gereksiz ve yeni bir yazma yolu demek.

## Yapılacaklar

- `services/intel/constants.ts`: `INTEL_FLAG_WINDOW_DAYS = 90`, yeni ID'ler.
- `intel-pilot-stats.service.ts`: pencere ayrımı, dört yeni sayaç; 30
  günlük alanların değişmediğini gösteren testler.
- `types.ts`, `Intel.graphql` (`IntelPilotFlag`, açıklamalar), iki codegen.
- `PilotFlagBadges.tsx`: renk, kısa açıklama, "90 days". Sıralama yine
  alfabetik. Renkler (benim kararım): `TITAN` dolu kırmızı, `SUPER` kırmızı
  çerçeve, `AWOX` sarı, `GANKER` mor.
- Killmail sayfasındaki kurban rozetleri aynı servisten geldiği için
  kendiliğinden güncellenir.
- `backend/docs/intel/pilot-flags.md` kodla birlikte güncellenir.

## Bilinen sınırlar

- `AWOX` niyeti bilemez: corp içi düello ya da test de sayılır.
- `GANKER` yanlışlıkla CONCORD'a gemi kaybedeni de işaretler; ipucundaki
  sayı bunu ayırt etmeye yardım eder.
- Daha önce paylaşılmış raporlar donmuştur: eski rozetleriyle kalır, ama
  ipuçlarında "90 days" yazar. En uzun ömür bir hafta olduğu için kabul
  edildi.

## Hedef dışı

- `BAIT`: killmail'den güvenilir bir kural çıkmıyor.
- `ROOKIE` ve FC puan seviyeleri.
- `intelReport` cache'ini açmak: Intel geliştirmesi bitince.
