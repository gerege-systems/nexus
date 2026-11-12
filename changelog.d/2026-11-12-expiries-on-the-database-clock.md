### Fixed — үлдсэн хугацаанууд өгөгдлийн сангийн цагаар тооцогдоно (2026-11-12)

- **Юу:** session, идэвхгүйн хязгаар, утасны кодын дараа үлдсэн газрууд: аппын цагаар
  (`time.Now().Add(…)`) тооцоод баганад бичиж, уншихдаа сангийн `NOW()`-той харьцуулдаг байсан
  арван гурван бичилтийг өмнөхтэй ижил хэлбэрт оруулав — `NOW() + $n::interval`, урт нь
  `Duration.String()`-ээр. Хариунд хугацаа буцаадаг газар мөрөнд бичигдсэн утгыг `RETURNING`-ээр авна.
  - нэвтрэлт: хоёр дахь хүчин зүйлийн challenge (`registry.login_challenges`), passkey ёслол
    (`registry.passkey_ceremonies`), консолын session (`operator.operator_sessions`);
  - e-ID: урсгалын холбоос (`registry.eid_flows`), RP-ийн session-ий бичлэг ба decoy
    (`registry.eid_rp_pending`), гарын үсгийн ёслолын төлөв (`registry.eid_sign_state`),
    гадны identity-г e-ID-тэй холбох хүлээлт (`registry.identity_binding_sessions`);
  - гарын үсэг: ёслолын хүлээх хугацаа ба тамганы цонх (`workspace.esign_sign_sessions`,
    `createSession`, `beginStamping`);
  - OAuth: холболтын state (`workspace.integration_oauth_states`), SSO-ийн authorization code
    (`workspace.oauth2_authorization_codes`);
  - и-мэйл: хаяг солих код ба баталгаажуулалтын өөрийн хугацаа (`workspace.email_verifications`).
- **Яагаад:** цаг нь зөрсөн replica тэр зөрүүгээр богино эсвэл урт хугацаа гаргадаг, хоёр replica өөр
  хоорондоо ч тохирохгүй. Session-д хийсэн засварын үлдэгдэл.
- **Функцийн signature (дотоод):** `PendingStore.Put` ба `signing.store.beginStamping` агшин биш
  урт авна (`ttl`/`window time.Duration`); `ssoprovider.Store.SaveAuthCode` хугацааг гурав дахь
  аргументаар авна; `emailverify.newVerification.ExpiresAt` → `Lifetime`. `backend/pkg/`-ийн гэрээ
  өөрчлөгдөөгүй.
- **Зан төлөв:** цаг нь таарсан суулгацад ялгаа байхгүй. Буцаадаг хугацааны нарийвчлал наносекундээс
  микросекунд болсон. Migration байхгүй: `eid_flow_open`, `eid_rp_pending_put` функцүүд хэвээр, агшинг
  дуудлагын илэрхийлэл (`NOW() + $3::interval`) тооцно.
- **Зориуд хөндөөгүй (шалтгаантай):**
  - `workspace.oauth2_tokens` (`ssoprovider/token.go`) — хүчинтэй эсэхийг Go талд аппын цагаар шалгадаг
    (`time.Now().After(token.ExpiresAt)`), JWT-ийн `exp`, `expires_in` мөн тэр `now`-оос; сангийн цагтай
    харьцуулдаг нь зөвхөн консолын тоолуур ба 24 цагийн зайтай цэвэрлэгээ. Бичилтийг ганцааранг нь
    шилжүүлбэл шийдвэрлэх шалгалт хоёр цагтай болно.
  - `registry.device_grants` (`auth/device_grant.go`) — бичилт ч, шалгалт ч (`withGrant`) аппын цагаар;
    сангийн цаг зөвхөн 7 хоногийн зайтай цэвэрлэгээнд.
  - `emailverify.recordSent` — үйлчилгээ өөрөө нэрлэсэн агшин (гуравдагч цаг), нэрлээгүй бол мөрийн
    өөрийн (сангийн) утгыг буцааж бичнэ.
  - Гадны provider-ийн токены хугацаа (`integration/oauth.go`, `person/connector_oauth.go`) — Go талд
    аппын цагаар уншина.
  - `operator.stepped_up_at`, `"stepped_up_until"` (`operator/stepup.go`) — хугацааны багана биш тэмдэглэл,
    цонхыг Go талд тооцно.
  - Дахин илгээх завсар ба цагийн квот (`profile/phone.go`, `profile/email.go`, `emailverify.checkQuota`:
    `time.Since(created_at)`) — хугацаа биш; сангийн бичсэн тэмдэглэлийг аппын цагаар хэмждэг, зөрүү нь
    60 секундийн хүлээлтийг тэр хэмжээгээр шилжүүлнэ. `emailverify`-д үүнийг хязгаарласан тайлбартай.
  - Санах ой дахь хугацаанууд (`memo`, TSA-ийн `dead`, decoy-ийн `Until`, mock) — сантай харьцдаггүй.
