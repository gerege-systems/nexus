# Архитектур

Кодоос уншиж бичсэн. Нэр, бүтэц, тоонууд 2026-11-19-нд
`backend/` дотроос шалгагдсан — энэ баримт нь зорилго биш, одоогийн байдал. Тоо
бүр golden файл эсвэл тестээс гардаг; эх сурвалж нь «Хэмжсэн хэмжээс» хэсэгт.

[Баримтын төв](README.md) · [App бичих](MODULES.md) · [Танилт](IDENTITY.md) ·
[Ажиллагаа](OPERATIONS.md) · [Диаграмм](DIAGRAMS.md)

---

Системийн контекст, контейнер, байршуулалт, ERD, sequence, төлөв зэрэг бүх төрлийн
диаграмм нэг дор: [Архитектурын диаграмм](DIAGRAMS.md).

## Ерөнхий зураг

Давхарга бүр зөвхөн доошоо хамаарна (дээрээс доош). Урсгалууд (workspace, person, operator) хоорондоо
import хийхгүй; өгөгдлийн санд урсгал бүр өөрийн role-оор хүрнэ, мөрийг RLS шүүнэ.

```mermaid
block-beta
  columns 1
  block:L1
    columns 6
    h1["Клиент"] BR["Хөтөч"] N1["macOS"] N2["iOS"] N3["Windows"] N4["Android"]
  end
  block:L2
    columns 6
    h2["Edge · nginx, TLS"] E1["nexus.*"] E2["admin.*"] E3["reports.*"] E4["backups.*"] E5["docs.* · developer.* · mcp.*"]
  end
  block:L3
    columns 6
    h3["Frontend<br/>Next.js"] F1["Байгууллагын портал · /org"] F2["Хүний портал · /me"] F3["Админ консол · /cp"] F4["Консолын апп"] F5["Баримт"]
  end
  block:L4
    columns 6
    h4["API · internal/server"] M1["RequestID · Tracing · лог"] M2["Recovery · LoadShedder"] M3["Metrics · SecurityHeaders"] M4["CORS · CSRF"] RT["/api/v1 · /me · /api/platform/v1"]
  end
  block:L5
    columns 6
    h5a["Ажлын урсгал · workspace"] W1["auth · identity"] W2["access · directory"] W3["appinstall · menu"] W4["files · signing · reporting"] W5["integration · sso · ai · audit"]
    h5b["Операторын урсгал · operator"] O1["tenants · people"] O2["apps · catalog · releases"] O3["observability · backups · dwh"] O4["audit · settings · flags"] O5["metering · support"]
    h5c["Хүн · person ба app-ууд"] P1["Хүний өөрийн зүйлс"] P2["Гишүүн болох хүсэлт"] A1["internal/server/app"] A2["pkg/nexus app-ууд"] A3["Каталогоос суулгана"]
  end
  block:L6
    columns 6
    h6["Цөм · internal/platform"] K1["dbguard · SET ROLE + RLS"] K2["security · config · flags"] K3["telemetry · usage"] K4["cache · async · resilience"] K5["Гадаад клиентүүд"]
  end
  block:L7
    columns 6
    h7["Өгөгдөл"] S1[("workspace · 37")] S2[("registry · 61")] S3[("operator · 9")] RD[("Redis")] S3B[("S3 · нөөц")]
  end
  block:L8
    columns 6
    h8["Гадна"] X1["e-ID Mongolia"] X2["Gerege eSign (HSM)"] X3["AI · Mail"] X4["App каталог"] X5["Prometheus · Grafana · Loki"]
  end
  classDef head fill:none,stroke:none,font-weight:bold
  classDef band0 fill:#2f4fe00d,stroke:#2f4fe038
  classDef box0 fill:#2f4fe01f,stroke:#2f4fe080
  classDef band1 fill:#6a4bd60d,stroke:#6a4bd638
  classDef box1 fill:#6a4bd61f,stroke:#6a4bd680
  classDef band2 fill:#0f9e8a0d,stroke:#0f9e8a38
  classDef box2 fill:#0f9e8a1f,stroke:#0f9e8a80
  classDef band3 fill:#e58a000d,stroke:#e58a0038
  classDef box3 fill:#e58a001f,stroke:#e58a0080
  classDef band4 fill:#1f8fd60d,stroke:#1f8fd638
  classDef box4 fill:#1f8fd61f,stroke:#1f8fd680
  classDef band5 fill:#a162070d,stroke:#a1620738
  classDef box5 fill:#a162071f,stroke:#a1620780
  classDef band6 fill:#c0267a0d,stroke:#c0267a38
  classDef box6 fill:#c0267a1f,stroke:#c0267a80
  classDef band7 fill:#d4442f0d,stroke:#d4442f38
  classDef box7 fill:#d4442f1f,stroke:#d4442f80
  class h1,h2,h3,h4,h5a,h5b,h5c,h6,h7,h8 head
  class L1 band0
  class BR,N1,N2,N3,N4 box0
  class L2 band1
  class E1,E2,E3,E4,E5 box1
  class L3 band2
  class F1,F2,F3,F4,F5 box2
  class L4 band3
  class M1,M2,M3,M4,RT box3
  class L5 band4
  class W1,W2,W3,W4,W5,O1,O2,O3,O4,O5,P1,P2,A1,A2,A3 box4
  class L6 band5
  class K1,K2,K3,K4,K5 box5
  class L7 band6
  class S1,S2,S3,RD,S3B box6
  class L8 band7
  class X1,X4,X5 box7
```

