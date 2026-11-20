# Хөгжүүлэгчийн портал (developer.*)

Гадны хөгжүүлэгч «Sign in with …» OAuth2 клиентээ бүртгэж, e-ID CA-д итгэмжлэгдсэн тал (RP) болох
өргөдлөө өгч, OIDC лавлахаа уншдаг сайт. Кодоос уншиж бичсэн (2026-11-19) — зорилго биш, одоогийн
байдал. Эх сурвалж:
[`frontends/classic/src/app/dev`](../../frontends/classic/src/app/dev/layout.tsx),
[`frontends/classic/src/features/dev/developer-console.tsx`](../../frontends/classic/src/features/dev/developer-console.tsx),
[`frontends/classic/src/shell/control-plane-host.mjs`](../../frontends/classic/src/shell/control-plane-host.mjs),
[`frontends/classic/src/features/sso-clients/api.ts`](../../frontends/classic/src/features/sso-clients/api.ts),
[`backend/internal/workspace/ssoclient`](../../backend/internal/workspace/ssoclient/ssoclient.go).

[Баримтын төв](../README.md) · [Нэвтрэлт ба эрх](../IDENTITY.md) · [App бичих](../MODULES.md) ·
[Багц](../PACKAGES.md) · [App Store](APP_STORE.md) · [Mini app](../MINI_APPS.md)

---

## Юу, хаана

`DEVELOPER_HOST` (жишээ нь `developer.gerege.mn`) дээр `/dev` замд. Консолын frame-ийг
(`portals/admin/console/console.tsx`, `DeveloperConsole`-оор) ашигладаг ч өөр session-тэй: консол `/api/platform/v1`-ээс операторыг
асууж өөрийн формоор нэвтрүүлдэг бол хөгжүүлэгчийн сайт `/api/v1/auth/me`-ээс асууж, танихгүй хүнийг
платформын e-ID нэвтрэлт рүү явуулна (`DeveloperLanding` хаалга; заавар хуудсууд нээлттэй — доор). Ганц app-тай тул rail-гүй, нэг эвхэгддэг sidebar-тай.

Хөгжүүлэгчийн сайт бол **платформын өөрийн OAuth2/OIDC provider-ийн** (`internal/workspace/ssoprovider`,
[Нэвтрэлт ба эрх](../IDENTITY.md)) клиентүүдийг удирдах газар. App Store-д app нийтлэх, Go багц бичих
энд биш — доорх «Энд байхгүй зүйл»-ийг үз.

## Хостын шийдвэр

`frontends/classic/src/proxy.ts` → `developerHostDecision(host, DEVELOPER_HOST, path)`:

| Нөхцөл | Хариу |
| --- | --- |
| `DEVELOPER_HOST` хоосон | шийдвэр гаргахгүй (`other-host`) — layout шийднэ |
| Өөр хост, зам `/dev…` | 404 (`foreign`) |
| Энэ хост, `/` | `/dev`-ийг хаяг өөрчлөхгүйгээр (rewrite) |
| Энэ хост, яг `/dev` | 308 → `/` (query хэвээр) |
| Энэ хост, `/dev`, `/login`, `/auth/eid/callback`, `/api`, `/oauth2`, `/.well-known`, `/brand` (ба доорх) | зөвшөөрнө, CSP-тэй |
| Энэ хост, бусад | 404 |

Консолын бусад app-аас (мониторинг, DWH) ялгаа нь: энэ хост `/login`, `/api`, authorization server-ийн
цэгүүдийг өөрөө үйлчилнэ. Учир нь түүний session бол платформынх (e-ID нэвтрэлт), cookie нь host-only —
өөр хостын API-г credentialed дуудах биш, энэ хост дээрээ нэвтэрнэ (`control-plane-host.mjs`-ийн тайлбар).
`/auth/eid/callback` — бүртгэлтэй хуудаснаас энд дамжуулсан e-ID буцалт.

