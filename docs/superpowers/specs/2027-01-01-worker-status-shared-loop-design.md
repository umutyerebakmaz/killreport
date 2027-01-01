# `/workers` durumu: tek ortak döngü — tasarım

**Tarih:** 2027-01-01
**Branch:** `perf/worker-status-shared-loop`

## Amaç ve neden

`/workers` sayfası herkese açık ve açık kalan her sekme sunucuya ayrı yük
bindiriyor. Amaç, yükün ziyaretçi sayısından bağımsız olması ve sayfanın
worker'ların durumunu doğru göstermesi.

## Bugünkü durum

- `workerStatusUpdates` her abone için kendi `while (true)` döngüsünü kuruyor
  (`backend/src/resolvers/worker/subscriptions.ts`).
- Worker'lar `ps aux | grep` ile aranıyor (`helpers.ts`). Koddan hesapla, sekme
  başına 5 saniyede bir yaklaşık 60-120 kabuk komutu. Ölçülmedi.
- `workerStatus` sorgusu aynı işi ikinci kez yazmış. Consumer sayısına bakıyor,
  ama redisq için sabit `running: false` dönüyor ve cevabı varsayılan 2 dakika
  cache'leniyor.
- PID'ler herkese açık API'de yer alıyor.

## Yaklaşımlar

**Döngü**

1. **API sürecinde tek döngü (seçilen).** Bir kez hesaplanır, herkese verilir.
   API tek süreç olarak çalıştığı için yeterli.
2. **Sonucu Redis'te 5 saniye saklamak.** Her ziyaretçinin zamanlayıcısı kalır.
3. **Redis pub/sub ile yayın.** Birden fazla API süreci olursa gerekir; bugün
   gereksiz parça ekler.

**redisq'in durumu**

1. **Son ilerleme zamanı (seçilen).** redisq konumunu her ilerlediğinde
   `stream_cursors.updated_at`'e yazıyor. Rust değişikliği ve migration
   gerekmez; süreç açık ama takılıysa onu da gösterir. Bedeli: kapanma geç
   görünür.
2. **Redis'e kalp atışı.** Kapanmayı hızlı gösterir, ama Rust worker'ı değişir
   ve killmail akmasa da "çalışıyor" der.

## Tasarım

### Servis

`backend/src/services/worker-status/worker-status.service.ts`, düz fonksiyonlar.
Resolver'lar yalnız bunu çağırır.

- **Hesaplama:** kuyruk sayıları, veritabanı boyutu, Redis ölçümleri ve redisq
  konumu. Bugün iki resolver'da duran kopya kod burada birleşir.
- **Abonelik:** ilk abone döngüyü başlatır, son abone çıkınca döngü durur. Yeni
  abone, 5 saniyeden eski olmayan bir sonuç varsa onu hemen alır; yoksa ilk
  hesabı bekler.
- **Aralık:** bir tur bittikten 5 saniye sonra sıradaki başlar; turlar üst üste
  binmez.
- **Hata:** bir tur hata verirse loglanır, abonelik kopmaz, sıradaki tur dener.
- **Yavaş abone:** ara sonuçlar birikmez, yalnız en yenisini alır.
- **`workerStatus` sorgusu:** 5 saniyeden yeni sonuç varsa onu döner, yoksa bir
  kez hesaplar. Aynı anda gelen çağrılar tek hesabı paylaşır.
  `Query.workerStatus` response cache'te `0` olur, çünkü 2 dakikalık cevap canlı
  durum için eskidir.

### Worker'ın çalışması

- **Kuyruklu worker:** `consumerCount > 0`. Şemadaki `active` zaten bu.
- **redisq:** `updated_at` son **15 dakika** içindeyse çalışıyor. Satır yoksa ya
  da okunamazsa çalışmıyor.

15 dakika, yereldeki Aralık 2026 killmail zamanlarından (362.731 farklı saniye)
seçildi. Ardışık killmail'ler arasındaki boşluk:

| Ölçü              | Değer                         |
| ----------------- | ----------------------------- |
| Ortanca           | 5 sn                          |
| %99,9             | 72 sn                         |
| 5 dakikadan uzun  | 34 kez                        |
| 10 dakikadan uzun | 15 kez, çoğu 11:00 UTC bakımı |
| 15 dakikadan uzun | 5 kez, 4'ü bakım              |

Yani 10 dakika, bakım günlerinin birçoğunda yanlışlıkla "durdu" derdi. 15
dakikada bu ayda birkaç kez olur. Ölçüm killmail'in oyundaki zamanına göre;
redisq'e varış zamanı biraz farklı olabilir.

### Şema (`Worker.graphql`)

- Silinen: `QueueStatus.workerPid`, `QueueStatus.workerRunning` (`active` ile
  aynı), `StandaloneWorkerStatus.pid`.
- Eklenen: `StandaloneWorkerStatus.lastProgressAt: String` (UTC, ISO 8601; hiç
  kayıt yoksa `null`).

Silinen alanları repoda yalnız `/workers` sayfası kullanıyor.

### Sayfa

- Kuyruk tabloları: "Worker Process" ve "PID" sütunları kalkar. Worker adı,
  kuyruk adının altında gösterilir.
- Standalone tablosu: "Process ID" yerine "Last progress" gelir, mevcut
  `formatTimeAgo` ile ("just now", "3m ago").

```text
Queue Status | Queue Name                 | Pending Jobs | Consumers
● Active     | Alliance Info              |            0 |         1
             | esi_alliance_info_queue    |
             | worker:info:alliances      |

Status    | Worker Name   | Description                   | Last progress
● Running | worker:redisq | Real-time killmail stream ... | just now
```

### Silinenler

- `checkWorkerProcess` ve `check-worker-process.spec.ts`.
- `QUEUE_WORKER_MAP`'teki ikinci adlar: yalnız `ps` araması içindi. Kuyruk
  başına tek ad kalır ve eşleme servisin yanına taşınır.
- Kullanılmayan `frontend/src/graphql/Workers.graphql` ve
  `WorkerStatusUpdates.graphql`.

### Dokümanlar

`worker-status-monitoring.md` ve `redisq-stream.md` yeni davranışa göre
güncellenir. `workerStatus { queueName ... }` diye eskimiş örnek sorgular
(`CLAUDE.md` dahil) gerçek şekle çevrilir: `workerStatus { queues { name ... } }`.

## Testler

Zamanlayıcıyı sahte saatle süren servis testleri:

- İki abone varken her turda hesap bir kez yapılır.
- Son abone çıkınca döngü durur; yeniden abone olunca başlar.
- Hata veren turdan sonra abonelik sürer.
- Aynı anda gelen iki sorgu tek hesap yapar.
- redisq: 14 dakika çalışıyor, 16 dakika durmuş, satır yok durmuş.
- Her kuyruğun bir worker adı var ve ad gerçek bir yarn script'i (mevcut testler).

Ardından tam kontrol seti, çünkü şema ve servis değişiyor. Sayfanın görünümüne
kullanıcı bakar.

## Kapsam dışı

- Giriş kontrolü: sayfa herkese açık kalır.
- systemd hata bildirimleri.
- Broker'a ulaşılamadığında kuyrukların 0 görünmesi: bugünkü davranış, aynı
  kalır.
- Rust kodu ve veritabanı şeması değişmez.