## Нэг бинарь, гурван урсгал

`cmd/api` нэг процесс ачаалж, дотор нь хоорондоо import хийдэггүй гурван
хүсэлтийн урсгал ажиллана.

| | Ажлын урсгал | Операторын урсгал | Хүний урсгал |
| --- | --- | --- | --- |
| Хэнд | Байгууллага доторх хүн | Суулгацыг удирдах оператор | Хүн өөрөө, аль ч байгууллагаас гадуур |
| Origin | `nexus.gerege.net` | `admin.nexus.gerege.net` | `nexus.gerege.net` |
| API угтвар | `/api/v1/*` | `/api/platform/v1/*` | `/api/v1/me/*` |
| Cookie | `session_token` | `cp_session` | `session_token` |
| Бүртгэл | `registry.users` + `workspace.memberships` | `operator.operator_accounts` | `registry.users` |
| DB role | `gerege_nexus_tenant` | `gerege_nexus_operator` | `gerege_nexus_tenant` |
| Go багц | `internal/workspace/*` | `internal/console/*` | `internal/workspace/person` |
| Frontend портал | `src/portals/org` | `src/portals/admin` | `src/portals/me` |
| Хуудасны хаяг | `/org/<slug>/*` (байгууллагын slug) | `/cp/*`, консолын аппын хост | `/account/*` |
| Хүрээ | Ажлын shell (`shell/layout.tsx`) | Консолын хүрээ (`portals/admin/console/console.tsx`) | Самбарын хүрээ (`portals/me/board/frame.tsx`) |

Замын бүрэн жагсаалт [`internal/server/testdata/routes.txt`](../backend/internal/server/testdata/routes.txt)
— 367 өөр замын 95 нь `/api/platform/*` (операторынх); тоолох арга доор.

Операторын бүртгэл нь хэрэглэгчийн бүртгэл **биш**. Нэг хүн хоёуланд нь
нэвтэрч болох ч тусдаа identity, cookie, эрх, audit ашиглана. Оператор
байгууллагын нүдээр харах шаардлагатай бол шалтгаан бүхий, хугацаа хязгаартай
impersonation урсгалыг ашиглана — тэр нь бүртгэгддэг.

