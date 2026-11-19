# e-ID Mongolia

Иргэнийг таних, түүний гарын үсгийг авах үндэсний систем — энэ платформ түүний
relying party (RP). Кодоос уншиж бичсэн (2026-11-19) — зорилго биш, одоогийн байдал.

[Дэд системүүд](README.md) · [Танилт](../IDENTITY.md) · [Баримт ба гарын үсэг](../SIGNING.md) ·
[Ажиллагаа](../OPERATIONS.md) · [Runbook](../RUNBOOKS.md)

---

## Энэ платформд e-ID юу вэ

e-ID Mongolia-ийн RP API нь `https://rp.eidmongolia.mn` (CA нь `ca.eidmongolia.mn` —
гэрчилгээ, RP дуудлага биш). Nexus түүгээр таван зүйл хийнэ:

- **Нэвтрэлт** — ажлын талын `/auth/eid/*` ба консолын QR хаалга (`/api/platform/v1/session/eid/*`).
- **Холболт** — e-ID-г дансанд холбох (`/profile/identities/eid`), Google-ээр анх орсон хүний binding (`/auth/bind/eid/*`).
- **Гарын үсэг** — PDF (PAdES) ба цэвэр SHA-256 digest, PIN2-оор.
- **Байгууллагын төлөөлөл** — иргэн аль байгууллагын нэрийн өмнөөс зурж болох.
- **Иргэний PKI бүртгэл** — өөрийн гэрчилгээ, төхөөрөмж, үйл ажиллагаа (`eidrp.Client.PersonPKI`).

Үйлчилгээ үзүүлэгчийг нэг хувьсагч `EID_PROVIDER` сонгоно (`backend/internal/platform/config/eid.go`);
одоо ганц утга `eidmongolia`. CA, иргэний апп, иргэний таних нэр гурав хамт явдаг тул base URL ба нэрийг
тусад нь тохируулж зөрүүлэх боломж өгдөггүй. Gerege ID (`ca.gerege.mn`) 2026-09-25-нд хаагдсан; `gerege`
одоо үл мэдэгдэх утга — анхдагч руу нэг WARN-тай буцна.

| Багц | Үүрэг |
| --- | --- |
| `backend/internal/platform/eid` | e-ID баталсан иргэний төрөл (`EIDIdentity`), ETSI тодорхойлогч `PersonEtsi` (`PNOMN-…`), `OrgEtsi` (`NTRMN-…`), audit-д дугаар хадгалахгүй `AuditRef` |
| `backend/internal/platform/eid/rp` | RP клиент: initiate, poll, төлөөлөл, PKI, device link, хариуны баталгаажуулалт |
| `backend/internal/platform/eid/rp/trust` | Embedded гинж (CA репогийн `pki/chain/` 01–05) |
| `backend/internal/platform/eid/flow` | Session-ийг эхлүүлсэн клиенттэй нь холбох flow token |
| `backend/internal/platform/eid/sign` | Гарын үсгийн ёслол: digest ба PAdES |
| `backend/internal/workspace/identity/eid` | Нэвтрэлтийн үйлчилгээ (`EIDService`), mock, decoy |
| `backend/internal/workspace/identity/eidmongolia` | Гарын үсэг, төлөөлөл, PKI-ийн нэг гадаргуу; төлөвийг Postgres-д хадгална |
| `backend/internal/workspace/signing` | HSM ба e-ID рэйлүүд, `nexus.Signer` — [SIGNING.md](../SIGNING.md) |

Клиент нь `platform` давхаргад: ажлын тал ба консол хоёулаа e-ID-ээр нэвтрүүлдэг, харин нэг plane нөгөөгийнхөө
e-ID клиентийг import хийж болохгүй. `eidrp` нь өмнө нь `open-gerege-core/pkg/eid` байсан: e-ID person
block-д `geID` нэмэхэд номын сан өөр репогийн хувилбарыг хүлээлгэсэн тул ашигладаг цөөн дуудлагаа энд авчирсан.

## Wire дуудлагууд

Протокол — e-ID Mongolia v3 (Smart-ID-тэй нийцтэй, ACSP_V2). Base нь `EID_BASE_URL`, эс бөгөөс
үйлчилгээ үзүүлэгчийн хаяг; `/v3` залгаваргүй (2026-09-29-өөс тэнд 404).

