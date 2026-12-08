### Added — Хүн өөрийн сесс, төхөөрөмж, сэргээх кодоо удирдана; холболт эхэлсэн хуудсандаа буцна (2026-12-08)

- **Өмнө:** нэвтэрсэн хүн нээлттэй сессүүдээ харах, нэгийг нь хаах боломжгүй — зөвхөн
  `/auth/logout-all` бүгдийг хаадаг байв; «нэвтэрсэн хэвээр» байлгасан утсыг (device grant) профайлаас
  салгах зам байгаагүй. 2FA-ийн сэргээх кодыг зөвхөн 2FA асаахад нэг удаа өгдөг, шинэчлэх боломжгүй
  байв. Google/сошиал холболт (`/api/v1/auth/<provider>/link`) амжилттай бол үргэлж
  `/account/dashboard`, алдаатай бол `/profile?link_error=` руу буцдаг байв.
- **Одоо:**
  - `GET /api/v1/profile/sessions` — өөрийн нээлттэй сессүүд (`id`, `auth_method`, `user_agent`,
    `ip_address`, `created_at`, `last_seen_at`, `expires_at`, `tenant_name`, `current`,
    `impersonated`) ба идэвхтэй device grant-ууд (`id`, `device_name`, `auth_method`, `created_at`,
    `last_used_at`, `expires_at`). Token-ийн hash хэзээ ч гарахгүй.
  - `POST /api/v1/profile/sessions/{id}/revoke` — өөрийн нэг сессийг хаана; өөр хүнийх эсвэл
    байхгүй бол 404. Одоогийнхоо сессийг хаавал cookie цэвэрлэгдэнэ (гарах). Аудит `auth.session_revoked`.
  - `POST /api/v1/profile/device-grants/{id}/revoke` — төхөөрөмжийн grant-ийн бүх гэр бүлийг
    цуцална (`/auth/device-grants/revoke`-тай адил); өөр хүнийх бол 404, амжилттай бол 204.
    Аудит `auth.device_grant_revoked`.
  - `POST /api/v1/profile/2fa/recovery-codes` (`{"code": "..."}`) — хуучин бүх сэргээх кодыг
    устгаж, шинэ 10 кодыг нэг удаа буцаана. 2FA унтраахтай адил хамгаалалт: одоогийн TOTP код эсвэл
    сэргээх код (sign-in rate limit, impersonation-д хаалттай). 2FA байхгүй бол 409
    `second_factor_not_enabled`, буруу код 401 `second_factor_invalid`. Аудит `profile.recovery_codes_regenerated`.
  - Холболтын эхлэл `?next=<зам>`-ийг хүлээн авна (`ssoclient.SafeNext`: зөвхөн `/`-ээр эхэлсэн,
    `//`, `\`, удирдах тэмдэгтгүй зам; бусад нь үл тоогдоно). Амжилттай бол тэр зам руу, алдаатай бол
    тэр зам дээр `?link_error=` нэмж буцна; `next` байхгүй бол өмнөх зан төлөв хэвээр.
- **Яагаад:** алдсан/хуучин төхөөрөмжөө бүгдийг гаргалгүй ганцаар нь хаах, сэргээх код дуусахад
  шинэчлэх, профайлын аль ч хуудаснаас холболт хийгээд буцаж ирэх.
- **Хаана:** `backend/internal/workspace/auth/self_sessions.go`, `auth/routes.go`,
  `profile/twofactor.go`, `profile/routes.go`, `identity/google.go`, `identity/social.go`,
  `identity/federated.go`; route testdata (`server/testdata/routes.txt`,
  `server/app/testdata/route_chains.txt`), `server/impersonation_routes_test.go`. Migration байхгүй —
  бүх query платформын замаар (`gerege_nexus_api`), байгаа grant/policy хангалттай.
- **Шалгасан:** CI — `auth/self_sessions_db_test.go` (өөрийн/бусдын id, `current`, гэр бүл цуцлах,
  `testutil.AppPool`), `profile/twofactor_db_test.go` (код шаардах, хуучин код хүчингүй),
  `identity/link_next_test.go` (хортой `next`), `identity/google_link_e2e_test.go` (буцах зам).
- **Үлдсэн:** бүртгэл устгалыг цуцлах тусдаа endpoint нэмээгүй: `schedule_account_deletion` хүний
  бүх сессийг хаадаг, шинэ сесс бүр `sign_in_keeps_the_account` trigger-ээр устгалыг цуцалдаг тул
  амьд сесстэй хүнд товлосон устгал байх боломжгүй.
