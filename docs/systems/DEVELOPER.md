# Хөгжүүлэгчийн портал (developer.*)

Гадны хөгжүүлэгч «Sign in with …» OAuth2 клиентээ бүртгэж, eID CA-д итгэмжлэгдсэн тал (RP) болох
өргөдлөө өгч, OIDC лавлахаа уншдаг сайт. Кодоос уншиж бичсэн (2026-10-28) — зорилго биш, одоогийн
байдал. Эх сурвалж:
[`frontend/src/app/dev`](../../frontend/src/app/dev/layout.tsx),
[`frontend/src/shell/control-plane-host.mjs`](../../frontend/src/shell/control-plane-host.mjs),
[`frontend/src/features/sso-clients/api.ts`](../../frontend/src/features/sso-clients/api.ts),
[`backend/internal/workspace/ssoclient`](../../backend/internal/workspace/ssoclient/ssoclient.go).

[Баримтын төв](../README.md) · [Нэвтрэлт ба эрх](../IDENTITY.md) · [App бичих](../MODULES.md) ·
[Багц](../PACKAGES.md) · [App Store](APP_STORE.md) · [Mini app](../MINI_APPS.md)

---

## Юу, хаана

`DEVELOPER_HOST` (жишээ нь `developer.gerege.mn`) дээр `/dev` замд. Консолын frame-ийг
(`components/cp/Console.tsx`) ашигладаг ч өөр session-тэй: консол `/api/platform/v1`-ээс операторыг
асууж өөрийн формоор нэвтрүүлдэг бол хөгжүүлэгчийн сайт `/api/v1/auth/me`-ээс асууж, танихгүй хүнийг
платформын eID нэвтрэлт рүү явуулна. Ганц app-тай тул rail-гүй, нэг эвхэгддэг sidebar-тай.

Хөгжүүлэгчийн сайт бол **платформын өөрийн OAuth2/OIDC provider-ийн** (`internal/workspace/ssoprovider`,
[Нэвтрэлт ба эрх](../IDENTITY.md)) клиентүүдийг удирдах газар. App Store-д app нийтлэх, Go багц бичих
энд биш — доорх «Энд байхгүй зүйл»-ийг үз.

## Хостын шийдвэр

`frontend/src/proxy.ts` → `developerHostDecision(host, DEVELOPER_HOST, path)`:

| Нөхцөл | Хариу |
| --- | --- |
| `DEVELOPER_HOST` хоосон | шийдвэр гаргахгүй (`other-host`) — layout шийднэ |
| Өөр хост, зам `/dev…` | 404 (`foreign`) |
| Энэ хост, `/` | 308 → `/dev` |
| Энэ хост, `/dev`, `/login`, `/api`, `/oauth2`, `/.well-known`, `/brand` (ба доорх) | зөвшөөрнө, CSP-тэй |
| Энэ хост, бусад | 404 |

Консолын бусад app-аас (мониторинг, DWH) ялгаа нь: энэ хост `/login`, `/api`, authorization server-ийн
цэгүүдийг өөрөө үйлчилнэ. Учир нь түүний session бол платформынх (eID нэвтрэлт), cookie нь host-only —
өөр хостын API-г credentialed дуудах биш, энэ хост дээрээ нэвтэрнэ (`controlPlaneHost.mjs`-ийн тайлбар).

`app/dev/layout.tsx` дахин шалгана: хост таарахгүй бол `notFound()`; `DEVELOPER_HOST` хоосон бол
**production-д сайт байхгүй**, development-д ямар ч хост дээр нээгдэнэ. Layout-ийн 404 нь stream
эхэлсний дараа 200 болж ирж магадгүй тул middleware түрүүлж хариулдаг.

