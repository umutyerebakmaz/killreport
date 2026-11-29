# Rust `worker-discord-webhook` — tasarım

Tarih: 2026-11-29 · Roadmap: #315 §1, son satır (`worker:discord-webhook`)

## Amaç

`discord_webhook_queue` kuyruğunun Node tüketicisini
(`backend/src/workers/worker-discord-webhook.ts` ve
`backend/src/services/discord-webhook/`) Rust'a taşımak. Kuyruğa yazanların
ikisi de zaten Rust: `worker-killmail-detail` ve `worker-redisq` her kaydedilen
killmail için `{killmailId, queuedAt, source}` yayınlıyor. Böylece §1'in son
satırı da kapanıyor.

Seri kuralı geçerli: taşırken düzelt, düzeltmeyi TypeScript tarafına da uygula.

## Hedefler

- Aynı kuyruk, aynı mesaj, aynı `x-max-priority: 10`; Node ve Rust yan yana
  çalışabilir, geri dönüş tek komut.
- Discord'a giden kart Node ile **byte byte aynı** JSON (embed, renkler,
  U+2800 dolgusu, ISK biçimi, markdown kaçışı, sınırlar).
- Aynı eşleştirme kuralları: kurbanda eşleşme `loss`, saldırganda `kill`, bir
  URL bir teslimat, tek bir `loss` teslimatın tamamını `loss` yapar.
- Aynı yaş kuralları: killmail 1 saatten eskiyse ya da webhook'un
  `active_since`'ından önceyse gönderilmez.
- Aynı Redis anahtarı: `discord:sent:{killmailId}:{sha256(url) ilk 16 hex}`,
  TTL 86400, `SET NX`. Node ve Rust aynı anda çalışsa da birinin gönderdiğini
  öteki tekrar göndermez.

## Hedef dışı

- `getWebhookName` (webhook eklenirken resolver'dan çağrılan isim kontrolü) ve
  `normalizeWebhookUrl` Node'da kalır; işçi kullanmaz.
- systemd birimini Rust'a çevirmek (ayrı, küçük PR).
- Yeni kart tasarımı ya da yeni bildirim türü.

## Yaklaşımlar

1. **Tek işçi crate'i, Discord kodu içinde** (seçilen): `workers/worker-discord-webhook`,
   `runner` üzerinde; eşleştirme, embed ve HTTP istemcisi crate'in kendi
   modüllerinde. Bu kodu başka Rust tüketicisi kullanmıyor.
2. Ayrı `crates/discord` kütüphanesi: ikinci kullanıcı yokken fazladan crate;
   ihtiyaç doğarsa sonra ayrılır.
3. Node'da bırakmak: §1'i yarım bırakır.

## Tasarım

### Crate yapısı

`backend-rs/workers/worker-discord-webhook`:

- `plan.rs` — saf: `Party`, `WebhookRow`, `Delivery`, `is_eligible`,
  `plan_deliveries` (Node `planDeliveries` ile aynı sıra ve kurallar).
- `embed.rs` — saf: `build_killmail_embed`, `format_isk`, `escape_md`, `cap`.
  `cap` Node'daki `String.prototype.slice` gibi **UTF-16 kod birimi** sayar,
  aksi halde uzun isimlerde kart farklı kesilir.
- `client.rs` — `post_webhook(url, payload)`: `ok | disable | drop | transient`.
  Kendi `reqwest::Client`'ı (ESI değil, `esiClient`/limiter dışında), 10 sn
  zaman aşımı, `?wait=false`, 429'da `retry_after` (en az 250 ms, varsayılan
  1 sn) toplam 60 sn bütçeyle bekle-yeniden dene. 401/403/404 `disable`,
  diğer 4xx `drop` (gövdenin ilk 500 karakteri), 5xx ve ağ hatası `transient`.
  URL hiçbir dönüş değerine, hataya ya da log satırına girmez.
- `deliver.rs` — `deliver_killmail(pool, redis, client, frontend_url, id, now)`.
- `lib.rs` — `Worker` impl: `QUEUE_NAME = "discord_webhook_queue"`,
  `CONSUMER_TAG = "worker-discord-webhook-rs"`.
