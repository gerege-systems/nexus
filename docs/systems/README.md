# Дэд системүүд

Gerege Nexus-ийн дэд домэйн дээрх аппууд ба кодоос гадагш хүрдэг бүх систем — юунд, аль багцаар, ямар хувьсагчаар, унавал юу болох.
Кодоос уншиж бичсэн (2026-11-19) — зорилго биш, одоогийн байдал.

[Баримтын төв](../README.md) · [Архитектур](../ARCHITECTURE.md) · [Ажиллагаа](../OPERATIONS.md) ·
[Runbook](../RUNBOOKS.md)

---

## Дэд домэйн дээрх аппууд

Платформын өөрийн аппууд, тус бүр өөрийн хост дээр. Хост бүр нь `frontends/modern/src/proxy.ts`-д нэг орчны
хувьсагчаар нээгдэнэ; тохируулаагүй бол production-д 404 (нээлттэй `/docs`, `/assistants`-аас бусад нь). Дэлгэрэнгүй: [Дэд домэйнууд](SUBDOMAINS.md).

| Апп | Хост | Хувьсагч → зам | Хэнд |
| --- | --- | --- | --- |
| [Операторын консол](CONSOLE.md) | `admin.*` | `CONTROL_PLANE_HOST` → `/cp` | Оператор |
| [Дата агуулах](DWH.md) | `reports.*` | `REPORTS_HOST` → `/dwh` | Оператор (консолын session) |
| [Нөөцлөлт](BACKUPS.md) | `backups.*` | `BACKUPS_HOST` → `/backups` | Оператор (консолын session) |
| [Баримт бичиг](DOCS_APP.md) | `docs.*` | `DOCS_HOST` → `/docs` | Нээлттэй |
| [Хөгжүүлэгчийн портал](DEVELOPER.md) | `developer.*` | `DEVELOPER_HOST` → `/dev` | Хөгжүүлэгч (платформын нэвтрэлт) |
| [AI туслахын MCP хост](AI_CONNECTORS.md) | `mcp.*` | `MCP_HOST` → `/assistants` (`/mcp` нь backend) | AI туслах ба хүн (OAuth token) |

## Газрын зураг