Хүний урсгал нь ажлын урсгалтай нэг cookie, нэг DB role хуваалцдаг. Ялгаа нь
хамрах хүрээ: `/api/v1/me/*` нь **нэг хүний** зүйлсийг бүх байгууллагаар нь
хариулна — түүнд ирсэн зүйлс, түүний гишүүн болох хүсэлтүүд, лавлах. Тиймээс
энэ нь workspace-ийн дэд багц биш, тусдаа багц: workspace-ийн query бүр
байгууллага дотор ажиллаж байгаа хүнд зориулж бичигдсэн бөгөөд тэдгээрийг
энд import хийх нь тэр query-үүдийг ямар ч байгууллагад харьяалагдахгүй
хүсэлтээс дуудагдах боломжтой болгоно. Session-ээс хэрэгтэй зүйл нь ганц
асуулт — «энэ token хэн бэ» — асуулт нь import биш, port.

Гурван урсгал хоорондоо import хийхгүйг хоёр тест компиляцын граф дээр шалгана:
workspace ↮ operator-ыг `internal/planes_test.go`, person ↮ workspace-ийн бусад багц ба
person ↮ operator-ыг `internal/workspace_layers_test.go`.
Энэ бол баримтын амлалт биш, тестийн батламж.

Frontend ижил хуваалттай: портал бүр өөрийн хавтас, хаяг, хүрээтэй, хоорондоо import хийхгүйг
`frontends/modern/tests/structure.test.mjs` шалгана — зөрчил бүр `structure-allowlist.json`-д шалтгаантайгаа
бүртгэгдэж, жагсаалт зөвхөн багасна. Олон портал ашигладаг чадвар (мессеж, апп дэлгүүр, e-ID, гарын үсэг)
`src/features`-д, хүрээ `src/shell`-д. Хүрээг session шийднэ: гэртээ байгаа хүн самбарын хүрээнд, байгууллагад
байгаа хүн shell-д; хуудас солих нь ажлын орчныг солихгүй. Байгууллагын хаяг түүний slug-тай
(`/org/<slug>/…`, `src/shared/org-path.ts`): хаягийн slug session-ийнхээс өөр бол хуудас шилжихийг санал болгоно, чимээгүй
шилжихгүй. Нэвтрэлт хүний сүүлд ажилласан орчинд нээгдэнэ (`auth.FirstTenantFor`), `?next=`-гүй бол `/dashboard`
тэр орчны самбар руу. Байгууллагын удирдлага (гишүүд, эрх, холболт, багц,
апп суулгалт) shell-ийн «Удирдлага» бүлэгт нэг дор.

```mermaid
flowchart LR
  W["⠀⠀nexus.gerege.net⠀⠀<br/>session_token"]
  O["admin.nexus.gerege.net<br/>cp_session"]
  H["internal/server · server.go<br/>дундын middleware"]
  WS["internal/workspace/*<br/>ажлын урсгал"]
  PE["⠀internal/workspace/person/*⠀<br/>хүний урсгал"]
  OP["internal/console/*<br/>операторын урсгал"]
  K["internal/platform/*<br/>цөм"]
  DB[("PostgreSQL")]
  W --> H
  O --> H
  H -- "/api/v1/*" --> WS
  H -- "/api/v1/me/*" --> PE
  H -- "/api/platform/v1/*" --> OP
  WS --> K
  PE --> K
  OP --> K
  K --> DB
  classDef entry fill:#2f4fe01f,stroke:#2f4fe080
  classDef host fill:#6a4bd61f,stroke:#6a4bd680
  classDef ws fill:#0f9e8a1f,stroke:#0f9e8a80
  classDef pe fill:#1f8fd61f,stroke:#1f8fd680
  classDef op fill:#c0267a1f,stroke:#c0267a80
  classDef kern fill:#e58a001f,stroke:#e58a0080
  classDef db fill:#a162071f,stroke:#a1620780
  class W,O entry
  class H host
  class WS ws
  class PE pe
  class OP op
  class K kern
  class DB db
  linkStyle 0,1 stroke:#2f4fe0,stroke-width:1.5px
  linkStyle 2,5 stroke:#0f9e8a,stroke-width:1.5px
  linkStyle 3,6 stroke:#1f8fd6,stroke-width:1.5px
  linkStyle 4,7 stroke:#c0267a,stroke-width:1.5px
  linkStyle 8 stroke:#e58a00,stroke-width:1.5px
```

