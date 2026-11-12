### Security — Нэвтрэх аргыг бүртгэлд холбох урсгал зөвхөн өөрийн хуудаснаас эхэлнэ (2026-11-12)

- **Юу:** `GET /api/v1/auth/google/link` ба `GET /api/v1/auth/{facebook,x,github,apple,…}/link`
  одоо хамгийн түрүүнд хүсэлтийг энэ суулгацын хуудас гаргасан эсэхийг шалгана
  (шинэ `security.OwnNavigation`): `Sec-Fetch-Site: same-origin`, эсвэл (`same-site` ба уг толгойг
  илгээдэггүй хуучин хөтөчид) `Referer`-ийн origin нь `ALLOWED_ORIGINS`-д байх буюу хүсэлтийн `Host`-той
  тэнцэх. `cross-site`, `none` (хаяг шууд нээгдсэн, native shell-ийн нээсэн холбоос) ба ямар ч баримтгүй
  хүсэлт `/profile?link_error=not_from_this_site` руу буцна; flow cookie тавигдахгүй, provider руу
  явахгүй.
- **Яагаад:** native апп-уудын шинжилгээний олдвор (deep link ба брэндийн өргөн App Link prefix)
  «`SameSite=Strict`-ийг тойрно» гэж бичсэн боловч кодтой тулгахад хүний session cookie зориуд
  **`SameSite=Lax`** (`auth/cookies.go` — SSO-ийн буцах navigation-д хэрэгтэй), өөрөөр хэлбэл дээд
  түвшний GET-д cookie аль ч сайтын холбоосоор аль хэдийн дагалддаг; deep link үүн дээр юу ч нэмэхгүй.
  Хамгаалалт нь cookie биш, `security.CSRFMiddleware` (GET-ээс бусад бүх method). Тиймээс асуулт нь
  «төлөв өөрчилдөг GET байна уу» болсон. Backend-ийн бүх GET route-ийг шалгахад уншихаас өөр зүйл
  эхлүүлдэг нь энэ хоёр handler: зөвхөн session cookie-д тулгуурлаж, бүртгэлд шинэ нэвтрэх арга
  нэмэх урсгалыг эхлүүлдэг байв. Бусад нь: `/oauth2/logout` аль хэдийн `id_token_hint` шаарддаг;
  e-ID-ийн poll GET-үүд (админ урилга, bind, гарын үсэг) таашгүй session id-тай, эхлэл нь POST;
  provider-ийн callback-ууд flow cookie + state-ээр хөтөчтэй холбогдсон; операторын консол тусдаа
  host дээр, cookie нь `Strict`, GET-үүд нь зөвхөн уншина.
- **Зан төлөв:** профайлын хуудаснаас товч дарж эхлүүлэх урсгал хэвээр (same-origin navigation).
  Хаягийг гараар бичих, хавчуурга, өөр сайтын холбоос, deep link-ээр эхлүүлэх боломжгүй болсон.
  Одоогийн frontend-д энэ route-ыг дууддаг товч байхгүй тул харагдах өөрчлөлт алга.
- **Хаана:** [`csrf.go`](../backend/internal/platform/security/csrf.go) (`OwnNavigation`),
  [`google.go`](../backend/internal/workspace/identity/google.go) (`HandleGoogleLinkStart`),
  [`social.go`](../backend/internal/workspace/identity/social.go) (`socialLinkStart`). Migration байхгүй.
  `native-apps/` хөндөөгүй.
- **Хэрхэн шалгасан:** локалд зөвхөн `gofmt -l`. CI дээр (DB шаардахгүй):
  [`own_navigation_test.go`](../backend/internal/platform/security/own_navigation_test.go) (хүснэгт),
  [`link_start_origin_test.go`](../backend/internal/workspace/identity/link_start_origin_test.go)
  (хоёр handler татгалзах ба өөрийн хуудаснаас дараагийн шалгалт руу нэвтрэх). DB-тэй
  `google_link_e2e_test.go`-ийн «товч» одоо `Sec-Fetch-Site: same-origin` илгээнэ.
- **Үлдсэн (клиент талд):** deep link-ээр ирсэн замыг webview-д ачаалахдаа `/api/`, `/oauth2/` угтвартай
  замыг клиент өөрөө татгалзах, брэндийн App Link prefix-ийг аль болох явцуу байлгах нь
  `native-apps/`-ийн ажил. URL-ийн параметрээр ачаалах үедээ үйлдэл хийдэг frontend хуудсууд
  (жишээ нь `?ws=`) тусдаа олдвор (frontend).