```
POST {base}/authentication/device-link/anonymous            QR / same-device нэвтрэлт
POST {base}/authentication/notification/etsi/PNOMN-{civil}  регистрээр push
GET  {base}/session/{id}?timeoutMs=25000                    long-poll
GET  {base}/organization/representations/etsi/{personEtsi}  иргэний төлөөлдөг байгууллагууд
GET  {base}/person/summary/etsi/{personEtsi}                 мөн /certificates/etsi/…, /devices/etsi/…,
                                                             /rp/activity/etsi/…, /person/children/etsi/…
POST {base}/signature/notification/etsi/{PNOMN-…}           digest-ийн гарын үсэг (RAW_DIGEST_SIGNATURE)
```

PDF-ийн ёслол (certificate choice, linked PIN2, `/pdf/signatures` бүртгэл) e-ID-ийн Go SDK
(`github.com/gerege-systems/eid-mongolia-sdk-go` v0.27.0, `backend/go.mod`)-аар явна — `backend/internal/platform/eid/sign/pades.go`.

- **Нэвтрэх эрх.** `Authorization: Bearer <EID_RP_SECRET>`; RP өөрийгөө body-д (`relyingPartyUUID`,
  `relyingPartyName`) нэрлэнэ. Нууц хоосон бол header илгээхгүй (RP registry-гүй CA).
- **mTLS.** CA RP-д `require_mtls` асаасан бол `EID_CLIENT_CERT_FILE` + `EID_CLIENT_KEY_FILE`
  (`config.EIDTransport`, нэвтрэлт ба гарын үсэг нэг transport). Production хагас, уншигдахгүй
  эсвэл хугацаа дууссан хостой асахгүй (`validateEIDClientCert`).
- **Хязгаар.** HTTP timeout 30 с (e-ID poll-ыг 25 с барина), хариу 256 KiB-аас ихгүй.
- **Төлөв.** e-ID `RUNNING`/`COMPLETE` гэж хэлээд үр дүнг `result.endResult`-д тавина. `eidrp`
  дөрвөн төлөв болгоно: `OK` → `COMPLETE`, `TIMEOUT` → `EXPIRED`, бусад (`USER_REFUSED*`, `WRONG_VC`…)
  → `REFUSED`. Session-ий 404 ч `EXPIRED` — дууссан session-ийг e-ID мартдаг.
- **Initiate-ийн 4xx** нь `ErrInitiateRejected` — иргэний алдаа (буруу регистр), 5xx-ээс тусдаа.

## Нэвтрэх замууд

| Зам | Эхлэл | Юу болох вэ |
| --- | --- | --- |
| QR (өөр төхөөрөмж) | `POST /api/v1/auth/eid/start`, callback-гүй | Дэлгэц QR харуулна; v3-д `POST /auth/eid/qr`-оос секунд тутам шинэ кадр |
| Web2App | `start` + `callback_url` = `PUBLIC_ORIGIN/auth/eid/callback` | Утасны хөтөч e-ID апп нээж, апп буцаана |
| App2App | `start` + native scheme (`EID_APP_CALLBACKS`-д яг таарах) | Native апп e-ID апп руу шилжээд буцна |
| Push | `POST /api/v1/auth/eid/start-id` | e-ID тухайн регистрийн төхөөрөмж рүү хүсэлт илгээнэ |

**Device link (`EID_DEVICE_LINK_MODE`).** Анхдагч `v3`: холбоос бүр өөрийн төрөл ба `authCode`
(CA-ийн `sessionSecret`-ээр HMAC-SHA256)-тэй, QR нь `elapsedSeconds`-тэй тул хуулбар нь секундын дотор
хуучирна. CA 2026-10-02-оос зөвхөн v3 холбоос нээдэг. `sessionSecret` нь `INTEGRATION_ENCRYPTION_KEY`-ээр
битүүмжлэгдэж хадгалагдана (`security.Sealer`); түлхүүргүй бол QR нэвтрэлт унана. `legacy` — хуучин статик
`…/dl?sessionId=…&vc=…`, зөвхөн түүнийг дэмждэг CA-д. v3-д same-device холбоос зөвхөн callback-тай session-д
гарна, тиймээс binding, профайлын холболт, консол утсан дээр callback илгээнэ (`SameDeviceReturns`).