`backend/internal/server` нь composition root — нэгээс илүү урсгалыг нэрлэх эрхтэй цорын
ганц газар; `backend/pkg/host` нь түүний нийтийн хаалга (`host.Run` = `server.Run`), distribution
түүгээр л ачаална. `run.go` нь бүх зүйлийг дараалалтайгаар босгоно: лог, trace,
метрик, алдааны бүртгэл, өгөгдлийн сангийн pool, tenant binding, audit sink,
Redis, сервер, суурь өгөгдөл, ардын ажил. `server.go` нь гурван route
table-ыг нэг router дээр mount хийнэ.

Дундын middleware гинж, дарааллаараа:

```mermaid
flowchart LR
  A[RequestID] --> B[Tracing] --> C[RequestLogger] --> D[Recovery] --> E[LoadShedder]
  E --> F[Metrics] --> G[SecurityHeaders] --> G2[EmbedCookies] --> H[CORS]
  H --> J[LimitBody] --> K[failClosed] --> I[CSRF] --> R(["route table"])
  classDef ctx fill:#2f4fe01f,stroke:#2f4fe080
  classDef guard fill:#e58a001f,stroke:#e58a0080
  classDef obs fill:#0f9e8a1f,stroke:#0f9e8a80
  classDef sec fill:#c0267a1f,stroke:#c0267a80
  classDef done fill:#6a4bd61f,stroke:#6a4bd680
  class A,B,C ctx
  class D,E,J,K guard
  class F obs
  class G,G2,H,I sec
  class R done
```

## Гурван schema

| Schema | Хүснэгт | Юу эзэмшдэг |
| --- | --- | --- |
| `workspace` | 37 | Байгууллагын ажил: гишүүнчлэл, эрх, апп суулгалт, баримт, тайлан, SSO |
| `registry` | 61 | Суулгацын бүртгэл: байгууллага, хүн, тэдгээрийн таних тэмдэг |
| `operator` | 9 | Операторын бүртгэл, audit, зөвшөөрөл |

Хуваалт нь гоо зүйн биш: `db/migrations`-ийн guardrail тест нь schema бүрийн
хүснэгтийн тоог тоолж, бичсэн тоотой тулгадаг (`schema_split_test.go`). Хүснэгт нэмэх нь тэр тоог
шинэчлэхийг шаардана — өөрөөр хэлбэл хилийг санамсаргүй давах боломжгүй.

Урсгал бүр аль role-оор, аль schema-д хүрдэг вэ (дээрх «Нэг бинарь» хүснэгтээс):

```mermaid
flowchart LR
  WS["⠀⠀Ажлын урсгал⠀⠀"] --> T{{"gerege_nexus_tenant"}}
  PE["⠀⠀Хүний урсгал⠀⠀"] --> T
  OP["Операторын урсгал"] --> R{{"gerege_nexus_operator"}}
  T --> SW[("workspace · 37")]
  T --> SR[("registry · 61")]
  R --> SR
  R --> SO[("operator · 9")]
  R -. "12 хүснэгт · operator_read" .-> SW
  classDef ws fill:#0f9e8a1f,stroke:#0f9e8a80
  classDef pe fill:#1f8fd61f,stroke:#1f8fd680
  classDef op fill:#c0267a1f,stroke:#c0267a80
  classDef role fill:#6a4bd61f,stroke:#6a4bd680
  classDef db fill:#a162071f,stroke:#a1620780
  class WS ws
  class PE pe
  class OP op
  class T,R role
  class SW,SR,SO db
  linkStyle 0 stroke:#0f9e8a,stroke-width:1.5px
  linkStyle 1 stroke:#1f8fd6,stroke-width:1.5px
  linkStyle 2 stroke:#c0267a,stroke-width:1.5px
  linkStyle 3,4,5,6,7 stroke:#6a4bd6,stroke-width:1.5px
```

## Өгөгдлийн тусгаарлалт — хоёр давхарга