| Систем | Юунд | Багц | Гол хувьсагч | Унасан / тохируулаагүй бол |
| --- | --- | --- | --- | --- |
| [e-ID Mongolia](EID.md) | Иргэний нэвтрэлт, e-ID холболт, баталгаажсан гарын үсэг (PAdES, digest), байгууллагын төлөөлөл | `platform/eid/rp`, `platform/eid/sign`, `platform/eid/flow`, `platform/eid` | `EID_RP_UUID`, `EID_RP_SECRET`, `EID_BASE_URL`, `EID_VERIFY_RESPONSE`, `EID_DEVICE_LINK_MODE` | RP-гүй бол e-ID нэвтрэлт, гарын үсэг унтарна (`Enabled() false`); хүрэхгүй бол start/poll 502, гарын үсгийн poll `running` хэвээр |
| [Gerege eSign HSM](ESIGN_HSM.md) | Сервер талын PDF гарын үсэг (HSM рэйл), гэрчилгээ шалгах | `platform/hsm` | `ESIGN_LOGIN_URL`, `ESIGN_SIGN_URL`, `ESIGN_TOKEN` | 502 `HSM_UNAVAILABLE`; e-ID рэйл хэвээр |
| [Gerege API Gateway](GEREGE_CORE.md) | Байгууллагыг регистрээр нээх, хүнийг хайх, иргэний `geID`; платформын и-мэйл ба SMS (утас баталгаажуулах) | `platform/geregecore`, `platform/sms` | `GEREGE_API_URL` (`https://api.gerege.mn`), `GEREGE_API_KEY` / консолын `gerege.api_key`, `GEREGE_EMAIL_SENDER_ID` | Түлхүүргүй бол `ErrNotConfigured` — байгууллага нээгдэхгүй, и-мэйл явахгүй; `geID` хайлт best effort |
| [App Store registry](APP_STORE.md) | Гарын үсэгтэй app каталог, core-ийн шинэ хувилбар, manifest илгээх | `platform/catalog`, `platform/corerelease`, `cmd/publish-catalog` | `APP_CATALOG_URL`, `APPSTORE_PUBLIC_KEY`, `APP_CATALOG_TOKEN`, `APP_CATALOG_CHANNEL`, `CATALOG_SYNC_INTERVAL`, `APPSTORE_PUBLISH_TOKEN` | URL-гүй бол file горим (`catalog/apps.json`); хүрэхгүй эсвэл гарын үсэг таарахгүй бол дискний кэш, дараа нь bundled файл |
| [AI providers](AI.md) | Copilot, яриа, орчуулга | `platform/llm/gemini`, `platform/llm` | `GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `DEEPSEEK_API_KEY`, `DASHSCOPE_API_KEY` (консолын `ai.*`) | Түлхүүргүй — `ErrNotConfigured`, бусад бүх зүйл ажиллана; түр алдаа 3 оролдлогын дараа `ErrUnavailable` |
| [AI туслахаас илгээх](AI_CONNECTORS.md) | Claude, ChatGPT, Gemini-ээс «Nexus руу явуул» (MCP) | `workspace/ssoprovider` (`connector.go`), `workspace/person` (`received.go`) | `SSO_ISSUER` | Туслах бүртгүүлж, нэвтэрч чадахгүй бол юу ч ирэхгүй; бусад нь ажиллана |
| [И-мэйл баталгаажуулалт](NOTIFY.md) | Урилга, нууц үг сэргээх, хаяг баталгаажуулах код | `platform/mailrail`, `workspace/emailverify` | `EMAIL_VERIFY_API_KEY` / `email.verify_api_key`, `EMAIL_VERIFY_BASE_URL` (`https://verify.gecloud.mn/v1/verify`) | Түлхүүргүй бол `ErrNotConfigured` — юу ч илгээгдэхгүй |
| [И-мэйл (gateway)](NOTIFY.md) | Хуваарьт тайлан, мэдэгдлийн мэйл, и-мэйл солих код | `workspace/reporting` → `platform/geregecore` | `GEREGE_API_KEY`, `GEREGE_EMAIL_SENDER_ID` | Тохиргоогүй бол тайлан үүсэж, «delivery not configured» гэж бичигдэнэ; timeout 20 с |
| [APNs](NOTIFY.md) | iOS push мэдэгдэл | `workspace/pushtokens` | `APNS_KEY_PATH`, `APNS_KEY_ID`, `APNS_TEAM_ID`, `PUSH_TOKEN_ENCRYPTION_KEY` | Гурвуулаа хоосон бол push-гүй — мэдэгдэл хонхонд үлдэнэ; хагас тохиргоо ERROR лог бичээд мөн push-гүй |
| [FCM](NOTIFY.md) | Android push мэдэгдэл | `workspace/pushtokens` | `FCM_SERVICE_ACCOUNT_PATH`, `PUSH_TOKEN_ENCRYPTION_KEY` | Хоосон бол Android push-гүй — FCM token `none` хэвээр; уншигдахгүй эсвэл буруу файл ERROR лог бичээд мөн push-гүй |
| [WNS](NOTIFY.md) | Windows desktop аппын push мэдэгдэл (toast) | `workspace/pushtokens` | `WNS_PACKAGE_SID`, `WNS_SECRET_PATH`, `PUSH_TOKEN_ENCRYPTION_KEY` | Хоёулаа хоосон бол Windows push-гүй — WNS channel `none` хэвээр; нэг нь л, эсвэл уншигдахгүй secret ERROR лог бичээд мөн push-гүй |
| Google login, SSO peer, social | Гадны OIDC/OAuth-аар нэвтрэх, дээш федерац | `workspace/ssoclient` | `GOOGLE_LOGIN_CLIENT_ID`/`_SECRET`, `SSO_CLIENT_ISSUER`, `SSO_CLIENT_ID`, `SSO_PEERS`, `SSO_PEER_<KEY>_*`; Google/Apple/Facebook/X/GitHub — консолын `auth.*` (Google-ийнх env-ээс давуу) | Тохируулаагүй товч гарахгүй; `SSO_CLIENT_ISSUER` нь production-д HTTPS байх ёстой — [IDENTITY.md](../IDENTITY.md) |
| Sentry / GlitchTip | Panic ба алдааны хяналт | `platform/telemetry` | `SENTRY_DSN`, `RELEASE_VERSION` | Хоосон бол унтраалттай (анхдагч) |
| OpenTelemetry | Trace экспорт (OTLP/HTTP) | `platform/telemetry` | `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_TRACES_SAMPLER`, `OTEL_TRACES_SAMPLER_ARG` | Хоосон бол exporter, goroutine огт үүсэхгүй — no-op span |
| GitHub / GitLab | Консолоос deploy workflow ажиллуулах, core-sync PR харах | `console/releases` | `GITHUB_DEPLOY_TOKEN`, `GITHUB_REPOSITORY`, `GITHUB_DEPLOY_WORKFLOW` (`deploy-dev.yml`), `GITHUB_SYNC_TOKEN`, `CORE_SYNC_PROVIDER`, `CORE_SYNC_REPOSITORY` | `ErrDeployNotConfigured`; шинэчлэлийн дэлгэц дутуу хувьсагчдын нэрийг хэлнэ — [OPERATIONS.md](../OPERATIONS.md) |
| Container registry | Багц app-ийн image татах | `cmd/package-runner`, `server/packagerunner` | `PACKAGE_REGISTRY_USER`, `PACKAGE_REGISTRY_TOKEN`, `PACKAGE_REGISTRIES` (`ghcr.io/gerege-systems/`) | Жагсаалтаас гадуурх registry-ийн image-ээс татгалзана — [PACKAGES.md](../PACKAGES.md) |