**Same-device буцалт.** e-ID апп буцах хаягт `user_challenge_verifier` залгана; `SHA-256`-ийн base64url нь
гарын үсэг зурсан `userChallenge`-тэй таарах ёстой (`eidrp.UserChallengeMatches`) — өөр хүний эхлүүлж
илгээсэн холбоос биш, зөвшөөрсөн төхөөрөмжөөс ирснийг баталдаг. Дэлгэрэнгүй: [IDENTITY.md](../IDENTITY.md).

**Push-ийн хамгаалалт.** Регистр бүрд нэг IP-ээс 10 минутад 3, бүх IP-ээс 10 (`push_limit.go`). e-ID
регистрийг татгалзвал (`ErrInitiateRejected`) хариу нь **decoy** session — ижил талбар, ижил flow token,
хэзээ ч дуусахгүй poll (`eid/decoy.go`, 10 мин RUNNING) — ингэснээр endpoint аль регистр бүртгэлтэйг
хэлдэг oracle болохгүй. e-ID хүрэхгүй (5xx, timeout) бол decoy биш, 502.

Нэвтрэлт `ADVANCED` гэрчилгээ хүснэ (`EID_CERT_LEVEL`): `QUALIFIED` шаардвал ихэнх иргэн
«сервертэй холбогдож чадсангүй» гэж харна. Утсан дээрх текст `EID_DISPLAY_TEXT`, 60 тэмдэгт (rune-ээр таслана).

## Flow token

`session_id` QR дотор ил тул түүгээр дангаараа session дуусгах боломжгүй (`backend/internal/platform/eid/flow`).
Start бүр 32 байтын токен үүсгэнэ: хөтөчид HttpOnly `gerege_eid_flow` cookie, native клиентэд хариуны
`flow_token` (poll-д буцааж илгээнэ). Зөвхөн SHA-256 нь `registry.eid_flows`-д, 15 минут. Эхний дуусгалт
мөрийг атомаар зарцуулна — давтан poll 403. Токенгүй poll CA-аас асуухаас өмнө татгалзагдана. Холболт
ба binding-ийн flow `link:` / `bind:` угтвартай тусдаа түлхүүрээр бичигдэнэ, тиймээс нэвтрэх гэж
эхлүүлсэн session-ийг холболт болгон дуусгахгүй. Өөрийн талын алдаа (DB) гарвал `Reopen` flow-г буцааж өгнө.

## Хариуны баталгаажуулалт ба trust root

`endResult == "OK"` бол TLS + bearer нууцаар ирсэн JSON талбар — CA-ийн оронд хариулж чадах хэн ч бичиж
чадна. Тиймээс `eidrp/verify.go` зөвшөөрөгдсөн session бүрийг шалгана:

1. Гэрчилгээ embedded гинжээр үндэсний root (01) руу хүрнэ.
2. Шууд олгосон CA нь **иргэний issuer allowlist**-д (анхдагч зөвхөн 04 — e-ID Mongolia Issuing CA,
   SKI `b8a37f2c64ad677912db7d9e34f246358a2fb909`). 05 (Organization Issuing CA) мөн root дор clientAuth
   гэрчилгээ олгодог тул гинж хүрэх нь хангалтгүй.
3. Нэвтрэлтийн гэрчилгээ, хүссэнээс багагүй түвшин (`ADVANCED` < `QUALIFIED` = `QSCD`).
4. Түлхүүр нь ACSP_V2 payload-ыг зурсан — энэ платформын өөрийн `rpChallenge`, нэр, interactions, callback
   (`eidrp/acsp.go`, CA-ийн builder-ийн байт-байтаар хуулбар).
5. Person block-ийн civil id нь гэрчилгээний subject serial (`PNOMN-…`)-тай таарна.

Илгээсэн утгууд session тус бүрээр `PendingStore`-д (платформ DB-д, 15 мин) хадгалагдана — restart эсвэл
өөр replica poll хийсэн ч шалгалт ажиллана.

| `EID_VERIFY_RESPONSE` | Шалгалт амжилтгүй бол |
| --- | --- |
| `enforce` | Poll алдаа буцаана, иргэн нэвтрэхгүй |
| `warn` (анхдагч) | WARN лог, `VerifiedStatus=false`-тайгаар нэвтэрнэ |
| `off` | Шалгахгүй |