Query бүр `WHERE tenant_id = $1` авч явдаг ба тэр нь **үндсэн** хяналт хэвээр.
Доор нь хоёр дахь давхарга байна: `internal/platform/dbguard`.

pgxpool нь query бүрд холболт гаргаж өгдөг ба `PrepareConn` нь хүсэлтийн
контексттэйгээ ажилладаг (`BeforeAcquire` биш: `PrepareConn` тавигдсан үед pgxpool
`BeforeAcquire`-ийг огт дууддаггүй). Тэр нь аль холболт ашиглагдах гэж байгааг **ба** хэн
ашиглах гэж байгааг хоёуланг нь мэддэг цорын ганц цэг тул уяа тэнд хийгдэнэ:

```mermaid
flowchart LR
  Q["Query → pgxpool<br/>PrepareConn"] --> C{"Контекстэд<br/>юу байна?"}
  C -- "оператор" --> O["SET ROLE gerege_nexus_operator"]
  C -- "байгууллага" --> T["SET ROLE gerege_nexus_tenant<br/>app.current_tenant = &lt;id&gt;"]
  C -- "хүн" --> P["SET ROLE gerege_nexus_tenant<br/>app.current_user = &lt;id&gt;"]
  C -- "аль нь ч биш" --> N["⠀⠀SET ROLE NONE · login role⠀⠀<br/>бодлогод захирагдахгүй"]
  O --> OO["registry · operator,<br/>workspace-ийн 12 хүснэгтийг<br/>operator_read-ээр уншина"]
  T --> L["RLS: зөвхөн тэр<br/>байгууллагын мөр"]
  P --> M["RLS: зөвхөн тэр<br/>хүний мөр"]
  N --> Z["RLS-гүй: платформын<br/>зам"]
  classDef start fill:#6a4bd61f,stroke:#6a4bd680
  classDef org fill:#2f4fe01f,stroke:#2f4fe080
  classDef person fill:#0f9e8a1f,stroke:#0f9e8a80
  classDef none fill:#e58a001f,stroke:#e58a0080
  classDef op fill:#c0267a1f,stroke:#c0267a80
  class Q,C start
  class O,OO op
  class T,L org
  class P,M person
  class N,Z none
  linkStyle 0 stroke:#6a4bd6,stroke-width:1.5px
  linkStyle 1,5 stroke:#c0267a,stroke-width:1.5px
  linkStyle 2,6 stroke:#2f4fe0,stroke-width:1.5px
  linkStyle 3,7 stroke:#0f9e8a,stroke-width:1.5px
  linkStyle 4,8 stroke:#e58a00,stroke-width:1.5px
```

Операторын урсгал (`/api/platform/*`) `gerege_nexus_operator`-оор уягдана; тэр role бэлэн
биш бол холболт login role руу буухын оронд татгалзагдана. Байгууллагын холболт мөн
`app.allowed_tenants` (session-ий зөвшөөрсөн байгууллагууд) авна.

Сүүлийн тохиолдол нь цоорхой биш — платформын зам юм: нэвтрэлт, session
тайлах, OAuth callback, шүүрдэлт зэрэг байгууллагагүй ажил тэрүүгээр явна.

Үр дүн нь: ирээдүйд, өөр хүний бичсэн app-д `WHERE` мартагдвал тэр нь өөр
байгууллагын мөрийг **буцаахгүй**, юу ч буцаахгүй.

`app.current_user` нь мөн бүх уясан холболт дээр тавигдана. Ихэнх бодлого
түүнийг уншдаггүй — тэдгээр байгууллагаар тусгаарладаг. Уншдаг нь хүнд
харьяалагддаг хүснэгтүүд: тэнд тусгаарлах зүйл нь хүн өөрөө тул түлхүүр нь ч
хүн байх ёстой. Заримдаа байдаг уяа нь бодлого бичигчийн бодох ёстой нэмэлт
тохиолдол болдог учир үргэлж тавигддаг.

## Цөм — `internal/platform`