- `main.rs` — `FRONTEND_URL` (varsayılan `http://localhost:3000`, Node
  `config.ts:27` ile aynı), `DATABASE_URL`, `REDIS_URL`, `RABBITMQ_URL`.

### Teslimat akışı (`deliver_killmail`)

1. Killmail (`killmail_time`, değerler, `attacker_count`, `solar_system_id`)
   yoksa: uyarı, ack. 1 saatten eskiyse: sessiz ack.
2. Kurban ve saldırganlar; kurban yoksa: uyarı, ack.
3. `discord_webhooks` sorgusu: `disabled_at IS NULL` ve
   (`entity_type::text`, `entity_id`) üç ID kümesinden birinde.
   `entity_type` bir Postgres enum'u (`TrackedEntityType`), metne çevrilerek
   okunur.
4. `plan_deliveries`; boşsa bitir.
5. İsimler: gemi/final blow tipi, karakter, corp, alliance, sistem →
   takımyıldız → bölge. Her tablo için tek `WHERE id = ANY($1)` sorgusu.
6. Her teslimat için sırayla: `GET` sent anahtarı varsa atla; kartı kur,
   gönder; sonuca göre:
   - `ok` → `SET key 1 EX 86400 NX`
   - `disable` → `UPDATE discord_webhooks SET disabled_at = $now WHERE url = $1`,
     uyarı (webhook ID'leri, durum kodu; URL yok)
   - `drop` → hata logu, `SET` (bir daha denenmez)
   - `transient` → `pending += 1`, uyarı
7. `pending > 0` ise `Err` → runner'ın ortak yeniden deneme yolu. Gönderilmiş
   olanlar sent anahtarı sayesinde tekrar gönderilmez.

`now` uygulamadan UTC olarak alınır ve bağlanır (`disabled_at` için de).

### Düzeltme (Rust ve Node)

**Çift gönderim:** gönderim `ok` döndükten sonra Redis `SET` başarısız olursa
Node istisna fırlatıyor, mesaj yeniden deneniyor ve kart **ikinci kez**
gönderiliyor. Yeni davranış: `ok`/`drop` sonrası `SET` hatası loglanır
(killmail ID ve webhook ID'leri), teslimat başarılı sayılır, devam edilir.
Gönderimden _önceki_ `GET` hatası ise eskisi gibi `Err`/istisna: henüz bir şey
gönderilmedi, yeniden denemek güvenli.

### Script ve dokümanlar

- `backend/package.json`: `worker:discord-webhook:rs`, diğer `:rs` scriptleri
  gibi.
- CI Linux binary listesine yeni crate (#345 düzeni), varsa systemd envanter
  guard'ındaki `crate` girişi (birim değiştirilmeden).
- `backend/docs/` içindeki Discord webhook / worker sayfasına Rust karşılığı.
- #315 satırı merge sonrası işaretlenir.

## Testler

- `plan.rs`: kill, loss, ikisi birden (loss kazanır), aynı URL iki varlık,
  `active_since` sonrası/öncesi, 1 saat sınırı.
- `embed.rs`: Node'un `discord-webhook.helpers.spec.ts` örnekleriyle aynı
  girdiler → aynı JSON (fixture olarak Node çıktısı). Bilinmeyen isimler, yapı
  kurbanı (corp yazar), uzun isim kesme, markdown kaçışı, `format_isk`.
- `client.rs` (wiremock): 204, 404→disable, 400→drop, 500→transient, 429
  bekle-sonra-204, 429 bütçe aşımı → transient, zaman aşımı; hata metninde URL
  geçmediği.
- `deliver.rs` (gerçek DB + Redis, mevcut entegrasyon test düzeni): sent
  anahtarı varsa gönderilmez; transient → `Err` ve başarılılar işaretli;
  disable → `disabled_at` yazıldı; `SET` hatası → `Ok` (çift gönderim yok).
- Node: `discord-delivery.spec.ts`'e `SET` hatasında istisna fırlatılmadığı
  testi.

## Kurucuya kalanlar

Modül sınırları, test yardımcıları, Redis bağlantı türü (mevcut crate'lerin
kullandığı `ConnectionManager` düzeni) ve log metinlerinin tam ifadesi.
