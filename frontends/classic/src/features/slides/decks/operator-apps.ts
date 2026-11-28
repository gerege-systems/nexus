import type { Deck } from "../types";

const deck: Deck = {
  slug: "operator-apps",
  eyebrow: "Операторын appууд",
  title: "Мониторинг, дата агуулах, нөөцлөлт",
  description:
    "Консол доторх хугацааны график, консолын хажууд өөрийн дэд домэйн дээр ажилладаг хоёр app — консолын session-ийг хуваалцана.",
  hosts: ["reports.*", "backups.*"],
  slides: [
    {
      kind: "cover",
      eyebrow: "Gerege Nexus · Операторын appууд",
      title: "Гурван app, *нэг* консол",
      sub: "Хугацааны график, AI-аар асуудаг агуулах, сэргээж үзсэн нөөц — бүгд консолын эрх, аудитаар.",
      tags: ["/cp/ops/monitoring", "reports.*", "backups.*"],
      meta: "Gerege Systems · 2026",
    },
    {
      kind: "cards",
      eyebrow: "Асуудал",
      title: "Консолын нүүр *нэг удаа* л хэлнэ",
      cards: [
        {
          tag: "/health",
          title: "Хугацаа алга",
          text: "Консолын нүүр «одоо ямар байна» гэсэн хураангуй — тоо нэг удаа, чиг хандлага харагдахгүй.",
        },
        {
          tag: "SQL",
          title: "Асуулт бүр SQL",
          text: "Бүх байгууллагын идэвх, хэрэглээг асуухын тулд хэн нэгэн query бичих хэрэгтэй.",
        },
        {
          tag: "Нөөц",
          title: "Туршаагүй нөөц",
          text: "Нөөц байгаа эсэхээс гадна сэргээж үзсэн эсэхийг мэдэх арга хэрэгтэй.",
        },
      ],
    },
    {
      kind: "statement",
      eyebrow: "Хариу",
      title: "Агуулах, нөөцийн тусдаа хост бол зөвхөн *хаяг*",
      pill: "Өөрийн session, өөрийн API байхгүй — консолын эрх, аудит, хаягийн жагсаалт хэвээр",
    },
    {
      kind: "table",
      eyebrow: "Мониторинг · консол дотор (Ops › Хяналт)",
      title: "Ижил тоо, гэхдээ *хугацаагаар*",
      head: ["Зам", "Юу харуулна"],
      rows: [
        ["/cp/ops/monitoring", "RPS, алдааны хувь (босго 1%), p95, идэвхтэй дохио; CPU, санах ой"],
        ["/cp/ops/monitoring/api", "Хариултын төлөвийн кодоор хүсэлт, RPS, алдаа, p95"],
        ["/cp/ops/monitoring/external", "Гадаад систем бүрийн алдааны хувь ба p95"],
        ["/cp/ops/monitoring/infra", "CPU, санах ой, диск, Postgres-ийн холболт (%)"],
        ["/cp/ops/alerts", "Alertmanager одоо юу дуугарч байгаа, severity, чимээгүйлсэн эсэх"],
      ],
    },
    {
      kind: "split",
      eyebrow: "Мониторинг · Backend",
      title: "Утсаар *PromQL* дамжихгүй",
      points: [
        "Хөтөч цувааны нэрээс сонгоно, query сервер дээр.",
        "Нэр бүрийн query нь /health-ийн тоотой ижил — график ба нүүр зөрөхгүй.",
        "Мэдэгдэхгүй нэр эсвэл хугацаа → 400 unknown series or range.",
      ],
      codeLabel: "GET /api/platform/v1/metrics/series",
      code: "?names=rps,error_rate,p95&range=1h\n\n15m → алхам 15с\n1h  → алхам 1м\n6h  → алхам 2м\n24h → алхам 5м\n7d  → алхам 30м",
    },
    {
      kind: "stats",
      eyebrow: "Мониторинг · Хязгаар",
      title: "Хязгаар нь *кодонд* бичигдсэн",
      stats: [
        { value: "5", label: "хугацааны сонголт: 15м-ээс 7х хүртэл" },
        { value: "12", label: "нэг хүсэлтэд цувааны нэр хүртэл" },
        { value: "5 сек", label: "нэг асуулгын хязгаар (monitoringTimeout)" },
        { value: "1 мин", label: "графикууд шинэчлэгдэх давтамж" },
      ],
    },
    {
      kind: "cards",
      eyebrow: "Мониторинг · Унавал",
      title: "Хэмжээгүй бол *тэг* биш",
      cards: [
        {
          tag: "PROMETHEUS_URL",
          title: "Тохируулаагүй",
          text: "Дэлгэц тэгээр биш «PROMETHEUS_URL тохируулаагүй» гэсэн мэдэгдэл харуулна.",
        },
        {
          tag: "measured: false",
          title: "Өгөгдөлгүй цуваа",
          text: "Хавтгай тэг биш «хэмжээгүй». NaN ба ±Inf цэг графикт завсар болно.",
        },
        {
          tag: "/health",
          title: "Хэзээ ч 500 биш",
          text: "Хэсэг бүр бие даан унана: Prometheus унасан ч дохио, нөөцлөлт, арын ажил хэвээр.",
        },
      ],
    },
    {
      kind: "flow",
      eyebrow: "Дата агуулах · reports.* /dwh",
      title: "Асуултаа үгээр, хариу *SQL-тэй*",
      nodes: [
        { title: "Асуулт", text: "1–2000 тэмдэгт" },
        { title: "Загвар", text: "{sql, explanation} JSON" },
        { title: "selectOnly", text: "select/with, ; үгүй" },
        { title: "dwh.ask", text: "read-only, 5 сек" },
        { title: "Мөрүүд", text: "200 хүртэл, SQL ил" },
      ],
      caption: "Загвар нь консолын Тохиргоо → AI-д сонгосон provider ба model (llm.Chat).",
    },
    {
      kind: "table",
      eyebrow: "Дата агуулах · dwh schema",
      title: "Хуулбар биш, *mart*",
      head: ["Mart", "Эх сурвалж", "Агуулга"],
      rows: [
        ["dim_organisation", "registry.tenants", "Нэг байгууллага нэг мөр"],
        ["fact_usage_daily", "registry.usage_events", "өдөр × байгууллага × metric"],
        ["fact_activity_daily", "workspace.audit_events", "өдөр × байгууллага × action"],
        ["fact_growth_daily", "registry.users", "Өдөрт шинэ хүн, гишүүнчлэл, байгууллага"],
        ["loads", "—", "Mart бүрийн сүүлийн ачаалалт"],
      ],
    },
    {
      kind: "split",
      eyebrow: "Дата агуулах · Хамгаалалт",
      title: "Загварын SQL-д *итгэхгүй*",
      points: [
        "dwh.ask нь SECURITY DEFINER, эзэмшигч gerege_nexus_dwh_reader — зөвхөн dwh-д SELECT.",
        "Функц дотор SET ROLE хориотой — сессийн role руу буцахгүй.",
        "Хоёр дахь statement алдаа; бичилтийг транзакц ба эрх хоёулаа татгалзана.",
      ],
      codeLabel: "ask.go → query",
      code: "BEGIN READ ONLY\nSET LOCAL statement_timeout = '5s'\nSELECT dwh.ask(<sql>, 200)\nROLLBACK",
    },
    {
      kind: "stats",
      eyebrow: "Дата агуулах · Ачаалалт",
      title: "Mart бүр *бүтнээр* дахин бичигдэнэ",
      stats: [
        { value: "1 цаг", label: "ачаалалтын давтамж (loadEvery)" },
        { value: "10 мин", label: "нэг ачаалалтын timeout" },
        { value: "200", label: "AI хариуны мөрийн дээд хязгаар" },
        { value: "30", label: "BI самбарын өдрийн үйлдлийн шугам, хоногоор" },
      ],
      takeaway: "Mart тус бүр өөрийн транзакцид — нэг нь унавал бусад нь шинэ хэвээр.",
    },
    {
      kind: "statement",
      eyebrow: "Нөөцлөлт · backups.*",
      title: "Туршаагүй нөөц бол *нөөц* биш",
      pill: "App нь pg_dump ажиллуулдаггүй — бүртгэл уншиж, сэргээлтийн туршилтыг тэмдэглэнэ",
    },
    {
      kind: "table",
      eyebrow: "Нөөцлөлт · Дүрэм",
      title: "26 цаг, *30* хоног",
      head: ["Нөхцөл", "Хэвийн"],
      rows: [
        ["Сүүлийн backup", "26 цагаас шинэ ба ok"],
        ["Сүүлийн restore_test", "30 хоногоос шинэ"],
        ["Сүүлийн 30 хоногийн backup", "Нэг ч алдаатай биш"],
        ["Аль нэг нь биелэхгүй", "«Анхаарах зүйл байна» + шалтгаан нэг мөрөнд"],
      ],
    },
    {
      kind: "cards",
      eyebrow: "Нөөцлөлт · Хамгаалалт",
      title: "Буруу товч өгөгдөл *дарахгүй*",
      cards: [
        {
          tag: "CapSettingsWrite",
          title: "Бичих эрх",
          text: "Туршилт бүртгэх нь superadmin ба operator; support, auditor зөвхөн уншина.",
        },
        {
          tag: "operator.Do",
          title: "Нэг транзакц",
          text: "restore_test мөр ба backup.restore_test аудит хамт бичигдэнэ — нэг нь нөгөөгүйгээр үлдэхгүй.",
        },
        {
          tag: "API",
          title: "Устгах зам алга",
          text: "Түүхийн мөр устгах, засах endpoint байхгүй — зөвхөн унших ба нэмэх.",
        },
        {
          tag: "Хост",
          title: "Сэргээлт гараар",
          text: "App сэргээлт эхлүүлэхгүй. Хост дээр сэргээгээд, дараа нь энд бүртгэнэ.",
        },
      ],
    },
    {
      kind: "layers",
      eyebrow: "Хуваалцсан загвар",
      title: "Консолын *session-ийг* зээлдэнэ",
      layers: [
        { name: "Хост", items: ["reports.*", "backups.*"] },
        { name: "proxy.ts", items: ["consoleAppHostDecision", "/ → rewrite эсвэл 308", "бусад зам 404"] },
        { name: "Frame", items: ["AppFrame.tsx", "cp.me()", "консолын нэвтрэх маягт"] },
        { name: "Консолын API", items: ["/api/platform/v1", "cp_session host-only", "HostGate + CIDR жагсаалт"] },
      ],
    },
    {
      kind: "cards",
      eyebrow: "Deploy",
      title: "Гурван зүйл *зэрэг* хэрэгтэй",
      cards: [
        { tag: "1", title: "nginx", text: "<app>.<домэйн> → frontend." },
        { tag: "2", title: "Frontend env", text: "REPORTS_HOST эсвэл BACKUPS_HOST. Хоосон бол production-д 404." },
        {
          tag: "3",
          title: "ALLOWED_ORIGINS",
          text: "Консолын API-д https://<app>.<домэйн>. Нэг домэйны дэд домэйн — SameSite=Strict cookie нэг сайтынх.",
        },
      ],
    },
    {
      kind: "end",
      title: "Дэлгэрэнгүйг *баримтаас*",
      sub: "Хост, эрх, унах нөхцөл бүрийг кодоос уншиж бичсэн.",
      links: [
        { label: "Мониторинг", href: "/docs/systems-monitoring" },
        { label: "Дата агуулах", href: "/docs/systems-dwh" },
        { label: "Нөөцлөлт", href: "/docs/systems-backups" },
        { label: "Дэд домэйнууд", href: "/docs/systems-subdomains" },
        { label: "Runbook", href: "/docs/runbooks" },
        { label: "Бүх слайд", href: "/docs/presentations" },
      ],
    },
  ],
};

export default deck;