Production-д `EID_RP_UUID` тавьсан бол `enforce`-оос өөр утгатай API **асахгүй**; `warn`-ыг зөвхөн
`EID_VERIFY_RESPONSE_ALLOW_WARN=true` зөвшөөрнө (асах бүрд ERROR). Консолоос дараа нь тавьсан RP-д ч
ижил дүрэм (`config.EIDVerificationAllowed`). Шилжих дараалал: [OPERATIONS.md](../OPERATIONS.md).

Staging CA: `EID_ROOT_CA_PEM` (inline, `\n`) эсвэл `EID_ROOT_CA_FILE` нэмэлт anchor, хамт
`EID_CITIZEN_ISSUER_SKIS` (анхдагчийг **солино**). Trust store-ыг ганц газар — `config.EIDTrustStoreFromEnv`
— нэвтрэлт ба гарын үсэг хоёуланд барина.

## Гарын үсгийн ёслол (PAdES)

`backend/internal/platform/eid/sign`. e-ID 2026-10-д `/signature/stamp`-ийг хассан тул PDF e-ID-д очихгүй:

1. Иргэний утсанд гарын үсгийн гэрчилгээ сонгуулах хүсэлт (PIN-гүй).
2. Сонгосон гэрчилгээгээр `pades.Prepare`, DTBS-ийг ЯГ тэр төхөөрөмж рүү PIN2-оор.
3. Гарын үсгийг `eidrp.VerifySignedDigest` шалгана: гинж, SIGN профайл, `QUALIFIED`, энэ серверийн өөрийн
   digest дээрх гарын үсэг, эхлүүлсэн иргэн. Нэвтрэлтээс ялгаатай нь `warn`/`off` **байхгүй**.
4. Татахад `pades.Complete` (TSA + OCSP/CRL → PAdES-BASELINE-LT) ба e-ID-д бүртгэл (`/verify` хуудас).

Digest ёслол (`InitDigest`) 1–2-ыг алгасна: утсан дээр зөвхөн `displayText` харагдах тул дуудагч тэр текст
юуг зөвшөөрч байгааг үнэн бичих үүрэгтэй. Гарын үсэг `QUALIFIED` хүснэ (`EID_SIGN_CERT_LEVEL`): `ADVANCED`
зөвшөөрвөл баталгаажсан гарын үсэг биш зүйл чимээгүй үүснэ. Ажиллаж буй төлөв 30 мин (e-ID-ийн `expiresAt`-аас),
баталгаажсан гарын үсэг `StampWindow` = 24 цаг хадгалагдана. Апп-д харагдах байдал: [SIGNING.md](../SIGNING.md).

## Байгууллагын төлөөлөл

Байгууллагыг `NTRMN-<регистр>` (`eid.OrgEtsi`) гэж нэрлэнэ. Эрхийг гэрчилгээнээс биш e-ID-ээс шууд уншина
(`Representations`) — өчигдөр огцорсон захирал өчигдрийн гэрчилгээг хэвээр барьж байдаг. 404 нь «хэнийг ч
төлөөлдөггүй» (хоосон жагсаалт). Ёслол эхлэхээс өмнө төлөөлөл шалгагдаж, олдохгүй эсвэл e-ID 403 өгвөл
`ErrNotRepresentative`; e-ID баталсан `claimedRole` гарын үсэгт, `onBehalfOf` PIN2 session-д орно. Түлхүүр
нь хэвээр иргэнийх — энэ нь төлөөллийн бичлэг, байгууллагын тамга биш.

## Орчны хувьсагч