## Тохиргоо

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
| --- | --- | --- | --- |
| `DEVELOPER_HOST` | `frontend/src/proxy.ts`, `app/dev/layout.tsx` | анхдагчгүй | Сайтын хост. Хоосон бол production-д байхгүй |
| `DEVELOPER_CONSOLE_ORIGIN` | `internal/workspace/ssoprovider` (`EnsureConsoleClient`) | хоосон — юу ч хийхгүй | Тавибал ачаалахад хөгжүүлэгчийн консолыг PKCE-тэй нийтийн OAuth2 клиент болгон бүртгэнэ: redirect `<origin>/auth/callback`, logout `<origin>/`. Origin өөрчлөгдвөл redirect URI-г дагуулж шинэчилнэ |
| `DEVELOPER_CONSOLE_CLIENT_ID` | мөн тэнд | `gerege-developer-console` | Тэр клиентийн ID. Эзэмшигч байгууллага нь `SSO_DEFAULT_CLIENT_TENANT` (анхдагч `demo`); байгууллага байхгүй бол бүртгэлийг алгасна |
| `SSO_CLIENT_ISSUER` | `ssoclient.ConfigFromEnv` | хоосон = federation унтраалттай | Нэвтрэлтийг өөр provider-т шилжүүлнэ |
| `SSO_ISSUER`, `PUBLIC_ORIGIN` | `ssoclient.ConfigFromEnv` | — | Өөрийн origin; `SSO_CLIENT_ISSUER`-тэй тэнцүү бол `SelfIssued` |
| `SSO_CLIENT_ID`, `SSO_CLIENT_SECRET` | `ssoclient.ConfigFromEnv` | — | Provider дээр бүртгэгдсэн клиент. `SSO_CLIENT_ISSUER`-тэй үед production-д `SSO_CLIENT_ID` заавал (`config/production.go`) |
| `SSO_CLIENT_REDIRECT_URI` | `ssoclient.ConfigFromEnv` | `<origin>/api/v1/auth/sso/callback` | Зөвхөн origin-ийг солино, зам тогтмол |
| `SSO_CLIENT_SCOPES` | `ssoclient.ConfigFromEnv` | `openid profile email` | `openid` байхгүй бол урд нь нэмнэ |
| `BRAND_DOCS_URL` | frontend брэнд (`useBrand().docsUrl`) | хоосон | Өгвөл `/dev`, `/dev/docs`-д «Хөгжүүлэгчийн гарын авлага» холбоос; өгөөгүй бол холбоос гарахгүй |

## Хэн, яаж нэвтэрдэг

Хөгжүүлэгч бол платформын **энгийн хэрэглэгч** — оператор биш. Сайт `/api/v1/auth/me`-ээр session
шалгаж, байхгүй бол платформын eID нэвтрэлт рүү явуулна (`Console.tsx`, `ConsoleSession`).

`developer.gerege.mn` нь `gerege.mn`-ээр нэвтэрдэг — суулгац **өөрөө өөрийн provider**:

- `SSO_CLIENT_ISSUER` нь өөрийн origin-той (`SSO_ISSUER`, эс бөгөөс `PUBLIC_ORIGIN`) тэнцүү бол
  `Config.SelfIssued = true` (`ssoclient.go`).
- Тэгвэл id_token-ий `sub` нь манай өөрийн user id: хүнийг түүгээр нь олж, хоёр дахь бүртгэл нээхгүй,
  identity-г холбоно (`identity/sso_accounts.go`).
- Flow cookie нь эхлэх ба буцах газар ижил хост байх ёстой тул нэвтрэлт callback-ийн хост дээр эхэлнэ
  (`SsoStartURL`, `identity/sso.go`) — өөрөө provider болсон суулгацад энэ нь платформын origin биш.

Federation асаалттай үед локал нэвтрэлт хаагдана (`sso_required`, 403, `start_url`-тэй) — зөвхөн
`SSO_CLIENT_LOCAL_LOGIN=true` нээж үлдээнэ. Provider унавал энэ нь буцах цорын ганц зам.

## Дэлгэцүүд