`app/dev/layout.tsx` дахин шалгана: хост таарахгүй бол `notFound()`; `DEVELOPER_HOST` хоосон бол
**production-д сайт байхгүй**, development-д ямар ч хост дээр нээгдэнэ. Layout-ийн 404 нь stream
эхэлсний дараа 200 болж ирж магадгүй тул middleware түрүүлж хариулдаг.

## Тохиргоо

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
| --- | --- | --- | --- |
| `DEVELOPER_HOST` | `frontends/classic/src/proxy.ts`, `app/dev/layout.tsx` | анхдагчгүй | Сайтын хост. Хоосон бол production-д байхгүй |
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
шалгаж, байхгүй бол платформын e-ID нэвтрэлт рүү явуулна (`developer-console.tsx`, `ConsoleSession`).

`developer.gerege.mn` нь `gerege.mn`-ээр нэвтэрдэг — суулгац **өөрөө өөрийн provider**:

- `SSO_CLIENT_ISSUER` нь өөрийн origin-той (`SSO_ISSUER`, эс бөгөөс `PUBLIC_ORIGIN`) тэнцүү бол
  `Config.SelfIssued = true` (`ssoclient.go`).
- Тэгвэл id_token-ий `sub` нь манай өөрийн user id: хүнийг түүгээр нь олж, хоёр дахь бүртгэл нээхгүй,
  identity-г холбоно (`identity/sso_accounts.go`).
- Flow cookie нь эхлэх ба буцах газар ижил хост байх ёстой тул нэвтрэлт callback-ийн хост дээр эхэлнэ
  (`SsoStartURL`, `identity/sso.go`) — өөрөө provider болсон суулгацад энэ нь платформын origin биш.

Federation асаалттай үед локал нэвтрэлт хаагдана (`sso_required`, 403, `start_url`-тэй) — зөвхөн
`SSO_CLIENT_LOCAL_LOGIN=true` нээж үлдээнэ. Provider унавал энэ нь буцах цорын ганц зам.

## Нийтийн хуудсууд (нэвтрэлтгүй)

Docs сайтын жишгээр олон хуудас: нийтлэг frame ([`developer-site.tsx`](../../frontends/classic/src/features/dev/developer-site.tsx)) —
толгой мөрөнд хэсгүүд жинхэнэ хуудас (`aria-current`), «Баримт бичиг ↗» docs сайт руу, хэл, «Нэвтрэх» эсвэл
нэвтэрсэн бол «Консол»; footer. `DeveloperConsole` эдгээр замыг `me`-г хүлээлгүй, нэвтэрсэн эсэхээс үл хамааран
frame-д нь зурна (`DEV_GUIDES`).

| Зам | Хуудас | Юу |
| --- | --- | --- |
| `/` (нэвтрээгүй) | Нүүр ([`developer-landing.tsx`](../../frontends/classic/src/features/dev/developer-landing.tsx)) | Хэнд, нэвтэрсний дараах дэлгэцүүд, дөрвөн алхам, заавар бүрийн карт, docs ба танилцуулга руу |
| `/dev/start` | Эхлэх | Апп бүртгэхээс эхний нэвтрэлт хүртэл — алхам, код |
| `/dev/oidc` | OAuth2 · OIDC | Discovery, endpoint, grant, scope, token, түлхүүр — лавлах |
| `/dev/eid` | e-ID | CA-д RP болох, AUTH ба SIGN, нэвтрэх замууд, SDK |
| `/dev/build` | Апп бүтээх | Хатуу дүрэм, локал / App Store / багц апп, `pkg/nexus`, mini app, AI холбогч |

**Баримт бичиг docs сайтад.** `app/dev/layout.tsx` `DOCS_HOST`-оос `docsBase` (`https://<DOCS_HOST>`) гаргаж
дамжуулна; нийтийн хуудсуудын «Баримт» холбоос бүр (`DocLink`) `<docsBase>/docs/<slug>` руу, консолын дээд мөрний
«Баримт» `<docsBase>/docs/systems-developer` руу. `DOCS_HOST` хоосон бол консол хуучнаараа `/dev/docs`.

