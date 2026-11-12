### Fixed — session ба утасны кодын хугацаа өгөгдлийн сангийн цагаар тооцогдоно (2026-11-12)

- **Юу:** гурван газар аппын цагаар (`time.Now()`) тооцсон агшинг сангийн `NOW()`-той харьцуулдаг
  байсныг нэг цаг — сангийнх — болгов:
  - `SessionStore.Create`: `expires_at = NOW() + $7::interval`, утгыг `RETURNING`-ээр буцааж авна
    (cookie-ийн хугацаа мөрөнд бичигдсэнтэй яг ижил);
  - `SessionStore.Resolve`: идэвхгүйн хязгаар нь аппаас ирсэн агшин биш, урт —
    `last_seen_at > NOW() - $2::interval` (унтраасан үед `NULL`, асуулга салаалахгүй хэвээр);
  - `HandleStartPhone`: утасны кодын `expires_at = NOW() + $5::interval`, хариуны `expires_at`
    мөрөөс.
- **Яагаад:** `expires_at`, `last_seen_at`-ийг уншихдаа сангийн `NOW()`-той харьцуулдаг. Бичихдээ
  аппын цаг хэрэглэвэл цаг нь зөрсөн replica тэр зөрүүгээр богино эсвэл урт session/код гаргана,
  хоёр replica өөр хоорондоо ч тохирохгүй. Консолын session-ий идэвхгүйн шалгалт
  (`operator/session.go`) аль хэдийн ийм хэлбэртэй байсан.
- **Зан төлөв:** цаг нь таарсан суулгацад ялгаа байхгүй. `expires_at`-ийн нарийвчлал
  наносекундээс микросекунд болсон (сангийн утга).
- **Хаана:** [`session.go`](../backend/internal/workspace/auth/session.go) (`nullableTime`
  хэрэггүй болж хасагдсан), [`phone.go`](../backend/internal/workspace/profile/phone.go).
  Migration байхгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр DB-тэй
  `TestASessionExpiresOnTheDatabasesClock`
  ([`session_clock_db_test.go`](../backend/internal/workspace/auth/session_clock_db_test.go)) ба
  `TestAPhoneCodeExpiresOnTheDatabasesClock`
  ([`phone_db_test.go`](../backend/internal/workspace/profile/phone_db_test.go)): `created_at` нь
  мөн statement-ийн `NOW()` тул нэг цагаар тооцсон хугацаа `created_at + хугацаа`-тай микросекунд
  хүртэл тэнцүү — аппын цагаар тооцсон бол хэзээ ч тэнцэхгүй. Идэвхгүйн хязгаарыг хуучин
  `session_idle_test.go` (31 минут → татгалзах, 20 минут → зөвшөөрөх, унтраасан → зөвшөөрөх)
  шинэ SQL дээр шалгана.
- **Үлдсэн (энэ засварт ороогүй):** `time.Now().Add(…)`-оор хугацаа тооцдог бусад газар — хайлтаар
  олсон жагсаалт, тус бүрийг нь уншиж баталгаажуулаагүй —
  `auth/passkey.go:157`, `auth/secondfactor.go:168`, `identity/binding.go:67`,
  `identity/eidmongolia/state.go:47`, `integration/oauth.go:90`, `ssoprovider/authorize.go:277`,
  `profile/email.go:309`, `emailverify/emailverify.go:236`, `signing/store_sessions.go:67`,
  `signing/stamping.go:44`, `platform/eid/flow/eidflow.go:125`, `console/operator/session.go:83`,
  `console/operator/stepup.go:86`; мөн `profile/phone.go`, `profile/email.go`-ийн дахин илгээх
  завсар (`time.Since(created_at)`). `appinstall`-ийн `updated_at`/`installed_at`/үйл явдлын цаг
  (10 орчим газар) нь хугацаа биш, бүртгэлийн тэмдэглэл тул хөндөөгүй.