| Зам | Цэс | Юу хийдэг |
| --- | --- | --- |
| `/dev` | Тойм | Мэндчилгээ, OAuth2 клиентийн тоо, CA өргөдлийн тоо, OIDC issuer, хурдан холбоос; mini app суусан бол «Mini апп ба төлбөр» карт |
| `/dev/apps` | Миний аппууд | OAuth2 клиент: үүсгэх, засах, устгах, secret солих |
| `/dev/apps/redirects` | Буцах хаягууд | `redirect_uris`, `post_logout_redirect_uris` |
| `/dev/apps/scopes` | Хамрах хүрээ | Боломжит scope ба grant type (`/sso-clients/scopes`) |
| `/dev/apps/signing-keys` | Гарын үсгийн түлхүүр | Provider-ийн id_token түлхүүрүүд (`kid`, алгоритм, идэвхтэй/тэтгэвэрт), `jwks_uri` |
| `/dev/apps/audit` | Хэрэглээ | Клиент бүрийн идэвхтэй access/refresh token, зөвшөөрсөн хэрэглэгч; token цуцлах, зөвшөөрөл буцаах |
| `/dev/ca` | eID CA | RP болох өргөдөл ба «Миний өргөдлүүд» |
| `/dev/docs` | Баримт | Гарын авлага (`BRAND_DOCS_URL`), OIDC цэгүүд, scope-ууд, eID, SDK |

`/dev/apps/*` нь цөмийн хадгалсан `app/module/sso-clients/*` дэлгэцүүдийг дахин экспортолдог — нэг
дэлгэц, хоёр хаяг. Хуучин `developer_portal` app id/slug нь `sso_clients`/`sso-clients` болж
нэрлэгдсэн (`kernel/appid`).

## OAuth2 клиент

`lib/api/sso-clients.ts` (`/api/v1/sso-clients/…`):

| Endpoint | Үйлдэл |
| --- | --- |
| `GET/POST /sso-clients/apps` | Жагсаалт / үүсгэх |
| `GET/PUT/DELETE /sso-clients/apps/{client_id}` | Нэгийг унших / засах / устгах |
| `POST /sso-clients/apps/{client_id}/rotate-secret` | Secret солих |
| `DELETE /sso-clients/apps/{client_id}/tokens` | Бүх token цуцлах |
| `DELETE /sso-clients/apps/{client_id}/consents/{user_id}` | Нэг хүний зөвшөөрлийг буцаах |
| `GET /sso-clients/scopes` | Боломжит scope ба grant type |
| `GET /sso-clients/endpoints` | OIDC цэгүүд (issuer гэх мэт) |
| `GET /sso-clients/signing-keys` | Гарын үсгийн түлхүүр, `jwks_uri` |
| `GET /sso-clients/audit` | Клиент бүрийн идэвх ба зөвшөөрлүүд |

Клиент нь `confidential` эсвэл `public`; `client_secret` зөвхөн үүсгэсэн эсвэл солисон хариунд нэг
удаа ирнэ. `post_logout_redirect_uris` нь `redirect_uris`-ийн адил яг таарч шалгагдана.

Provider-ийн дэмждэг урсгал ([Нэвтрэлт ба эрх](../IDENTITY.md)): `authorization_code` (PKCE заавал),
`refresh_token` (эргэлт), `client_credentials`. Access token opaque (`/oauth2/introspect`), id_token
RS256 JWT (`/.well-known/jwks.json`).

## eID CA-д RP өргөдөл

`/dev/ca` нь `POST /api/v1/me/rp-applications`-ээр өргөдөл илгээж, `GET`-ээр өөрийнхөө
өргөдлүүдийг (дугаар, байгууллага, зорилго, төлөв, огноо, татгалзсан бол тэмдэглэл) шинэ нь эхэндээ
харуулна. Өргөдлийг Nexus өөрөө хадгална (`registry.rp_applications`, migration 00168): мөр нь
байгууллагынх биш, нэвтэрсэн хүнийх (`user_id`, `person_isolation`). Талбарууд (snake_case JSON):

- `org_name`, `org_register`, `contact_name`, `contact_email` (заавал, и-мэйл шалгагдана);
  `contact_phone`, `website` (сонголт);
- `purpose`: `AUTH`, `SIGN`, эсвэл `AUTH,SIGN`;
- `callback_hosts` (App2App буцах host-ууд), `cert_subject` (mTLS клиент сертификатын subject), `note`
  (сонголт).

Утгууд trim хийгдэж, баганын уртаар хязгаарлагдана. Нэг хүн зэрэг 10-аас олон `PENDING` өргөдөлтэй
байж болохгүй (11 дэх нь 429). Хариунд өргөдлийн дугаар (`ca_application_id`, `RP-XXXXXXXXXX`) ирнэ.

