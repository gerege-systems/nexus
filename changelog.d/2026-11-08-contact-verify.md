### Added — «Миний тохиргоо»-нд «Утас баталгаажуулах», «Имэйл баталгаажуулах» (2026-11-08)

- **Юу:** хүн утасны дугаараа SMS-ээр ирсэн 6 оронтой кодоор (`/account/settings/phone`), и-мэйлээ шуудангаар ирсэн кодоор (`/account/settings/email`) баталгаажуулна. Утасны дугаар цөмийн `registry.users.phone`-д хадгалагдана, баталгаажсан цаг нь `phone_verified_at`.
- **Дүрэм:** баталгаажсан дугаар нэг л хүнийх — өөр хүн ижил дугаарыг баталгаажуулбал өмнөх эзний баталгаа арилна. `phone` ямар ч замаар (тохиргоо, eID, синк) өөрчлөгдвөл баталгаа арилна (trigger). Код 5 минут, 5 оролдлого, нэг удаа; хүн ба дугаар тус бүрээр цагт 5 код, 1 минутын зайтай. «Хувийн мэдээлэл» хэсгийн утас засах талбар хасагдав — дугаар зөвхөн баталгаажуулалтаар орно.
- **И-мэйл:** одоогийн хаягаа (баталгаажаагүй бол) солихгүйгээр баталгаажуулж болно; бусад session гарахгүй.
- **SMS:** шинэ `internal/platform/sms` (sms-api.gedata.mn, `SMS_API_URL`-ээр солино); түлхүүр нь консолын `sms.api_key` / `SMS_API_KEY`. Түлхүүргүй суулгацад код илгээхгүй (`sms_unavailable`).
- **API:** `GET/DELETE /api/v1/profile/phone`, `POST /api/v1/profile/phone/start`, `POST /api/v1/profile/phone/confirm`.
- **Migration:** `00193_a_person_proves_their_phone.sql` — `phone_verified_at`, `users_verified_phone_key`, `phone_change_unverifies`, `registry.phone_codes` (platform path-д л нээлттэй).
- **Цөм бие даасан:** цөмөөс гадны апп руу заасан бүх холбоос хасагдав (icon map-ийн зөвхөн тэр аппын дүрсүүд, DISTRIBUTION/OPERATIONS-ийн дурдлага, тестийн домэйн).
- **Шалгасан:** backend бүх тест Postgres 16 дээр (migration 00193 хүртэл), route golden; frontend tsc, eslint, prettier, vitest 537/537.