Багцын зам бүгд `backend/internal/` дор, `cmd/*` нь `backend/cmd/` дор. Консолын түлхүүр (`ai.*`, `gerege.*`,
`eid.*`, `email.verify_api_key`, `auth.*`, `google.*`/`dropbox.*`/`tokenhub.*`, `connector.*`) нь
`backend/internal/platform/credentials`-д
бүртгэлтэй: DB дэх утга env-ээс давуу, дуудлага бүрд уншигдана.

## Дүрэм

Кодод харагдах, систем бүрд давтагддаг шийдлүүд.

**Клиент `platform`-д.** Ажлын тал ба консол хоёулаа хүрдэг системийн клиент `internal/platform`-д байна: нэг plane
нөгөөг import хийхгүй, тиймээс хоёулаа ашигладаг клиент тэдний доорх давхарга. Gerege Core-ийг консол шинэ
суулгац босгоход, ажлын тал байгууллагын мэдээллийг шинэчлэхэд хоёулаа ашиглана; e-ID-ийн flow token-ийг
ажлын талын нэвтрэлт ба консолын QR хаалга хуваалцана; mailrail нь консол урилга илгээхэд нэрлэх ёстой
хэлбэрийг л агуулна. `hsm` — гадагш чиглэсэн клиент, ямар ч plane-д хариулдаггүй.

**Лавлах систем — зөвхөн уншина, кэшгүй.** `geregecore` хоёр хайлт, бичилтгүй, кэшгүй: энэ платформын
эзэмшдэггүй лавлахын хуучирсан хуулбарыг барих ёсгүй. ХУР ч лавлагаа бүрийг шууд гарц руу явуулна.
Үл хамаарах нь App каталог: гарын үсэгтэй сүүлийн хариуг дискэнд хадгална, учир нь registry унасан үед
суулгасан app-уудаа үйлчлэх чадварыг тэр хамгаалдаг.

**App-д хаяг, нууц хүрэхгүй.** `nexus.Signer` зэрэг adapter нь бичлэгийг SDK-ийн
төрлөөр өгнө; endpoint, client secret, токен `internal/platform`-д үлдэнэ.

**Timeout заавал, давталт сонгомол.** Гадагш клиент бүр өөрийн `http.Client` timeout-тай (e-ID 30 с,
HSM 30 с, Gerege gateway 20 с, Gemini 60 с). Ерөнхий retry, circuit breaker байхгүй — хасагдсан
(`platform/resilience`-д зөвхөн серверийн load shedder үлдсэн): 400-ыг гурван удаа илгээх retry хамгаалалт биш. Давтах нь зөвхөн давтаж болох алдааг
ангилсан газар: Gemini ба `llm` тасарсан холболт, 429, 5xx-ийг exponential backoff-оор 3 удаа оролдоод
`ErrUnavailable` буцаана.

**`ErrNotConfigured` ≠ `ErrUnavailable`.** Эхнийх нь «энэ суулгацад байхгүй» — функц унтарна, платформ
асна. Хоёр дахь нь «түр унасан» — дуудагч алдааны оронд fallback хариу өгнө. Хоосон түлхүүр бол хэвийн
хариу (`credentials.Get`): AI түлхүүргүй суулгац бол copilot-гүй суулгац, эвдэрсэн биш.

**Тохируулаагүй = унтраалттай, boot-ийн алдаа биш.** Каталогийн буруу түлхүүр, Sentry, OTel, APNs, Gerege gateway —
бүгд WARN/INFO лог бичээд функцээ унтраана. Үл хамаарах нь production-ий аюулгүй байдлын шалгалт
(`config/production.go`): e-ID-ийн `enforce`, trust store, mTLS хос, identity mock.

**Mock хэзээ ч далд биш.** `config.MockEnabled` — флаг тодорхой `true` гэсэн үед л. Production
`EID_MOCK_MODE`, `EID_SIGN_MOCK_MODE`, `ESIGN_MOCK_MODE`-ийн аль нэгтэй **асахгүй**:
тэд дурын регистрийг баталгаажсан иргэн болгож, гарын үсэггүй баримтыг `SIGNED` гэж хадгалдаг.
`docker-compose.yml` локалд гурвыг анхдагчаар асаана. Горимыг дэлгэцэнд
`live` / `mock` / `unconfigured` гурван утгаар хэлнэ — «холбогдсон» гэсэн ганц тэмдэг mock-ыг live гэж харуулна.

**Upstream-ийн текст клиент рүү гарахгүй.** HSM, e-ID-ийн алдааны мессеж civil id агуулж болно: клиентэд тогтмол
өгүүлбэр, логт статус ба урт.

**Нэг histogram.** Есөн системийн дуудлага `external_request_duration_seconds{system,operation,status}`-д
(`internal/platform/telemetry/external.go`). `system` хаалттай жагсаалт — `eid`, `esign`, `gemini`,
`emailverify`, `gerege_api`, `registry`, `apns`, `fcm`, `wns`; бусад нь `other`. Юу хэмжигддэггүйг
[ARCHITECTURE.md — Гадагш хандах зам](../ARCHITECTURE.md#гадагш-хандах-зам) нэрлэнэ. Дохио ба тэдгээрийн runbook: [RUNBOOKS.md](../RUNBOOKS.md) — «Гадаад системүүд».