## Дэлгэцүүд

| Зам | Цэс | Юу хийдэг |
| --- | --- | --- |
| `/dev` | Тойм | Мэндчилгээ, OAuth2 клиентийн тоо, CA өргөдлийн тоо, OIDC issuer, хурдан холбоос |
| `/dev/apps` | Миний аппууд | OAuth2 клиент: үүсгэх, засах, устгах, secret солих |
| `/dev/apps/keys` | API түлхүүр | Машин хоорондын түлхүүр — `client_credentials`-ийн confidential клиент |
| `/dev/apps/redirects` | Буцах хаягууд | `redirect_uris`, `post_logout_redirect_uris` |
| `/dev/apps/scopes` | Хамрах хүрээ | Боломжит scope ба grant type (`/sso-clients/scopes`) |
| `/dev/apps/signing-keys` | Гарын үсгийн түлхүүр | Provider-ийн id_token түлхүүрүүд (`kid`, алгоритм, идэвхтэй/тэтгэвэрт), `jwks_uri` |
| `/dev/apps/audit` | Хэрэглээ | Клиент бүрийн идэвхтэй access/refresh token, зөвшөөрсөн хэрэглэгч; token цуцлах, зөвшөөрөл буцаах |
| `/dev/ca` | e-ID CA | RP болох өргөдөл ба «Миний өргөдлүүд» |
| `/dev/inbox` | Мэдэгдэл | Хүний аппуудын мэдэгдэл (`GET /me/notifications`) — `/account/messages/inbox` энэ хост дээр байхгүй тул |
| `/dev/workspace` | Ажлын талбар | Аль байгууллагад ажиллах: клиент ба түлхүүр байгууллагынх тул session-ийн байгууллагыг солих, хуулийн этгээдгүй бол sandbox нээх |
| `/dev/docs` | Баримт | Docs сайт ба заавар руу карт, гарын авлага (`BRAND_DOCS_URL`), OIDC цэгүүд, scope-ууд, e-ID, SDK |

Цэсгүй: `/dev/account` — «Миний бүртгэл» (нэр, и-мэйл, байгууллага; `GET /auth/me`), frame-ийн данс
цэснээс.

`/dev/apps/*` нь цөмийн хадгалсан `app/(apps)/apps/sso-clients/*` дэлгэцүүдийг дахин экспортолдог —
нэг дэлгэц, хоёр хаяг. Хуучин `developer_portal` app id/slug нь `sso_clients`/`sso-clients` болж
нэрлэгдсэн (`platform/appid`).

## OAuth2 клиент

[`features/sso-clients/api.ts`](../../frontends/classic/src/features/sso-clients/api.ts) (`/api/v1/sso-clients/…`):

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

## e-ID CA-д RP өргөдөл

`/dev/ca` нь `POST /api/v1/me/rp-applications`-ээр өргөдөл илгээж, `GET`-ээр өөрийнхөө
өргөдлүүдийг (дугаар, байгууллага, зорилго, төлөв, огноо, татгалзсан бол тэмдэглэл) шинэ нь эхэндээ
харуулна. Өргөдлийг Nexus өөрөө хадгална (`registry.rp_applications`, одоо `00169_baseline.sql`-д): мөр нь
байгууллагынх биш, нэвтэрсэн хүнийх (`user_id`, `person_isolation`). Талбарууд (snake_case JSON):

- `org_name`, `org_register`, `contact_name`, `contact_email` (заавал, и-мэйл шалгагдана);
  `contact_phone`, `website` (сонголт);
- `purpose`: `AUTH`, `SIGN`, эсвэл `AUTH,SIGN`;
- `callback_hosts` (App2App буцах host-ууд), `cert_subject` (mTLS клиент сертификатын subject), `note`
  (сонголт).