**Хянах нь операторын консолд**: Платформ аппын «Удирдлага» бүлгийн «RP өргөдөл» (`/cp/rp-applications`)
дэлгэц `GET /api/platform/v1/rp-applications?status=`-аар төлөвөөр шүүж, `POST
/api/platform/v1/rp-applications/{id}/decision` (`{"decision": "APPROVED"|"REJECTED", "note": ""}`)-аар
нэг удаа шийднэ — шийдсэнийг дахин шийдвэл 409. Унших нь `tenant.read`, шийдэх нь `tenant.create`
чадвар; шийдвэр бүр `operator_audit`-д `rp_application.decide` болж бичигдэнэ. Хөгжүүлэгч төлөв ба
тэмдэглэлийг `/dev/ca`-аас харна. Хүн өөрийн өргөдлийг зөвшөөрч чадахгүй: тенантын роль төлөвийн
баганад INSERT, UPDATE эрхгүй.

Энэ нь сертификат гаргаж өгдөггүй, зөвхөн өргөдөл ба шийдвэр; CA талд RP-г бүртгэх нь тусдаа алхам.
eID-ийн талаар [EID.md](EID.md), гарын үсгийн талаар [../SIGNING.md](../SIGNING.md).

## Баримт ба SDK

`/dev/docs`: `BRAND_DOCS_URL` байвал гарын авлага эхэнд (төлбөр, mini app-аар ирсэн интегратор OIDC
цэг биш гарын авлага хайдаг), дараа нь `/sso-clients/endpoints` ба `/sso-clients/scopes`-оос OIDC
цэгүүд, scope-ийн тайлбар (`mn` хэлэнд `description_mn`), eID тайлбар, SDK холбоосууд (iOS, Android,
`<eid host>/.well-known/eid`, Gerege wallet, desktop). CA-ийн хаяг тохируулсан identity service-ийг
дагана (`brand.eid`). Ачаалж чадахгүй бол «Баримт бичгийн мэдээллийг ачаалж чадсангүй» анхааруулга.

## Mini app ба төлбөр

Тоймын карт зөвхөн mini app тээдэг суулгацад гарна: `GET /api/v1/miniapp/dev/apps` 404 биш
хариулбал. Цөмд тэр app байхгүй тул цөмийн өөрийн суулгацад харагдахгүй. Карт нь хөгжүүлэгчийг
байгууллагынхаа консол руу илгээнэ: «Mini апп ба төлбөр»-ийг дэлгүүрээс суулгаад апп бүртгэх — test
горим шууд нээлттэй, live нь гэрээ, байгууллагын баталгаажуулалт, review-ийн дараа.
Дэлгэрэнгүй [Mini app](../MINI_APPS.md).

## Энд байхгүй зүйл

- **App Store-д app нийтлэх** — каталог `catalog/apps.json`-оос `publish-catalog`-оор registry-ийн
  review дараалалд очно ([App Store](APP_STORE.md)).
- **App бичих, Go багц** — [App бичих](../MODULES.md), [Багц](../PACKAGES.md).
- **Mini app бүртгэл** — байгууллагын консолд, хөгжүүлэгчийн сайтад биш.

## Унавал / тохируулаагүй бол

| Нөхцөл | Юу болох |
| --- | --- |
| `DEVELOPER_HOST` хоосон (production) | `/dev` байхгүй — 404 |
| Session байхгүй | Платформын eID нэвтрэлт рүү |
| Federation асаалттай, provider унасан | Нэвтрэлт боломжгүй; `SSO_CLIENT_LOCAL_LOGIN=true` бол локал зам нээлттэй |
| `SSO_CLIENT_ISSUER` HTTPS биш эсвэл `SSO_CLIENT_ID` байхгүй (production) | Backend асахдаа алдаа өгнө (`config/production.go`) |
| `/sso-clients/apps` алдаа | Тойм дээр алдааны мөр; тоо «…» хэвээр |
| `/developer/rp-applications` алдаа | Тойм дээр CA өргөдлийн тоо 0; `/dev/ca` дээр алдаа |
| Mini app байхгүй (404) | Карт гарахгүй |
| `BRAND_DOCS_URL` хоосон | Гарын авлагын холбоос гарахгүй |