Аль ч урсгалыг import хийдэггүй багцууд (бүрэн жагсаалт: `ls backend/internal/platform`):
`appid`, `async`, `cache` (дотор нь `cache/memo`), `config`, `credentials`, `dbguard`,
`flags`, `httpx`, `joinform`, `jwtverify`, `live`, `netguard`, `pgerr`, `reloader`, `resilience`,
`secrethash`, `security`, `settings`, `telemetry`, `textcut`, `totp`, `usage` ба гадаад системийн
клиентүүд (`catalog`, `corerelease`, `eid` — `eid/flow`, `eid/rp`, `eid/sign` —, `geregecore`,
`hsm`, `llm` — `llm/gemini` —, `mailrail`, `mcpclient`, `sms`). Шууд import-ыг
`internal/planes_test.go`, дамжсан хамаарлыг CI-ийн lint ажил шалгана.

Хамаарлын чиглэл нэг талдаа: урсгалууд цөмийг уншина, цөм урсгалыг мэдэхгүй.

Load shedder-ийн тааз нь нэг зэрэг 1000 хүсэлт (`/health`, `/ready` чөлөөлөгдсөн). Түүнээс хойш ирсэн хүсэлт 503
авна — дараалал уртсаж бүх хүн хүлээхээс, зарим нь шууд хариу авах нь дээр.

Нээлттэй хуудсанд өөрчлөлтийг тэр дороо хэлэх зам нь `internal/platform/live`: migration `00216`-ийн
trigger-ууд (`registry.partnerships`, `messages`, `conversation_participants`, `notifications`)
`nexus_live` суваг руу `pg_notify` хийнэ, replica бүр нэг холболтоор `LISTEN` хийж тухайн хүний
нээлттэй stream-үүд рүү дамжуулна. Хөтөч `GET /api/v1/me/live`-ийг Server-Sent Events-ээр уншина.
Event нь зөвхөн сэдэв авч явдаг — өгөгдөл биш; хуудас дараа нь API-гаас ердийн шалгалтаар дахин уншина.

## Аппын уяа