Утгууд trim хийгдэж, баганын уртаар хязгаарлагдана. Нэг хүн зэрэг 10-аас олон `PENDING` өргөдөлтэй
байж болохгүй (11 дэх нь 429). Хариунд өргөдлийн дугаар (`ca_application_id`, `RP-XXXXXXXXXX`) ирнэ.

**Хянах нь операторын консолд**: «RP өргөдөл» (`/cp/rp-applications`) — цэсгүй, консолын «Ирсэн»
(`/cp/inbox`) шийдэх өргөдлийг жагсааж тэндээс нээнэ — `GET /api/platform/v1/rp-applications?status=`-аар төлөвөөр шүүж, `POST
/api/platform/v1/rp-applications/{id}/decision` (`{"decision": "APPROVED"|"REJECTED", "note": ""}`)-аар
нэг удаа шийднэ — шийдсэнийг дахин шийдвэл 409. Унших нь `tenant.read`, шийдэх нь `tenant.create`
чадвар; шийдвэр бүр `operator_audit`-д `rp_application.decide` болж бичигдэнэ. Хөгжүүлэгч төлөв ба
тэмдэглэлийг `/dev/ca`-аас харна. Хүн өөрийн өргөдлийг зөвшөөрч чадахгүй: тенантын роль төлөвийн
баганад INSERT, UPDATE эрхгүй.

Энэ нь сертификат гаргаж өгдөггүй, зөвхөн өргөдөл ба шийдвэр; CA талд RP-г бүртгэх нь тусдаа алхам.
e-ID-ийн талаар [EID.md](EID.md), гарын үсгийн талаар [../SIGNING.md](../SIGNING.md).

## Баримт ба SDK

`/dev/docs`: `BRAND_DOCS_URL` байвал гарын авлага эхэнд (ихэнх интегратор OIDC цэг биш гарын
авлага хайдаг), дараа нь `/sso-clients/endpoints` ба `/sso-clients/scopes`-оос OIDC
цэгүүд, scope-ийн тайлбар (`mn` хэлэнд `description_mn`), e-ID тайлбар, SDK холбоосууд (iOS, Android,
`<eid host>/.well-known/eid`, Gerege wallet, desktop). CA-ийн хаяг тохируулсан identity service-ийг
дагана (`brand.eid`). Ачаалж чадахгүй бол «Баримт бичгийн мэдээллийг ачаалж чадсангүй» анхааруулга.

## Энд байхгүй зүйл

- **App Store-д app нийтлэх** — каталог `catalog/apps.json`-оос `publish-catalog`-оор registry-ийн
  review дараалалд очно ([App Store](APP_STORE.md)).
- **App бичих, Go багц** — [App бичих](../MODULES.md), [Багц](../PACKAGES.md).
- **Mini app ба төлбөр** — `mn.gerege.miniapp`-ын консол цөмөөс 2026-10-30-нд гарсан; mini app-ыг
  цөм зөвхөн хүлээн авч нээнэ ([Mini app](../MINI_APPS.md)).

## Унавал / тохируулаагүй бол

| Нөхцөл | Юу болох |
| --- | --- |
| `DEVELOPER_HOST` хоосон (production) | `/dev` байхгүй — 404 |
| Session байхгүй | Платформын e-ID нэвтрэлт рүү |
| Federation асаалттай, provider унасан | Нэвтрэлт боломжгүй; `SSO_CLIENT_LOCAL_LOGIN=true` бол локал зам нээлттэй |
| `SSO_CLIENT_ISSUER` HTTPS биш эсвэл `SSO_CLIENT_ID` байхгүй (production) | Backend асахдаа алдаа өгнө (`config/production.go`) |
| `/sso-clients/apps` алдаа | Тойм дээр алдааны мөр; тоо «…» хэвээр |
| `/me/rp-applications` алдаа | Тойм дээр CA өргөдлийн тоо 0; `/dev/ca` дээр алдаа |
| `BRAND_DOCS_URL` хоосон | Гарын авлагын холбоос гарахгүй |