- **Хаана:** [`auth/secondfactor.go`](../backend/internal/workspace/auth/secondfactor.go),
  [`auth/passkey.go`](../backend/internal/workspace/auth/passkey.go),
  [`operator/session.go`](../backend/internal/console/operator/session.go),
  [`eid/flow/eidflow.go`](../backend/internal/platform/eid/flow/eidflow.go),
  [`eid/rp/pending.go`](../backend/internal/platform/eid/rp/pending.go),
  [`identity/eid/pending_store.go`](../backend/internal/workspace/identity/eid/pending_store.go),
  [`identity/eidmongolia/state.go`](../backend/internal/workspace/identity/eidmongolia/state.go),
  [`identity/binding.go`](../backend/internal/workspace/identity/binding.go),
  [`signing/store_sessions.go`](../backend/internal/workspace/signing/store_sessions.go),
  [`integration/oauth.go`](../backend/internal/workspace/integration/oauth.go),
  [`ssoprovider/store_tokens.go`](../backend/internal/workspace/ssoprovider/store_tokens.go),
  [`profile/email.go`](../backend/internal/workspace/profile/email.go),
  [`emailverify/store.go`](../backend/internal/workspace/emailverify/store.go).
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр DB-тэй, `TestASessionExpiresOnTheDatabasesClock`-ийн
  хэлбэрээр (`created_at` нь мөн statement-ийн `NOW()` тул нэг цагаар тооцсон хугацаа
  `created_at + урт`-тай микросекунд хүртэл тэнцүү): `TestALoginChallengeExpiresOnTheDatabasesClock`,
  `TestAnOperatorSessionExpiresOnTheDatabasesClock`, `TestAFlowExpiresOnTheDatabasesClock`,
  `TestAPendingRecordExpiresOnTheDatabasesClock`, `TestCeremonyStateExpiresOnTheDatabasesClock`,
  `TestAParkedIdentityExpiresOnTheDatabasesClock`, `TestACeremonyExpiresOnTheDatabasesClock`,
  `TestAnOAuthStateExpiresOnTheDatabasesClock`, `TestAnAuthorizationCodeExpiresOnTheDatabasesClock`,
  `TestAnEmailChangeCodeExpiresOnTheDatabasesClock`, `TestAVerificationExpiresOnTheDatabasesClock`.
  Одоо байгаа урсгалын тестүүд (нэвтрэлт, гарын үсэг, OAuth, e-ID) шинэ SQL дээр ногоон байх ёстой.
- **Үлдсэн:** `registry.passkey_ceremonies`-д `created_at` багана байхгүй тул түүний бичилтийг «нэг цаг»
  тестээр нотлох боломжгүй — SQL нь бусадтай ижил хэлбэртэй, одоо байгаа passkey-ийн тестүүд л хамарна.
  Дээр «зориуд хөндөөгүй» гэсэн `oauth2_tokens`, `device_grants`-ийг нэг цагт оруулах бол шалгалтыг нь
  SQL руу зөөх тусдаа ажил.