Цөмд аппын өөрийн багц байхгүй: `backend/internal/apps` (хоосон угсрах цэг) 2026-10-30-нд
хасагдсан. Distribution өөрийн `main.go`-оос app-уудаа `nexus.Register`-ээр бүртгээд
`host.Run` (`backend/pkg/host`)-ийг дуудна; бүртгэгдсэн app бүрийн замыг
`backend/internal/server/app` (`registerAppModuleRoutes`) суулгалтын хаалтын
(`appinstall`) ард холбоно. Экосистемийн
стратегийн шалгуур нь «нэг ч бизнес аппгүйгээр ачаалж, апп бүрийг каталогоос
авдаг платформ» — 2026-08-25-наас 09-21 хүртэл `catalog/apps.json` нь `[]`
байв, 2026-10-25-наас дахин `[]`. Хооронд нь (#66) ганц цөмд багтсан апп
байсан — **API гарц** (`io.gerege.nexus.api_gateway`); 2026-10-25-нд хасагдаж,
хүснэгтүүд нь `00160`-аар устсан.
Бусад апп (documents, reports, sso_clients г.м.) client-gerege-nexus
ба appstore-gerege-nexus руу явсан; тэдгээрийн дэлгэц (`frontends/modern/src/app/(apps)/apps/*`)
цөмийн frontend образд зориуд үлдсэн — frontend-гүй distribution-ууд тэр
образыг хуваалцдаг.

Апп бүр `pkg/nexus`-ээр өөрийгөө бүртгүүлж, каталогоор ирнэ. Дэлгэрэнгүйг
[App бичих](MODULES.md).

## Хэмжсэн хэмжээс

2026-11-19-нд golden файл ба тестээс уншсан (repo root-оос, доорх командаар). Тоо хөдөлсөн бол
баримтыг бус командыг итгэ — хамгийн чухал хоёр нь (зам, schema) golden файл ба
тестээр CI-д аль хэдийн шалгагддаг. Мөрийн тоо (Go, frontend) өдөр бүр хөдөлдөг тул энд
бичигддэггүй: командаар нь тоол.

| | Утга | Эх сурвалж |
| --- | --- | --- |
| Go эх код (тестгүй) | командаар | `git ls-files 'backend/*.go' \| grep -v _test.go \| xargs cat \| wc -l` |
| Go тест | командаар | `git ls-files 'backend/*_test.go' \| xargs cat \| wc -l` |
| Frontend (TS/TSX, тест орно) | командаар | `git ls-files 'frontends/modern/*.ts' 'frontends/modern/*.tsx' \| xargs cat \| wc -l` |
| HTTP зам | 367 өөр зам, 95 нь `/api/platform` (цөмд `[app]` зам байхгүй) | `sed 's/^\[app\] //' backend/internal/server/testdata/routes.txt \| awk '{print $2}' \| sort -u` |
| Migration | 58 файл: `00169_baseline` (өмнөх түүхийг нэгтгэсэн) – `00226` | `ls backend/db/migrations/*.sql`; `numbering_test.go` |
| Schema-ийн хүснэгт | 37 / 61 / 9 (`workspace` / `registry` / `operator`) | `backend/db/migrations/schema_split_test.go` |
| Каталог дахь апп | 0 (2026-10-25-наас) | `catalog/apps.json` |

`routes.txt` нь `МЕТОД зам` хэлбэрийн 440 мөр. Distribution-ий бүртгэсэн аппын
(`registerAppModuleRoutes`) мөр `[app] ` угтвартай бичигддэг; цөм өөрөө апп тээдэггүй тул
энэ файлд тийм мөр байхгүй. `Mount`/`Handle`-оор холбогдсон зам нэг `ANY` мөр
болж бичигддэг (3 мөр). Нэг зам хэд хэдэн методтой байж болох тул мөрийн тоо
замын тоо биш — `/api/platform` дээр 109 мөр, 95 зам. Тиймээс
замыг `[app] ` угтварыг хасаад өөр замаар (2-р багана) тоолно.
Файлыг `backend/` дотроос `go test ./internal/server -run TestTheRouteTable -update` шинэчилнэ.

Тест нь хамгаалалт болж ажилладаг нь чухал: маршрутын golden file
(`internal/server/testdata/routes.txt`), schema-ийн хилийн тоолол, RLS бодлогын
хэлбэр, гурван урсгалын import граф. Эдгээр нь онолын зөвийг биш, **буруу зүйл
чимээгүй нэвтрэхийг** хардаг.

## Гадагш хандах зам

| Систем | Юунд |
| --- | --- |
| e-ID Mongolia | Иргэний танилт, гарын үсэг |
| Gerege eSign (HSM) | Байгууллагын гарын үсэг |
| AI үйлчилгээ үзүүлэгчид (Gemini, OpenAI, DeepSeek, Qwen, Anthropic) | AI туслах, орчуулга, яриа |
| Hosted email verify | Хаяг баталгаажуулалт |

```mermaid
block-beta
  columns 1
  block:K
    columns 5
    k0["internal/platform"] K1["eid/rp · eid/sign"] K2["hsm"] K3["llm"] K4["mailrail · geregecore · catalog"]
  end
  block:EXT
    columns 5
    e0["Гадаад систем"] X1["e-ID Mongolia"] X4["Gerege eSign (HSM)"] X5["AI үйлчилгээ үзүүлэгчид"] X6["Hosted email verify"]
  end
  block:M
    columns 5
    m0["Дуудлага бүр"] H1["external_request_<br/>duration_seconds"] H2["system"] H3["operation"] H4["status"]
  end
  classDef head fill:none,stroke:none,font-weight:bold
  classDef band0 fill:#2f4fe00d,stroke:#2f4fe038
  classDef box0 fill:#2f4fe01f,stroke:#2f4fe080
  classDef band1 fill:#6a4bd60d,stroke:#6a4bd638
  classDef box1 fill:#6a4bd61f,stroke:#6a4bd680
  classDef band2 fill:#0f9e8a0d,stroke:#0f9e8a38
  classDef box2 fill:#0f9e8a1f,stroke:#0f9e8a80
  class k0,e0,m0 head
  class K band0
  class K1,K2,K3,K4 box0
  class EXT band1
  class X1,X4,X5,X6 box1
  class M band2
  class H1,H2,H3,H4 box2
```

Найман системд хийх дуудлага нэг histogram-аар хэмжигдэнэ —
`external_request_duration_seconds{system,operation,status}`. Аль тал нь
удааширсныг маргах шаардлагагүй байхын тулд.

| `system` | Юуг хэмждэг | `operation` |
| --- | --- | --- |
| `eid` | e-ID Mongolia-ийн RP дуудлага | `start_device_link`, `start_by_national_id`, `start_signature`, `poll` |
| `esign` | Gerege eSign (HSM) | `check_certificate`, `sign_pdf` |
| `gemini` | AI туслахын загварын дуудлага (аль үйлчилгээ үзүүлэгч нь ч) | `generate`, `tts` |
| `emailverify` | Hosted email verify | `send`, `check`, `health` |
| `gerege_api` | Gerege API Gateway-ээр и-мэйл, SMS илгээх | `send_email`, `send_sms` |
| `registry` | Аппын бүртгэл (каталог, цөмийн хувилбарын жагсаалт) | `catalog`, `core_releases` |
| `apns` | Apple-ийн push | `push` |
| `fcm` | Firebase Cloud Messaging — Android-ийн push | `token`, `push` |
| `wns` | Windows Push Notification Services — Windows desktop аппын push | `token`, `push` |

**Хэмжигддэггүй нь:** гарын үсгийн ёслолын TSA / OCSP / CRL / CA дуудлага
(`platform/eid/sign`), Gerege Core-ийн лавлах, байгууллага өөрөө хаягийг нь
тохируулдаг дуудлагууд (webhook, MCP холбогч, OIDC/OAuth үйлчилгээ үзүүлэгч, Google Drive,
Dropbox, tokenhub, Telegram), консолын GitHub/GitLab ба мониторингийн дуудлага, JWKS
татах. Байгууллагын тохируулсан хаяг руу хийх дуудлагыг зориуд оруулаагүй: тэдний
буруу тохиргоо операторын `NexusExternalSystemFailing` дохиог өдөөх ёсгүй.

Системийн нэр нь **хаалттай олонлог** (`internal/platform/telemetry/external.go`).
Танихгүй нэр `other` болж нугалагдана: тогтмолгүй нэр нь хэзээ ч арилахгүй
time series үүсгэдэг.

## Native бүрхүүл

macOS, iOS/iPadOS, Windows, Android — дөрвүүлээ нэг web shell ачаалж, нэг
bridge гэрээгээр ярина ([`SHELL_CONTRACT.md`](SHELL_CONTRACT.md)). Дөрвөн удаа
бичсэн апп биш, дөрвөн удаа савласан нэг апп.

## Ажиглалт

Хэмжүүр бүр OpenTelemetry-ийн SDK-аар дамжиж, Prometheus exporter-ээр
`/metrics` дээр гарна. HTTP-ийнх нь semantic convention-ыг дагана
(`http_server_request_duration_seconds`); хүсэлтийн тоо нь тэр гистограммын
`_count` цуврал.

```mermaid
flowchart LR
  API["cmd/api<br/>OpenTelemetry SDK"] -- "Prometheus exporter" --> M["/metrics"]
  M -- scrape --> P[("Prometheus")]
  P --> G["Grafana · мониторинг"]
  P --> A["Alertmanager"]
  API -. "trace_id (exemplar)" .-> T["Trace"]
  G -. "удаан цэг → trace" .-> T
```

Trace асаалттай үед гистограммын сэмпл бүр `trace_id` авч явна, тиймээс
латенси графикийн удаан цэг нь тэр хүсэлтийн trace руу нээгддэг холбоос
болно. Дэлгэрэнгүйг [Ажиллагаа](OPERATIONS.md).
