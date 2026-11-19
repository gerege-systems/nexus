import type { Deck } from "../types";

const deck: Deck = {
  slug: "developer",
  eyebrow: "Хөгжүүлэгчид",
  title: "Nexus дээр апп бүтээх",
  description: "Хөгжүүлэгчийн портал, pkg/nexus-ээр апп бичих, локал ба App Store апп, багц апп, гарын үсэгтэй каталог, баримтын сайт.",
  hosts: ["developer.*", "docs.*"],
  slides: [
    {
      kind: "cover",
      eyebrow: "Gerege Nexus · Хөгжүүлэгчид",
      title: "Цөм бол платформ, апп бол *таных*",
      sub: "pkg/nexus-ээр бичиж, өөрийн repo-д хадгалж, App Store-оор түгээнэ.",
      tags: ["developer.*", "pkg/nexus", "App Store", "docs.*"],
      meta: "Gerege Nexus · 2026",
    },
    {
      kind: "cards",
      eyebrow: "Асуудал",
      title: "Цөм дотор бичсэн апп *чимээгүй* эвдэрдэг",
      cards: [
        {
          tag: "Schema",
          title: "Бүх аппын хүснэгт хамт",
          text: "Хүснэгт зөвхөн платформын migration-д үүсдэг байсан тул суулгац бүр репод байхаа больсон аппуудын schema-г ч авч явдаг байв.",
        },
        {
          tag: "Эрх",
          title: "Нэрээр жагсаасан switch",
          text: "Өөр репод салгагдсан апп switch-ээс алга болоход compile алдаа биш — чимээгүй сулрал: ажилласаар, харин хаагдахаа больсон.",
        },
        {
          tag: "Цэс",
          title: "Хоосон тогтмол бүлгүүд",
          text: "«App», «Тохиргоо» гэсэн хоёр толгой апп бүрт ижил хайрцаг тулгаж, ихэнх нь хоосон эсвэл утгагүй нэртэй байв.",
        },
      ],
    },
    {
      kind: "statement",
      eyebrow: "Хатуу дүрэм",
      title: "Nexus бол *цэвэр цөм* — бизнесийн апп энд бичигдэхгүй",
      pill: "Апп өөрийн repo-д эсвэл distribution-д амьдарна",
    },
    {
      kind: "cards",
      eyebrow: "Цөм юуг эзэмших вэ",
      title: "Нэг асуулт: ерөнхий чадвар уу, *домэйн* уу?",
      cards: [
        {
          tag: "Цөмд",
          title: "Олон апп ашиглах чадвар",
          text: "Танилт ба эрх, байгууллага ба хүн, апп суулгах, цэс, хүсэлт/мэдэгдэл, файл, гарын үсэг, тайлан, AI, консол.",
        },
        {
          tag: "Цөмөөс гадна",
          title: "Нэг бизнесийн домэйн",
          text: "Баримт бичиг, нотариат, гэрээ, төлбөр, туршилтын болон демо апп — бүгд цөмөөс гадна.",
        },
        {
          tag: "Турших",
          title: "Апп бичихгүйгээр",
          text: "Шинэ рэйлийг турших хэрэгтэй бол pkg/nexus-ийн гэрээ ба nexustest-ээр туршина.",
        },
      ],
      takeaway: "«Демо хүсэлт» ба «Баримт бичиг»-ийн дэлгэцүүд энэ дүрмээр цөмөөс хасагдсан.",
    },
    {
      kind: "cards",
      eyebrow: "developer.*",
      title: "Хөгжүүлэгчийн портал — *OAuth2* клиентийн газар",
      cards: [
        {
          tag: "/dev/apps",
          title: "OAuth2 клиент",
          text: "Үүсгэх, засах, устгах, secret солих; буцах хаяг, scope, гарын үсгийн түлхүүр, token ба зөвшөөрөл.",
        },
        {
          tag: "/dev/ca",
          title: "e-ID CA өргөдөл",
          text: "Итгэмжлэгдсэн тал (RP) болох өргөдөл: AUTH, SIGN эсвэл хоёулаа. Шийдвэрийг оператор консолд гаргана.",
        },
        {
          tag: "/dev/docs",
          title: "Баримт ба SDK",
          text: "Гарын авлага, OIDC цэгүүд, scope-ийн тайлбар, e-ID, iOS, Android, desktop SDK холбоос.",
        },
      ],
      takeaway: "Хөгжүүлэгч бол платформын энгийн хэрэглэгч — e-ID-ээр нэвтэрнэ, оператор биш.",
    },
    {
      kind: "stats",
      eyebrow: "Портал тоогоор",
      title: "Клиентээс *CA өргөдөл* хүртэл нэг сайтад",
      stats: [
        { value: "8", label: "/dev доорх дэлгэц" },
        { value: "3", label: "Grant: authorization_code (PKCE), refresh_token, client_credentials" },
        { value: "10", label: "Нэг хүний зэрэг PENDING өргөдлийн дээд хязгаар" },
        { value: "1", label: "Удаа л client_secret харагдана — үүсгэх эсвэл солих үед" },
      ],
      takeaway: "11 дэх PENDING өргөдөл 429 авна; шийдсэнийг дахин шийдвэл 409.",
    },
    {
      kind: "steps",
      eyebrow: "Тэгээс нийтлэгдсэн апп хүртэл",
      title: "Таван алхамаар *App Store*-д",
      steps: [
        { title: "Өөрийн repo", text: "Nexus repo-д биш. Апп pkg/nexus-ээр өөрийгөө бүртгүүлнэ." },
        { title: "Бүрэн manifest", text: "id, name, short_name, version, platform, surfaces, labels.mn." },
        { title: "Эрх, schema", text: "Permissions-ийг платформд даалгаж, өөрийн migration ба RLS-тэй schema." },
        { title: "Submit", text: "release.sh: багцыг digest-ээр түгжиж, manifest-ийг App Store-д илгээнэ." },
        { title: "Review", text: "Хянагч нийтэлмэгц бусад платформ «Глобал» табаас нэмнэ." },
      ],
      takeaway: "Ижил id-тай тул локал хувилбарыг солиход суулгац, өгөгдөл хэвээр үлдэнэ.",
    },
    {
      kind: "split",
      eyebrow: "pkg/nexus",
      title: "Апп өөрийгөө *зарлана*, платформ угсарна",
      points: [
        "nexus.Register бол компиляцын үеийн бүртгэл: маршрут, цэс, кодын шалгалт бүгд эндээс асууна.",
        "RegisterRoutes-ийн middleware суулгасан эсэх ба эрхийг аль хэдийн шийдсэн.",
        "Migration-аа embed хийж конструктороос өгнө — суулгах үед л ажиллана.",
      ],
      codeLabel: "backend/pkg/nexus",
      code: `type Module interface {
    ID() string
    Name() string
    Version() string
    Dependencies() []Dependency
    Permissions() []PermissionDefinition
    Menus() []MenuDefinition
    RegisterRoutes(r chi.Router,
        workspaceAuth func(http.Handler) http.Handler)
}

//go:embed migrations/*.sql
var migrations embed.FS`,
    },
    {
      kind: "split",
      eyebrow: "Эрх ба цэс",
      title: "Эрхийг платформ шалгана, цэсийг *апп* нэрлэнэ",
      points: [
        "RoutePermissionPrefix: GET/HEAD-д prefix.read, өөрчлөх бүхэнд prefix.manage.",
        "Хоосон мөр бол бодит хариулт: «платформ бүү хаа», апп өөрөө шалгана.",
        "Бүлгийг дотор нь юу байгаагаар нэрлэ; дэлгэц бүр parent_id-ээр бүлгээ заана.",
        "«App», «Modules»-ийг manifest-ийн шалгалт татгалзана.",
      ],
      codeLabel: "manifest · menus",
      code: `"menus": [
  { "id": "contracts", "label": "Contracts",
    "labels": { "mn": "Гэрээ" }, "icon": "file-text" },
  { "id": "contract_list", "parent_id": "contracts",
    "label": "All contracts", "labels": { "mn": "Бүх гэрээ" },
    "path": "/apps/contracts", "icon": "list" }
]`,
    },
    {
      kind: "table",
      eyebrow: "Апп хаанаас ирэх вэ",
      title: "Ялгаа нь *хаанаас* ирж байгаа л",
      head: ["", "Локал апп", "App Store апп", "Багц апп (package)"],
      rows: [
        ["Эзэмшигч", "Платформ, distribution өөрөө", "Нийтлэгч", "Нийтлэгч"],
        ["Бүртгэл", "Distribution-ий каталог", "Гарын үсэгтэй registry", "Каталогт нэрлэсэн container image"],
        ["Хяналт", "Платформын баг", "App Store-ын review", "Review + digest-ээр бэхэлсэн image"],
        ["Шинэчлэлт", "Платформын release-тэй", "Шинэ хувилбар нийтлэгдмэгц", "Каталогт шинэ хувилбар гармагц"],
        ["Өгөгдөл", "Платформын DB", "Платформын DB", "Энэ платформын DB, өөрийн schema"],
      ],
    },
    {
      kind: "flow",
      eyebrow: 'type: "package"',
      title: "Багц апп host-д *нэг ч мөр* нэмэхгүй",
      nodes: [
        { title: "Manifest", text: "image@sha256 — tag-аас татгалзана" },
        { title: "Гарын үсэгтэй каталог", text: "runner өөрөө шалгаж тулгана" },
        { title: "package-runner", text: "Reconcile 15 секунд тутам" },
        { title: "nexus_pkg_<slug>", text: "Өөрийн role, NOBYPASSRLS" },
        { title: "/app/<slug>", text: "Shell iframe-гүй mount хийнэ" },
      ],
      caption: "Docker socket ба DB-ийн эзний эрхийг зөвхөн runner барина; API хүрэхгүй.",
    },
    {
      kind: "layers",
      eyebrow: "Каталогийн эх сурвалж",
      title: "Registry унасан ч store *зогсохгүй*",
      layers: [
        { name: "Remote registry", items: ["Ed25519 гарын үсэг", "ETag, 304", "Sync анхдагч 1h"] },
        { name: "Disk cache", items: ["Гарын үсгийг дахин шалгана", "Replay-ийн доод хязгаар", ".tmp → rename"] },
        { name: "Bundled file", items: ["catalog/apps.json", "Release-тэй хамт", "Сүүлчийн fallback"] },
      ],
    },
    {
      kind: "cards",
      eyebrow: "Итгэлцэл",
      title: "Гарын үсэг таарахгүй бол *юу ч* хүрэхгүй",
      cards: [
        {
          tag: "Submit",
          title: "CI нийтэлдэггүй",
          text: "publish-catalog зөвхөн submit хийнэ; registry-д in_review болж, хүн developer.gerege.mn/review-д нийтэлнэ.",
        },
        {
          tag: "Replay",
          title: "Хуучин каталог татгалзана",
          text: "generated_at гарын үсэг дотор; хүлээж авснаас хуучин баримт ErrStaleCatalog авна.",
        },
        {
          tag: "Digest",
          title: "Image-ийн агуулга баталгаатай",
          text: "Image digest-ээр бэхлэгдсэн тул каталогийн гарын үсэг image-ийг ч баталгаажуулна. Cosign одоогоор шаардлагагүй.",
        },
      ],
    },
    {
      kind: "cards",
      eyebrow: "docs.*",
      title: "Баримт бол *нэвтрэлтгүй*, статик сайт",
      cards: [
        {
          tag: "Build",
          title: "Ажиллах үед Markdown нээхгүй",
          text: "Хуудас бүр build-ийн үед статикаар үүснэ; консолын session, API ашиглахгүй.",
        },
        {
          tag: "pages.mjs",
          title: "Ганц жагсаалт",
          text: "Хуудас нэмэх, хасах нь нэг газар. Ороогүй файл руу заасан холбоос GitHub руу явна.",
        },
        {
          tag: "Унших",
          title: "Хайлт, орчуулга, Mermaid",
          text: "⌘K хайлт, хэл солих, GitHub дээр засах; орчуулгагүй хэл монгол эх рүү 308.",
        },
      ],
    },
    {
      kind: "statement",
      eyebrow: "/docs/presentations",
      title: "Илтгэл ч *өгөгдөл* — slide бүр нэг санаа",
      pill: "Deck бол TypeScript файл; 1920×1080 тайзан дээр зурагдана",
    },
    {
      kind: "end",
      title: "Апп-аа *өөрийн repo*-д эхлүүл",
      sub: "pkg/nexus-ээр бич, manifest-ээ бүрэн болго, App Store-д submit хий.",
      links: [
        { label: "App бичих", href: "/docs/modules" },
        { label: "Багц апп", href: "/docs/packages" },
        { label: "App Store бүртгэл", href: "/docs/systems-app-store" },
        { label: "Хөгжүүлэгчийн портал", href: "/docs/systems-developer" },
        { label: "Баримт бичиг", href: "/docs/systems-docs" },
        { label: "Бүх илтгэл", href: "/docs/presentations" },
      ],
    },
  ],
};

export default deck;
