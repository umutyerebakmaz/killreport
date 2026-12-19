# Battle Report düzenleme — uygulama planı

Spec: `docs/superpowers/specs/2026-12-19-battle-report-edit-design.md` · Branch: `feat/battle-report-edit`

## 1. Migration: benzersizlik kalkar (`database` agent'ı)

- Önce `battle_reports` satır sayısı kaydedilir.
- `ranges_hash` unique kısıtı düşer; `prisma migrate diff` + elle SQL + `migrate deploy`, `migrate dev` yok.
- Sonra satır sayısı aynı mı kontrol edilir.

## 2. Oluşturma her seferinde yeni rapor

- `createBattleReport`'tan hash ile var olanı döndüren dal ve `upsert` kalkar, yerine `create`.
- Test: aynı aralıklarla iki çağrı iki ayrı ID döndürür.
- Schema açıklamasından "same ranges → same report" cümlesi kalkar.

## 3. Ortak doğrulama yardımcısı

- `parseRanges` + bilinmeyen sistem + 1–5000 kill kontrolü tek fonksiyona çıkar; create ve update onu çağırır.

## 4. `updateBattleReport(id, ranges, teams?)`

- Yetki: girişsiz, sahibi olmayan, sahipsiz rapor, bilinmeyen ID dalları testli.
- `teams` varsa `teamsProblem` + yeni birimlere karşı doğrulanır; yoksa `resolveTeams` sonucu yazılır, ikiden az dolu takımda `splitTeams` ile sıfırdan.
- Güncellenen alanlar: ranges, ranges_hash, kills, pilots, isk_destroyed, unit_ships, teams; liste cache'i temizlenir.
- `updateBattleReportTeams` kalkar; `syncBattleReportStats` yazması `ranges_hash` eşleşmesine bağlanır.

## 5. `battleReportPreview(ranges)` read service

- Giriş ister, rate limit; satır satır, birleştirmeden; kill'siz satır 0/null.
- Toplam 5000'i aşarsa sadece sayılar; pilot/ISK/zaman alanları nullable.
- Plain function, Redis cache anahtarında aralık hash'i; mümkünse `getBattleRaw`/`countBattleKills` kullanılır.

## 6. Codegen

- Backend `codegen`, sonra frontend `codegen`; yeni `.graphql` belgeleri (preview, update).

## 7. `RangeRowsForm`

- "+" son satırın başlangıç/bitişini kopyalar (test).
- Analyze düğmesi ve satır altında önizleme gösterimi.

## 8. Rapor sayfası

- Üstte raporun aralıklarıyla dolu form; aralık ya da takım değişince sahibe tek **Update**, giriş yapmışa **Create new BR**, girişsize "giriş yap".
- Ayrı "Save teams" düğmesi kalkar; Update o anki takımları da gönderir.

## 9. Yeni rapor sayfası

- `/battle-reports/new` aynı formu kullanır; Create'ten önce Analyze.

## 10. Doğrulama

- Tam set `qa` agent'ında arka planda: test, backend build, iki codegen, lint (sayı main'le), frontend build, prettier.
- Sonda bağımsız tüm-branch review.