| Хувьсагч | Хаана уншдаг | Утга / анхдагч | Тайлбар |
| --- | --- | --- | --- |
| `EID_PROVIDER` | `platform/config/eid.go` | `eidmongolia` | Frontend ч уншина — хоёуланг нь хамт солино |
| `EID_BUTTON` | `frontends/classic/src/shell/brand-env.ts` | `secondary` | e-ID нэвтрэх товчны загвар: `primary` — цэнхэр, «Нэвтрэх» →; `secondary` — цагаан, «e-ID Mongolia»; `small` — хар цэнхэр, «e-ID Нэвтрэх», 44px. Зөвхөн нэвтрэх хуудасны виджет (`public/eid-login.js`); нүүрний header-т үргэлж цэнхэр товч |
| `EID_BASE_URL` | `config.EIDBaseURL` | `https://rp.eidmongolia.mn` | `/v3`-гүй |
| `EID_RP_UUID`, `EID_RP_SECRET` | `platform/credentials` | хоосон | Консолын `eid.rp_uuid` / `eid.rp_secret` env-ээс давуу; солигдоход клиент restart-гүй шинэчлэгдэнэ |
| `EID_RP_NAME` | `identity/eid`, `eidmongolia` | нэвтрэлтэд `Gerege Nexus`, гарын үсэгт брэндийн нэр (`config.BrandName`) | Утсан дээрх RP нэр |
| `EID_CERT_LEVEL` | `identity/eid/eid.go` | `ADVANCED` | Нэвтрэлтийн доод түвшин |
| `EID_DISPLAY_TEXT` | `identity/eid/eid.go` | `Gerege Nexus-д нэвтрэх` | Нэвтрэх үеийн текст |
| `EID_VERIFY_RESPONSE` | `identity/eid/env.go`, `config/production.go` | `warn` | `enforce` / `warn` / `off` |
| `EID_VERIFY_RESPONSE_ALLOW_WARN` | `config/production.go` | `false` | Production-д `warn` зөвшөөрөх |
| `EID_ROOT_CA_PEM` / `_FILE` | `config/eidtrust.go` | — | Нэмэлт anchor |
| `EID_CITIZEN_ISSUER_SKIS` | `config/eidtrust.go` | 04-ийн SKI | Иргэний issuer allowlist |
| `EID_ACSP_SCHEME_NAME` | `identity/eid/env.go` | `smart-id` | CA-ийн `acsp_scheme_name` |
| `EID_DEVICE_LINK_MODE` | `identity/eid/env.go` | `v3` | `v3` / `legacy` |
| `INTEGRATION_ENCRYPTION_KEY` | `platform/security` | — | v3-ийн `sessionSecret`-ийг битүүмжилнэ |
| `EID_CLIENT_CERT_FILE`, `EID_CLIENT_KEY_FILE` | `pkg/nexus` (`config/eid.go` шалгана) | — | RP mTLS; хамт тавина |
| `EID_APP_CALLBACKS` | `identity/handlers.go` | — (compose: `gerege-nexus://auth`) | Native callback, яг таарах, таслалаар |
| `EID_ACCOUNT_KEY` | `accounts/eid_account.go` | `EID_RP_SECRET` | e-ID дансны синтетик хаягийн HMAC түлхүүр — [OPERATIONS.md](../OPERATIONS.md) |
| `EID_SIGN_BASE_URL` | `eidmongolia.go` | `EID_BASE_URL` | Гарын үсгийн base |
| `EID_SIGN_CERT_LEVEL` | `eidmongolia.go` | `QUALIFIED` | Гарын үсгийн доод түвшин |
| `EID_SIGN_DISPLAY_TEXT` | `eidmongolia.go` | — | PIN2-ын дээрх текст |
| `EID_MOCK_MODE`, `EID_SIGN_MOCK_MODE` | `config.MockEnabled` | `false` | Доорх хэсэг |
| `EID_MOCK_APPROVE_AFTER` | `identity/eid/mock.go` | хоосон | Mock session өөрөө батлагдах хугацаа (Go duration). Хоосон бол хэзээ ч өөрөө батлагдахгүй — «Dev нэвтрэх»-ийг хүлээнэ |

## Mock горим

`config.MockEnabled` mock-ыг хэзээ ч далд асаадаггүй — флаг `true`/`1`/`yes` гэж хэлсэн үед л.
`docker-compose.yml` болон `make dev-backend` локал хөгжүүлэлтэд `EID_MOCK_MODE`-ийг анхдагчаар `true` болгоно.

- `EID_MOCK_MODE` — mock rail бүхэлдээ: дурын регистр (хоосон бол `AA90010111`) «Баталгаажсан Иргэн» болж
  нэвтэрнэ, код `2026`. Session бодит утсыг хүлээдэг шиг хөгжүүлэгчийн зөвшөөрлийг хүлээнэ: QR-тай дэлгэц бүр
  (e-ID widget, `EIDLogin`, kiosk) хөлдөө «Dev нэвтрэх» товчтой — `POST /auth/eid/mock-approve` (консолынх
  `/session/eid/mock-approve`) session-ийг батална. Товч зөвхөн start-ийн хариу `mock: true` үед гарна; mock rail-аас
  гадна болон production-д хоёр зам 404. `EID_MOCK_APPROVE_AFTER` өгвөл тэр хугацааны дараа өөрөө батлагдана
  (хуучин зан төлөв, DB тестүүд ашигладаг). Иргэний бичлэг (`PersonPKI`) ба төлөөлөл
  нэг `rp.Mock` client-ээс хариулна — төлөөлөл нь «Демо ХХК» (регистр `1234567`, Захирал, ADMIN), локалд
  байгууллага нээж туршихад. `EID_SIGN_MOCK_MODE`-ийг ч асаана. e-ID руу юу ч явахгүй
  (`TestTheMockRailNeverReachesTheCA`, `TestEIDMockModeKeepsRepresentationsOffTheCA`).
