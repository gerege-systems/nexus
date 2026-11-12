### Changed — регистрийн дугаар, Telegram чатаар хайх хоёр индекс (2026-11-12)

- **Юу:** migration `00206_lookup_indexes.sql` хоёр индекс нэмнэ, өөр юу ч өөрчлөхгүй:
  - `CREATE INDEX IF NOT EXISTS idx_user_eid_identities_reg_number ON registry.user_eid_identities (reg_number);`
  - `CREATE INDEX IF NOT EXISTS idx_person_channels_external_id ON registry.person_channels (external_id);`
- **Яагаад:** хоёулаа гаднаас ирсэн утгаар мөр хайдаг бодит шүүлтүүр, индексгүй байв
  (`user_eid_identities`-д зөвхөн PK `user_id` ба `person_etsi`-ийн unique; `person_channels`-д PK,
  `pair_code`, `(user_id, kind)`):
  - `accounts/preregister.go:60` — `WHERE reg_number = $1 OR person_etsi = $2` (консолоос урьдчилан бүртгэх);
  - `accounts/preregister.go:119` — `WHERE reg_number = $1 AND civil_id IS NULL` (e-ID-ээр анх нэвтрэх хүнийг
    урьдчилсан бүртгэлтэй нь холбох);
  - `person/channels.go:186` — `WHERE kind = 'telegram' AND status = 'connected' AND external_id = $1`
    (Telegram-аас ирсэн мессеж бүр).
- **Амьд сан дээр аюулгүй гэж үзсэн үндэслэл:** `CREATE INDEX` өгөгдлөөс болж унахгүй (unique биш),
  уншилтыг зогсоохгүй, бичилтийг индекс баригдах агшинд л хүлээлгэнэ. Хоёр хүснэгт жижиг: e-ID-ээр
  баталгаажсан хүн бүрд нэг мөр, хүн бүрд суваг тус бүр нэг мөр — мөрийн тоог сан дээр **хэмжээгүй**,
  хүснэгтийн тодорхойлолтоос дүгнэсэн. goose файл бүрийг транзакцид ажиллуулдаг тул `CONCURRENTLY`
  хэрэглээгүй. Migration-ы session одоо `lock_timeout = 10s`-тэй (068): lock авч чадахгүй бол хүлээлгүй унана.
  `Down` нь зөвхөн энэ хоёр индексийг `DROP INDEX IF EXISTS` хийнэ.
- **Хамрахгүй:** консолын `VerifiedPeople` (`console/tenants/directory.go:129`) нэр/имэйлийн `ILIKE '%…%'`-тэй
  `OR`-оор холбогдсон тул энэ индексийг ашиглахгүй — жагсаалт нь `LIMIT 50`, баталгаажсан хүний тоогоор
  хязгаарлагдана. `esign_documents` / `esign_signature_logs`-ийн `lower(col) LIKE '%…%'` хайлтад trigram
  индекс хэрэгтэй (том хүснэгт дээр `CONCURRENTLY`-гүй барих нь бичилтийг удаан хүлээлгэнэ) — энэ багцад
  хийгээгүй; `%`, `_`-ийг escape хийдэггүй нь мөн үлдсэн.
- **Хаана:** [`00206_lookup_indexes.sql`](../backend/db/migrations/00206_lookup_indexes.sql).
- **Хэрхэн шалгасан:** локалд юу ч ажиллуулаагүй. CI migration бүрийг шинэ Postgres дээр ажиллуулна;
  [`lookup_indexes_test.go`](../backend/db/migrations/lookup_indexes_test.go) хоёр баганаар эхэлсэн
  хүчинтэй индекс байгааг шалгана.
- **Үлдсэн:** `docs/ARCHITECTURE.md`-ийн «37 файл … – 00205» мөр хуучирна (38, 00206) — баримтыг энэ
  өөрчлөлт хөндөөгүй.
