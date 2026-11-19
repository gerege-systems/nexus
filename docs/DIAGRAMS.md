# Архитектурын диаграмм

Платформыг өөр өөр өнцгөөс харуулсан диаграммууд — кодоос уншиж зурсан (2026-11-19).
Текст нь [Архитектур](ARCHITECTURE.md), [Танилт ба эрх](IDENTITY.md) ба
[Ажиллагаа](OPERATIONS.md)-д; энд зөвхөн зураг. Бүгд Mermaid тул GitHub ч, баримтын
сайт ч ижил зурна; засахдаа кодын блокийг л засна.

| Диаграмм | Юуг харуулах вэ |
| --- | --- |
| [Ерөнхий архитектур](ARCHITECTURE.md#ерөнхий-зураг) | Давхарга, app, өгөгдлийн сан ба тэдгээрийн холбоо — нэг зурагт |
| [Системийн контекст — C4](#1-системийн-контекст--c4) | Систем, хэрэглэгчид, гаднын системүүдийн холбоо |
| [Контейнер — C4](#2-контейнер--c4) | Frontend, backend, өгөгдлийн сан, үйлчилгээ |
| [Бүрэлдэхүүн — C4](#3-бүрэлдэхүүн--c4) | API доторх багцууд |
| [Давхаргын архитектур](#4-давхаргын-архитектур) | UI, HTTP, урсгал, цөм, дэд бүтэц |
| [Байршуулалт](#5-байршуулалт-deployment) | Аль сервер, container дээр юу ажиллах |
| [ERD](#6-erd--үндсэн-хүснэгтүүд) | Үндсэн хүснэгтүүд ба тэдгээрийн холбоо |
| [Sequence](#7-sequence--eid-нэвтрэлт) | e-ID нэвтрэлтийн дараалал |
| [Use case](#8-use-case) | Хэрэглэгчийн төрөл ба хийж болох үйлдэл |
| [Activity](#9-activity--release-ба-deploy) | Release ба deploy-ийн урсгал |
| [Төлөвийн машин](#10-төлөвийн-машин) | Гишүүн болох хүсэлт ба session-ийн төлөв |
| [Class](#11-class--pkgnexus-гэрээ) | `pkg/nexus` — app-ын гэрээ |
| [DFD](#12-dfd--хүсэлтийн-өгөгдлийн-урсгал) | Өгөгдөл хаанаас ирж, хаашаа очих |

## 1. Системийн контекст — C4

Хэн хэрэглэдэг, юутай ярьдаг.

```mermaid
flowchart TB
  member(["<b>Байгууллагын хүн</b><br/><small>[Person]</small><br/>Ажил, баримт, тайлан, гишүүнчлэл"])
  operator(["<b>Оператор</b><br/><small>[Person]</small><br/>Байгууллага, апп, нөөцлөлт, аудит"])
  dev(["<b>App хөгжүүлэгч</b><br/><small>[Person]</small><br/>Өөрийн репод app бичнэ"])
  nexus["<b>Gerege Nexus</b><br/><small>[Software System]</small><br/>Байгууллага, үйлчилгээ, хэрэглэгчийг нэгтгэх хаалттай суурь платформ"]
  catalog["<b>App каталог</b><br/><small>[External]</small><br/>catalog/apps.json · appstore"]
  ext["<b>Гадаад системүүд</b><br/>e-ID Mongolia — иргэний танилт ба гарын үсэг<br/>Gerege eSign (HSM) — байгууллагын гарын үсэг<br/>AI — Gemini, OpenAI, DeepSeek, Qwen, Anthropic"]
  member -- "вэб · native" --> nexus
  operator -- "admin.*" --> nexus
  dev -- нийтэлнэ --> catalog
  nexus -- "app татна" --> catalog
  nexus --> ext
  classDef person fill:#6a4bd61f,stroke:#6a4bd680
  classDef system fill:#2f4fe02e,stroke:#2f4fe0
  classDef external fill:#64748b14,stroke:#64748b80
  class member,operator,dev person
  class nexus system
  class catalog,ext external
```

## 2. Контейнер — C4

Юу ажиллаж байна, хоорондоо юугаар ярина.

```mermaid
flowchart TB
  member(["<b>Байгууллагын хүн</b><br/><small>[Person]</small>"])
  operator(["<b>Оператор</b><br/><small>[Person]</small>"])
  subgraph nexus["Gerege Nexus — контейнерууд"]
    shell["<b>Native бүрхүүл</b><br/><small>macOS · iOS · Windows · Android</small>"]
    web["<b>Frontend · Next.js</b><br/><small>nexus.* · admin.* · monitoring.* · reports.* · backups.* · docs.* · developer.* · mcp.*</small>"]
    api["<b>API · Go cmd/api</b><br/><small>нэг бинарь, гурван урсгал</small>"]
    db[("<b>PostgreSQL</b><br/><small>workspace · registry · operator · RLS</small>")]
    redis[("<b>Redis</b><br/><small>эрх цуцлалт · хуваалцсан хурдны хязгаар · заавал биш</small>")]
    obs["<b>Prometheus · Grafana</b><br/><small>ажиглалт</small>"]
  end
  ext["<b>Гадаад системүүд</b><br/><small>e-ID Mongolia, eSign, AI, mail</small>"]
  member -- апп --> shell
  member -- HTTPS --> web
  operator -- "HTTPS · admin.*" --> web
  shell -- WebView --> web
  web -- "JSON/HTTPS" --> api
  api -- "SQL · dbguard" --> db
  api -- "pub/sub" --> redis
  ext <-- HTTPS --> api
  obs -. "scrape /metrics" .-> api
  classDef person fill:#6a4bd61f,stroke:#6a4bd680
  classDef box fill:#2f4fe01f,stroke:#2f4fe080
  classDef data fill:#1f8fd61f,stroke:#1f8fd680
  classDef external fill:#64748b14,stroke:#64748b80
  class member,operator person
  class shell,web,api,obs box
  class db,redis data
  class ext external
```

## 3. Бүрэлдэхүүн — C4

`cmd/api` дотор; урсгалууд хоорондоо import хийхгүй (`internal/planes_test.go`).

```mermaid
flowchart TB
  web["<b>Frontend</b><br/><small>[Container: Next.js]</small>"]
  subgraph api["API · cmd/api — [Container], доторх бүрэлдэхүүн"]
    direction TB
    host["<b>internal/server</b><br/><small>composition root · pkg/host-оор нээгдэнэ</small><br/>run.go · server.go"]
    subgraph planes["Урсгалууд — хоорондоо import хийхгүй"]
      direction LR
      ws["<b>internal/workspace</b><br/><small>ажлын урсгал</small><br/>/api/v1/*"]
      person["<b>internal/workspace/person</b><br/><small>хүний урсгал</small><br/>/api/v1/me/*"]
      op["<b>internal/console</b><br/><small>операторын урсгал</small><br/>/api/platform/v1/*"]
      apps["<b>internal/server/app</b><br/><small>аппын уяа</small><br/>pkg/nexus app-ууд"]
    end
    kernel["<b>internal/platform</b><br/><small>цөм — урсгалуудыг мэдэхгүй</small><br/>config · dbguard · security · telemetry · клиентүүд"]
  end
  db[("<b>PostgreSQL</b><br/><small>[Container]</small>")]

  web -- HTTPS --> host
  host -- mount --> ws & person & op
  host -- угсарна --> apps
  ws & person & op & apps --> kernel
  kernel -- "SQL · dbguard: SET ROLE" --> db

  classDef ext fill:#2f4fe01f,stroke:#2f4fe080
  classDef comp fill:#0f9e8a1f,stroke:#0f9e8a80
  classDef core fill:#e58a001f,stroke:#e58a0080
  class web,db ext
  class host,ws,person,op,apps comp
  class kernel core
```

## 4. Давхаргын архитектур

Хамаарал зөвхөн доошоо: дээд давхарга доодыг мэднэ, доод нь дээдийг мэдэхгүй.

```mermaid
block-beta
  columns 1
  block:UI
    columns 3
    u0["UI"] WEB["Next.js · frontends/classic/src/app"] SHELL["Native бүрхүүл · bridge"]
  end
  block:HTTP
    columns 3
    h0["HTTP · internal/server"] MW["Middleware · RequestID → … → CSRF"] RT["Гурван route table"]
  end
  block:APP
    columns 5
    a0["Урсгал"] WS["internal/workspace/*"] PE["internal/workspace/person"] OP["internal/console/*"] AP["internal/server/app · pkg/nexus"]
  end
  block:CORE
    columns 5
    c0["Цөм · internal/platform"] SEC["security · settings · flags"] DBG["dbguard"] TEL["telemetry"] CL["гадаад клиентүүд"]
  end
  block:INFRA
    columns 4
    i0["Дэд бүтэц"] PG[("PostgreSQL")] RD[("Redis")] EXT["e-ID Mongolia · eSign · AI · mail"]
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
  class u0,h0,a0,c0,i0 head
  class UI band0
  class WEB,SHELL box0
  class HTTP band1
  class MW,RT box1
  class APP band2
  class WS,PE,OP,AP box2
  class CORE band3
  class SEC,DBG,TEL,CL box3
  class INFRA band4
  class PG,RD,EXT box4
```

## 5. Байршуулалт (deployment)

Цорын ганц суулгац `nexus.gerege.net`; compose ба нууц нь
[proxmox-gerege-net](https://github.com/erdenebatt/proxmox-gerege-net) (`stack/nexus`).

```mermaid
block-beta
  columns 1
  block:USR
    columns 6
    u0["Хэрэглэгч"] U1["Хөтөч"] U2["macOS"] U3["iOS"] U4["Windows"] U5["Android"]
  end
  block:EDGE
    columns 6
    e0["Edge · nginx"] E1["TLS · vhost бүр"] E2["nexus.*"] E3["admin.*"] E4["monitoring.* · reports.*"] E5["backups.* · docs.*"]
  end
  block:APPH
    columns 6
    a0["App host · docker compose"] FE["frontend · Next.js :3000"] BE["backend · cmd/api"] MG["migrate · api-role (нэг удаа)"] PG[("postgres:16")] RD[("redis:7")]
  end
  block:SIDE
    columns 6
    s0["Дэмжих хостууд"] OBS["Prometheus · Alertmanager (байршаагүй)"] GRF["Grafana · Loki (байршаагүй)"] NAS[("Нөөц · proxmox-gerege-net")] RUN["CI runner"] DD["deploy-dev.yml"]
  end
  block:GH
    columns 6
    g0["GitHub"] CI["CI · ci.yml"] NR["native-release.yml"] GHCR[("GHCR · commit SHA-аар image")] PRX["proxmox-gerege-net"] ENV["compose · .env"]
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
  class u0,e0,a0,s0,g0 head
  class USR band0
  class U1,U2,U3,U4,U5 box0
  class EDGE band1
  class E1,E2,E3,E4,E5 box1
  class APPH band2
  class FE,BE,MG,PG,RD box2
  class SIDE band3
  class OBS,GRF,NAS,RUN,DD box3
  class GH band4
  class CI,NR,GHCR,PRX,ENV box4
```

Урсгал: CI image-ийг GHCR руу түлхэнэ → runner тэр SHA-г app host дээр `docker compose up -d`.
Ажиглалтын стек (Prometheus, Alertmanager, Grafana, Loki) одоо байршаагүй — хаагдсан
nexus.gerege.mn-тэй хамт хасагдсан ([Ажиллагаа — Ажиглалт](OPERATIONS.md#ажиглалт)); backend
`/metrics`-ээ гаргасаар байгаа ч түүнийг scrape хийдэг зүйл алга. Нөөцлөлт энэ репод биш,
proxmox-gerege-net (`stack/nexus`)-д.

## 6. ERD — үндсэн хүснэгтүүд

107 хүснэгтийн танилт ба эрхийн цөм. Өнгө нь schema: `registry` нил ягаан, `workspace` ногоон, `operator` улбар шар. Байгууллагын бүх мөр `tenant_id`-тэй, RLS түүгээр шүүнэ.

**Хүн, байгууллага, эрх:**

```mermaid
erDiagram
  tenants["registry.tenants"] {
    uuid id PK
    varchar slug
    varchar name
  }
  users["registry.users"] {
    uuid id PK
    varchar email
    varchar name
  }
  eid["registry.user_eid_identities"] {
    uuid user_id PK, FK
    varchar reg_number
    varchar person_etsi
  }
  memberships["workspace.memberships"] {
    uuid id PK
    uuid tenant_id FK
    uuid user_id FK
  }
  roles["workspace.roles"] {
    uuid id PK
    uuid tenant_id FK
    varchar code
  }
  membership_roles["workspace.membership_roles"] {
    uuid membership_id FK
    uuid role_id FK
  }
  role_permissions["workspace.role_permissions"] {
    uuid role_id FK
    uuid permission_id FK
  }
  permissions["registry.permissions"] {
    uuid id PK
    varchar code
    varchar name
  }
  tenants ||--o{ memberships : ""
  users ||--o{ memberships : ""
  users ||--o| eid : ""
  memberships ||--o{ membership_roles : ""
  roles ||--o{ membership_roles : ""
  tenants ||--o{ roles : ""
  roles ||--o{ role_permissions : ""
  permissions ||--o{ role_permissions : ""
  classDef registry fill:#6a4bd614,stroke:#6a4bd680
  classDef workspace fill:#0f9e8a14,stroke:#0f9e8a80
  class tenants,users,eid,permissions registry
  class memberships,roles,membership_roles,role_permissions workspace
```

**Session, хүсэлт, апп:**

```mermaid
erDiagram
  tenants["registry.tenants"] {
    uuid id PK
    varchar slug
    varchar name
  }
  users["registry.users"] {
    uuid id PK
    varchar email
    varchar name
  }
  sessions["workspace.sessions"] {
    uuid id PK
    char token_hash "SHA-256"
    uuid user_id FK
    uuid tenant_id FK
    timestamptz expires_at
  }
  join_requests["workspace.join_requests"] {
    uuid id PK
    uuid tenant_id FK
    uuid user_id FK
    text message
    varchar status "PENDING | ACCEPTED | DECLINED"
  }
  installs["workspace.app_installations"] {
    uuid id PK
    uuid tenant_id FK
    varchar app_id FK
    varchar status
    timestamptz installed_at
  }
  apps["registry.apps"] {
    varchar id PK
    varchar slug
    varchar name
  }
  users ||--o{ sessions : ""
  tenants ||--o{ sessions : ""
  tenants ||--o{ join_requests : ""
  users ||--o{ join_requests : ""
  tenants ||--o{ installs : ""
  apps ||--o{ installs : ""
  classDef registry fill:#6a4bd614,stroke:#6a4bd680
  classDef workspace fill:#0f9e8a14,stroke:#0f9e8a80
  class tenants,users,apps registry
  class sessions,join_requests,installs workspace
```

`operator.operator_accounts` бусадтай FK-гүй — операторын бүртгэл хэрэглэгчийнх биш.

## 7. Sequence — e-ID нэвтрэлт

QR-аар (өөр төхөөрөмж) нэвтрэх; нэг төхөөрөмж дээр нь холбоосоор эхэлнэ.

```mermaid
sequenceDiagram
  autonumber
  actor H as Хүн
  participant W as Frontend
  participant A as API · /api/v1/auth/eid
  participant E as e-ID Mongolia (RP)
  participant D as PostgreSQL
  rect rgba(47, 79, 224, 0.07)
    Note over H,D: 1 · Эхлэл
    H->>W: «e-ID-ээр нэвтрэх»
    W->>A: POST /auth/eid/start
    A->>E: session үүсгэх
    E-->>A: sessionId, device link
    A-->>W: QR + flow token
    W->>H: QR харуулна
  end
  rect rgba(229, 138, 0, 0.08)
    Note over H,D: 2 · Зөвшөөрөл
    H->>E: e-ID апп-аар зөвшөөрнө (PIN)
    loop зөвшөөрөх хүртэл
      W->>A: POST /auth/eid/poll
      A->>E: төлөв?
    end
    E-->>A: approved + ACSP_V2 гарын үсэг, гэрчилгээ
    A->>A: гинж ба issuer шалгана (EID_VERIFY_RESPONSE=enforce)
  end
  rect rgba(15, 158, 138, 0.08)
    Note over H,D: 3 · Хэрэглэгч ба session
    A->>D: user_eid_identities → хэрэглэгч (binding)
    alt бүртгэлгүй
      A->>D: access mode зөвшөөрвөл шинэ хэрэглэгч
    end
    A->>D: sessions (token_hash = SHA-256)
    A-->>W: Set-Cookie session_token
    W-->>H: Ажлын орон зай
  end
```

## 8. Use case

Mermaid-д use case төрөл байхгүй тул мөр бүр нэг оролцогч: зүүн талд хэн, баруун талд юу хийж чадах.

```mermaid
block-beta
  columns 1
  block:M
    columns 4
    m0["Байгууллагын хүн"] M1(["Нэвтрэх: e-ID, passkey, нууц үг, SSO"]) M2(["Байгууллагад гишүүн болох хүсэлт"]) M3(["Ажил, баримт, гарын үсэг, тайлан"])
  end
  block:AD
    columns 4
    a0["Байгууллагын админ"] A1(["Гишүүн, үүрэг, эрх удирдах"]) A2(["Хүсэлтийг зөвшөөрөх / татгалзах"]) A3(["App суулгах"])
  end
  block:OP
    columns 4
    o0["Оператор"] O1(["Байгууллага, оператор удирдах"]) O2(["Мониторинг, нөөцлөлт, аудит"]) O3(["Impersonation — шалтгаантай"])
  end
  block:DV
    columns 4
    d0["App хөгжүүлэгч"] D1(["pkg/nexus-ээр app бичих"]) D2(["App каталогт нийтлэх"]) D3(["Distribution угсрах"])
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
  class m0,a0,o0,d0 head
  class M band0
  class M1,M2,M3 box0
  class AD band1
  class A1,A2,A3 box1
  class OP band2
  class O1,O2,O3 box2
  class DV band3
  class D1,D2,D3 box3
```

## 9. Activity — release ба deploy

[DEVELOPMENT.md — Release ба deploy](../DEVELOPMENT.md#release-ба-deploy)-ийн дүрэм.

```mermaid
flowchart TB
  subgraph PRS["PR"]
    direction LR
    PR(["1 · PR — main дээр rebase,<br/>сүүлийн commit:<br/>хувилбар + CHANGELOG"])
    CI{{"2 · PR-ийн CI<br/>ногоон уу?"}}
    MRG["3 · Merge +<br/>backend/vX.Y.Z tag"]
    FIX["Засаад<br/>дахин push"]
  end
  subgraph MAIN["main → nexus.gerege.net"]
    direction LR
    MCI{{"4 · main-ийн CI<br/>ногоон уу?"}}
    DEP["5 · deploy-dev.yml<br/>тэр SHA-ийн image<br/>(NEXUS_LIVE=true үед)"]
    HC{{"6 · /health 3 минутад<br/>хариулав уу?"}}
    DONE(["nexus.gerege.net<br/>дээр"])
    RB["Өмнөх tag руу<br/>буцаана (2 мин)"]
    LOG["Log уншиж<br/>шалтгааныг засах"]
  end
  PR --> CI
  CI -- тийм --> MRG
  PRS --> MAIN
  MCI -- тийм --> DEP
  DEP --> HC
  HC -- тийм --> DONE
  CI -. үгүй .-> FIX
  FIX -.-> CI
  MCI -. үгүй .-> LOG
  HC -. үгүй .-> RB
  RB -.-> LOG
  LOG -.-> MCI
  classDef ends fill:#2f4fe01f,stroke:#2f4fe080
  classDef gate fill:#e58a001f,stroke:#e58a00
  classDef good fill:#0f9e8a1f,stroke:#0f9e8a80
  classDef bad fill:#d4442f14,stroke:#d4442f80
  class PR,DONE ends
  class CI,MCI,HC gate
  class MRG,DEP good
  class FIX,LOG,RB bad
  classDef lane fill:none,stroke:#8a93b040,stroke-dasharray:4 4
  class PRS,MAIN lane
  linkStyle 0,1,2,3,4,5 stroke:#0f9e8a,stroke-width:2px
  linkStyle 6,7,8,9,10,11 stroke:#d4442f,stroke-width:1.5px
```

## 10. Төлөвийн машин

**Гишүүн болох хүсэлт** (`workspace.join_requests.status`, `registry.request_to_join`):

```mermaid
stateDiagram-v2
  [*] --> PENDING: хүсэлт илгээв
  [*] --> ACCEPTED: нээлттэй байгууллага — бодлогоор шууд
  PENDING --> ACCEPTED: админ зөвшөөрөв · гишүүнчлэл үүснэ
  PENDING --> DECLINED: админ татгалзав
  ACCEPTED --> [*]
  DECLINED --> [*]
  classDef wait fill:#e58a001f,stroke:#e58a00
  classDef yes fill:#0f9e8a1f,stroke:#0f9e8a
  classDef no fill:#d4442f14,stroke:#d4442f
  class PENDING wait
  class ACCEPTED yes
  class DECLINED no
```

**Ажлын урсгалын session** (`session_token`):

```mermaid
stateDiagram-v2
  state "Идэвхтэй" as live
  state "Дууссан" as ended
  state "Хаагдсан" as closed
  [*] --> live: нэвтрэв
  live --> live: хүсэлт · идэвхгүй цаг шинэчлэгдэнэ
  live --> ended: 12 цаг
  live --> ended: 90 мин идэвхгүй
  live --> closed: гарав
  live --> closed: гишүүнчлэлээс хасагдав — тэр дороо
  ended --> [*]
  closed --> [*]
  classDef ok fill:#0f9e8a1f,stroke:#0f9e8a
  classDef late fill:#e58a001f,stroke:#e58a00
  classDef shut fill:#d4442f14,stroke:#d4442f
  class live ok
  class ended late
  class closed shut
```

## 11. Class — `pkg/nexus` гэрээ

**Заавал** — app бүр `Module`-ийг хэрэгжүүлж, `nexus.Register`-ээр бүртгүүлнэ:

```mermaid
classDiagram
  direction LR
  class YourApp {
    таны app
    nexus.Register(app)
  }
  class Module {
    <<interface>>
    +ID() string
    +Name() string
    +Version() string
    +Dependencies() []Dependency
    +Permissions() []PermissionDefinition
    +Menus() []MenuDefinition
    +RegisterRoutes(r, workspaceAuth)
  }
  class Dependency {
    +ID string
    +VersionConstraint string
  }
  YourApp ..|> Module : хэрэгжүүлнэ
  Module --> Dependency : хамаарал
  style YourApp fill:#0f9e8a1f,stroke:#0f9e8a
  style Module fill:#2f4fe01f,stroke:#2f4fe0
  style Dependency fill:#64748b14,stroke:#64748b80
```

**Сонголттой** — хэрэгтэйгээ л хэрэгжүүлнэ; платформ type assertion-оор асууна:

```mermaid
block-beta
  columns 3
  A["«interface» AccessPolicy — эрхээр хаах<br/>MenuPermission() string<br/>RoutePermissionPrefix() string"]
  C["«interface» ConsoleApp — консолд цэс<br/>ConsoleMenus() []MenuDefinition<br/>RegisterConsoleRoutes(r, gate)<br/>ConsoleCapability() string"]
  P["«interface» PersonApp — хүний орон зай<br/>RegisterPersonRoutes(r, personGate)"]
  G["«interface» PageServer · PersonPageServer · ConsolePageServer — өөрийн хуудас<br/>RegisterPages / RegisterPersonPages / RegisterConsolePages(r, gate)"]
  U["«interface» UploadRoutes — файлын том body<br/>UploadPrefix() string"]
  J["«interface» JobRunner — ардын ажил<br/>Jobs() []Job"]
  Y["YourApp — аль нэгийг нь, эсвэл аль нь ч биш"]
  classDef opt fill:#6a4bd614,stroke:#6a4bd680
  classDef app fill:#0f9e8a1f,stroke:#0f9e8a
  class A,C,P,G,J,U opt
  class Y app
```

`nexus.Register(m Module)` — компиляцын үеийн бүртгэл; app-ын `New` өөрөө дуудна. Дэлгэрэнгүй: [App бичих](MODULES.md).

## 12. DFD — хүсэлтийн өгөгдлийн урсгал

Дугуйрсан хайрцаг — процесс, цилиндр — өгөгдлийн сан, тэгш өнцөгт — гадаад этгээд.

```mermaid
flowchart TB
  U["Хэрэглэгч"]
  P1(["1 · Edge — TLS"])
  P2(["2 · Middleware — CORS, CSRF, load shedding"])
  P3(["3 · Session тайлах"])
  P4(["4 · Handler — урсгал"])
  P5(["5 · dbguard — SET ROLE"])
  D1[("sessions")]
  D2[("PostgreSQL")]
  D3[("Redis")]
  D4[("audit_events")]
  X["Гадаад системүүд"]
  M[("Prometheus")]
  L[("Loki")]
  U -- "хүсэлт + cookie" --> P1
  P1 --> P2
  P2 -- token --> P3
  P3 <-- token_hash --> D1
  P3 -- "хэн, аль байгууллага" --> P4
  P4 -- query --> P5
  P5 <-- "RLS-ээр шүүсэн мөр" --> D2
  P4 <-- "эрх цуцлалт" --> D3
  P4 -- өөрчлөлт --> D4
  P4 <-- "лавлагаа, гарын үсэг" --> X
  P4 -- JSON --> U
  P2 -. хэмжүүр .-> M
  P4 -. лог .-> L
  classDef proc fill:#2f4fe01f,stroke:#2f4fe080
  classDef store fill:#1f8fd61f,stroke:#1f8fd680
  classDef outside fill:#64748b14,stroke:#64748b80
  classDef ops fill:#64748b0a,stroke:#64748b55,color:#64748b
  class P1,P2,P3,P4,P5 proc
  class D1,D2,D3,D4 store
  class U,X outside
  class M,L ops
```