- `EID_SIGN_MOCK_MODE` — зөвхөн гарын үсгийн ёслол: 2 секунд `running` байгаад дуусна, баримт **өөрчлөгдөхгүй**
  буцна (PKCS#7, гинж, timestamp байхгүй). Баталгаажуулалт ажиллахгүй.

`rp.Mock` нь `rp.Client`-ийг method бүрээр нь хэрэгжүүлдэг, юу ч embed хийдэггүй: `Client`-д шинэ method нэмбэл
mock-д хариулт бичтэл compile хийгдэхгүй. e-ID client бүтээдэг үйлчилгээ бүр (`identity/eid`, `eidmongolia`) mock
горимд `rp.Mock`-ийг авна.

Production эдгээрийн аль нэгтэй **асахгүй** (`config.refuseIdentityMocks`).

## Унавал эсвэл тохируулаагүй бол

- **`EID_RP_UUID` хоосон.** `EIDService.Mode()` = `unconfigured`, `QRReady()` худал. Гарын үсэгт UUID ба нууц
  хоёулаа хэрэгтэй — үгүй бол `nexus.Signer.Enabled()` худал, `/esign` `EID_NOT_CONFIGURED`. Production-ийн
  `EID_VERIFY_RESPONSE`, trust store-ын шалгалтууд RP байхгүй бол асуугдахгүй.
- **e-ID хүрэхгүй.** Start 502 «… session could not be started», нэвтрэлтийн poll 502 «session check failed»
  (шалтгаан WARN логт). Гарын үсгийн poll-ын түр алдаа ёслолыг унагахгүй — `running` хэвээр, дараагийн poll давтана.
- **Баталгаажуулалт амжилтгүй.** `enforce`-д нэвтрэхгүй; гарын үсэг `failed`.
- **Trust store бүтэхгүй.** Production RP-тэй бол асахгүй. Бусад үед нэвтрэлт шалгалтгүй (`off`) ажиллаж ERROR
  лог бичнэ, гарын үсэг бүр хаалттай унана.
- **TSA эсвэл OCSP/CRL унасан.** `ErrStampUnavailable` — гарын үсэг 24 цаг хадгалагдаж, дахин дуудахад PIN2-гүй
  дуусна. e-ID-ийн бүртгэл амжилтгүй бол PDF өгөгдөж, дараагийн татахад дахин бүртгэнэ.
- **Gerege Core хүрэхгүй.** Session `geID`-гүй ирвэл `resolveGeID` Core-оос хайна — амжилтгүй бол `geID`-гүй
  нэвтэрнэ, нэвтрэлтийг унагахгүй.

Дуудлага бүр `external_request_duration_seconds{system="eid"}`-д хэмжигдэнэ; poll-ын p99 90 секунд бол хэвийн
(иргэн утсаа хайж байна). Дохио: [RUNBOOKS.md](../RUNBOOKS.md) — `NexusExternalSystemFailing`.

## Smoke test

Health check e-ID-д хүрдэггүй, тиймээс `/v3` 404 болоход нэвтрэлт бүр 502 байхад `/health` ногоон байсан.
`scripts/eid-smoke.sh ORIGIN` нь ширээний хөтөч шиг callback-гүй QR session эхлүүлж, 200 ба legacy эсвэл v3
`device_link_url` ирэхийг шаардана; session батлагдахгүй, CA дээр өөрөө дуусна. `.github/workflows/eid-smoke.yml`
хуваарьтай ажиллуулна.

```bash
bash scripts/eid-smoke.sh https://nexus.gerege.net
```

Унавал юу шалгах: [RUNBOOKS.md](../RUNBOOKS.md) — «e-ID sign-in smoke».
