# dekit - yerel geliştirme kılavuzu

> English: [../en/dekit.md](../en/dekit.md)

[dekit](https://dekit.run), yerelde API'yi, frontend'i ve worker'ları tek
yerden başlatıp durduran süreç yöneticisidir. Görevler repo kökündeki
[`dekit.yaml`](../../../../dekit.yaml) dosyasında tanımlıdır. Yalnızca yerel
geliştirme içindir; sunucuda süreçleri [systemd](../../ops/systemd.md) yönetir.

## Ön koşul: dekit kurulu olmalı

Bu kılavuzdaki komutlar ve `dekit.yaml`, dekit kurulu değilse çalışmaz.
`yarn install` onu kurmaz; her bilgisayara bir kez ayrıca kurulur. Kurulu mu
diye bak:

```bash
dekit --version
```

Sürüm yazıyorsa kuruludur. Yazmıyorsa PowerShell'de kur:

```powershell
irm https://dekit.run/install.ps1 | iex
```

`dekit.exe`, `~\.local\bin` klasörüne kurulur ve bu klasör PATH'e eklenir.
Açık terminaller bunu görmez, yeni bir terminal aç.

`dekit up` komutunu **Git Bash**'ten ver. `yarn dev`, `sh` ve `grep` kullanır,
görevler de dekit'in başlatıldığı terminalin ortamını alır. PostgreSQL, Redis
ve RabbitMQ'yu dekit başlatmaz; önceden çalışıyor olmalılar.

## Her gün

```bash
dekit up       # çalışmaya başlarken
dekit ls       # ne çalışıyor?
dekit attach   # terminal ekranı, canlı loglar
dekit down     # günü bitirirken
```

`dekit up` görevleri arka planda başlatır, terminali kapatsan da çalışırlar.
Açtıkları: `app/backend`, `app/frontend`, `worker/redisq` ve dört bilgi
worker'ı (`characters`, `corporations`, `alliances`, `types`).

## Görev grupları

`+` ile başlayan ad bir etikettir ve gruptaki her şeyi birlikte başlatır.

| Komut                       | Ne zaman                       | Ne yapar                                                                           |
| --------------------------- | ------------------------------ | ---------------------------------------------------------------------------------- |
| `dekit start +daily`        | Günde bir                      | Alliance, corp, fiyat ve fiyat geçmişi kuyruklarını doldurur, sovereignty haritası |
| `dekit start +daily-close`  | `+daily` kuyrukları boşalınca  | Alliance sayımları, snapshot'lar, kesinleşmemiş killmail değerleri                 |
| `dekit start +weekly`       | Haftada bir                    | Bütün karakterler ve corp geçmişleri (ağır)                                        |
| `dekit start +weekly-close` | `+weekly` kuyrukları boşalınca | Karakterlerin işaret ettiği eksik corp'lar                                         |
| `dekit start +sync`         | O özellik üzerinde çalışırken  | Kullanıcı ve corp killmail'leri                                                    |
| `dekit start +sov`          | O özellik üzerinde çalışırken  | Sovereignty haritası, kampanyalar, yapılar                                         |

dekit'te zamanlayıcı yoktur: bir iş, her başlattığında bir kez çalışır.

`worker/zkillboard`, `worker/discord-webhook` ve `jobs/system-activity` hiçbir
gruba dahil değildir. Gerektiğinde adıyla başlat:
`dekit start worker/zkillboard`.

## Günlük güncelleme

1. `dekit start +daily`
2. Kuyrukların boşalmasını bekle. API'nin `/graphql` adresinde:

   ```graphql
   query {
     workerStatus {
       queues {
         name
         messageCount
         consumerCount
       }
     }
   }
   ```

   Şunların `messageCount` değeri 0 olmalı: `esi_alliance_corporations_queue`,
   `esi_corporation_info_queue`, `everef_market_history_queue`. İşlenmekte olan
   mesajlar sayılmaz; 0 gördükten sonra worker loglarının da durulduğuna bak.

3. `dekit start +daily-close`

`+daily-close` erken çalışırsa snapshot'lar eski sayıları kaydeder. Alliance ve
corp snapshot'ları **UTC gününe** yazılır, günde tek kayıt tutulur ve kaçan gün
sonradan doldurulamaz. UTC günü Türkiye saatiyle 03:00'te değişir.

## Tek bir görevi yönetmek

```bash
dekit restart app/backend        # yeniden başlat
dekit stop worker/redisq         # durdur
dekit start worker/redisq        # başlat
dekit logs worker/redisq -f      # logu canlı izle (Ctrl+C ile çık)
dekit logs app/backend -n 200    # son 200 satır
dekit why app/backend            # neden çalışıyor ya da çalışmıyor
```

`*` içeren adları tırnak içine al: `dekit stop 'worker/*'`.

## `dekit attach` tuşları

| Tuş           | İşlev                                                    |
| ------------- | -------------------------------------------------------- |
| `j` / `k`     | Sonraki / önceki görev                                   |
| `h` / `l`     | Grubu kapat / aç                                         |
| `s`, `x`, `r` | Başlat, durdur, yeniden başlat                           |
| `z`           | Logu tam ekran yap                                       |
| `?`           | Bütün tuşlar                                             |
| `Ctrl+A`, `d` | Ekrandan çık, **her şey çalışmaya devam eder**           |
| `q`           | Çıkış menüsü: `d` çalışır bırakır, `q` her şeyi durdurur |
| `Q`           | Sormadan her şeyi durdurur                               |

## Rust kodunu yeniden derlemek

Worker'lar derlenmiş `killreport-rs.exe` dosyasını çalıştırır; Rust kodunu
değiştirince yeniden derlemek gerekir. Windows çalışan bir exe'nin üzerine
yazdırmaz, bu yüzden önce worker'ları durdur:

```bash
dekit stop 'worker/*'
dekit start rust/build
dekit logs rust/build -f    # bitmesini bekle, Ctrl+C
dekit up                    # otomatik başlayanları geri getirir
```

Elle başlattığın diğer worker'ları yeniden başlatman gerekir.

## `dekit.yaml` değişince

dekit dosyayı yalnızca ilk başlangıçta okur, `down` ve `up` yetmez:

```bash
dekit reload          # neyin değişeceğini gösterir
dekit reload --yes    # uygular
```

Çalışan bir görev yeni tanımını `dekit restart <görev>` ile alır.

## Sorun giderme

| Belirti                                             | Çözüm                                                                                    |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `dekit: command not found`                          | Yeni terminal aç ya da `~/.local/bin/dekit` yaz                                          |
| `app/*` hemen kapanıyor, logda `sh` veya `grep` yok | `dekit down`, sonra Git Bash'ten `dekit up`                                              |
| Worker `backoff` durumunda                          | `dekit logs <görev>`; çoğunlukla PostgreSQL, Redis veya RabbitMQ kapalıdır               |
| Derlemede `os error 5` (erişim engellendi)          | Bir worker hâlâ çalışıyor: `dekit stop 'worker/*'`, dekit dışında açılmış olanı da kapat |
| Killmail'ler iki kez işleniyor                      | dekit dışında ikinci bir `worker-redisq` açık, onu kapat                                 |
| Kuyruk doluyor ama azalmıyor                        | `consumerCount` 0 ise o kuyruğun worker'ı kapalıdır                                      |

Worker'larda `ready`, sürecin başladığını gösterir, işin yolunda gittiğini
değil. Ondan emin olmak için loga bak.

## dekit'i güncellemek

```bash
dekit update
dekit down
dekit up
```
