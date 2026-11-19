import type { Deck } from "../types";

const deck: Deck = {
  slug: "nexus",
  eyebrow: "Ерөнхий тойм",
  title: "Gerege Nexus",
  description: "Байгууллага, иргэн, операторыг нэг бинараас, тус тусын эрх ба өгөгдлийн хилтэйгээр нэгтгэх хаалттай суурь платформ.",
  hosts: ["nexus.gerege.net", "+8 хост"],
  slides: [
    {
      kind: "cover",
      eyebrow: "Gerege Eco System",
      title: "Gerege *Nexus*",
      sub: "Байгууллага, иргэн, операторыг нэгтгэх хаалттай суурь платформ",
      tags: ["Нэг бинарь", "e-ID", "RLS", "pkg/nexus", "Distribution"],
      meta: "nexus.gerege.net · v1.168.0",
    },
    {
      kind: "cards",
      eyebrow: "Асуудал",
      title: "Бүтээгдэхүүн бүр *суурийг* дахин барьдаг",
      cards: [
        {
          tag: "01",
          title: "Нэвтрэлт ба эрх",
          text: "e-ID, session, үүрэг бүрийг шинээр бичнэ. Эрх handler дотор тарвал алдаа нуугдана, бүтэн зураг харагдахгүй.",
        },
        {
          tag: "02",
          title: "Өгөгдлийн хил",
          text: "Ганц мартсан `WHERE tenant_id` өөр байгууллагын мөрийг задруулж болно.",
        },
        {
          tag: "03",
          title: "Ажиллагаа",
          text: "Консол, нөөцлөлт, мониторинг, баримт, deploy — бизнесийн бус ажил бүтээгдэхүүн бүрд давтагдана.",
        },
      ],
    },
    {
      kind: "statement",
      eyebrow: "Хариулт",
      title: "Нэг *цөм* — олон бүтээгдэхүүн.",
      pill: "Цөм ерөнхий чадварыг, бүтээгдэхүүн өөрийн домэйнийг эзэмшинэ",
    },
    {
      kind: "cards",
      eyebrow: "Юу вэ",
      title: "Гурван орон зай, *нэг* бинарь",
      cards: [
        {
          tag: "Байгууллага",
          title: "Ажлын орон зай",
          text: "Байгууллага бүр өөрийн tenant: гишүүд, эрх, суулгасан апп, баримт, тайлан, аудит.",
        },
        {
          tag: "Иргэн",
          title: "«Миний гэр»",
          text: "Хүн бүр өөрийн орчинтой; олон байгууллагын гишүүн байж, хооронд нь шилжинэ.",
        },
        {
          tag: "Оператор",
          title: "Консол",
          text: "Суулгацыг удирдах тусдаа консол — өөр бүртгэл, өөр cookie, өөр эрх.",
        },
      ],
      takeaway: "Хаалттай: зөвхөн эрх олгосон хэрэглэгч e-ID-ээр нэвтэрнэ.",
    },
    {
      kind: "table",
      eyebrow: "Архитектур",
      title: "Гурван урсгал бие биеэ *import* хийхгүй",
      head: ["", "Ажлын", "Хүний", "Операторын"],
      rows: [
        ["Хэнд", "Байгууллага доторх хүн", "Хүн өөрөө", "Суулгацын оператор"],
        ["API", "/api/v1/*", "/api/v1/me/*", "/api/platform/v1/*"],
        ["Cookie", "session_token", "session_token", "cp_session"],
        ["DB role", "gerege_nexus_tenant", "gerege_nexus_tenant", "gerege_nexus_operator"],
        ["Go багц", "internal/workspace/*", "internal/workspace/person", "internal/console/*"],
      ],
    },
    {
      kind: "layers",
      eyebrow: "Давхарга",
      title: "Давхарга бүр зөвхөн *доошоо* хамаарна",
      layers: [
        { name: "Клиент", items: ["Хөтөч", "macOS", "Windows", "iOS/iPadOS", "Android"] },
        { name: "Frontend · Next.js 16", items: ["Ажлын орон зай", "Хүний орон зай", "Консол", "Консолын апп", "Баримт"] },
        { name: "API · Go 1.26", items: ["/api/v1", "/me", "/api/platform/v1", "CORS · CSRF · LoadShedder"] },
        { name: "Цөм · internal/platform", items: ["dbguard", "security · config · flags", "telemetry", "Гадаад клиентүүд"] },
        { name: "Өгөгдөл", items: ["PostgreSQL 16: workspace · registry · operator", "Redis 7", "S3 нөөц"] },
      ],
    },
    {
      kind: "flow",
      eyebrow: "Өгөгдлийн тусгаарлалт",
      title: "Мартсан WHERE *юу ч* буцаахгүй",
      nodes: [
        { title: "Query", text: "Хүсэлтийн контексттэй pgxpool" },
        { title: "PrepareConn", text: "dbguard холболт ба хэн гэдгийг мэднэ" },
        { title: "SET ROLE", text: "gerege_nexus_tenant + app.current_tenant / current_user" },
        { title: "RLS", text: "Зөвхөн тэр байгууллага эсвэл хүний мөр" },
      ],
      caption: "WHERE tenant_id үндсэн хяналт хэвээр; dbguard + RLS бол хоёр дахь давхарга.",
    },
    {
      kind: "stats",
      eyebrow: "Баталгаа",
      title: "Тоог *тест* хамгаалдаг",
      stats: [
        { value: "367", label: "HTTP зам, 95 нь операторынх — golden файлаар шалгана" },
        { value: "36 · 58 · 9", label: "workspace · registry · operator хүснэгт — schema_split_test" },
        { value: "0", label: "Цөмийн каталог дахь бизнес апп" },
        { value: "20", label: "Цөмийг авч явдаг distribution: 18 Go dependency, 2 snapshot" },
      ],
      takeaway: "Тест онолыг биш, буруу зүйл чимээгүй нэвтрэхийг хардаг.",
    },
    {
      kind: "cards",
      eyebrow: "Танилт",
      title: "Эрхийг *сервер* шийднэ",
      cards: [
        {
          tag: "e-ID",
          title: "Олон рэйл, нэг асуулт",
          text: "e-ID, passkey, нууц үг, Google, Apple, GitHub, SSO — бүгд «аль локал бүртгэл вэ» гэж төгсөнө.",
        },
        {
          tag: "private",
          title: "Хаалттай горим",
          text: "e-ID баталгаажсан нь эрх олгохгүй: урьдчилан бүртгэсэн эсвэл урилгатай хүн л орно.",
        },
        {
          tag: "12 ц",
          title: "Session",
          text: "Ажлын 12 цаг, идэвхгүй 90 минут; консол 8 цаг, хоёр дахь хүчин зүйл заавал.",
        },
        {
          tag: "256 бит",
          title: "Token",
          text: "crypto/rand-аар үүсч, санд зөвхөн SHA-256 digest хадгалагдана.",
        },
      ],
    },
    {
      kind: "table",
      eyebrow: "Операторын эрх",
      title: "Дөрвөн үүрэг — *шат* биш",
      head: ["Чадвар", "superadmin", "operator", "support · auditor"],
      rows: [
        ["tenant.read · audit.read", "●", "●", "● · ●"],
        ["tenant.create · settings.write", "●", "●", "— · —"],
        ["user.impersonate", "●", "—", "● · —"],
        ["tenant.delete · deploy.trigger", "●", "—", "— · —"],
      ],
    },
    {
      kind: "statement",
      eyebrow: "Хатуу дүрэм",
      title: "Nexus бол *цэвэр* цөм — бизнес аппгүй.",
      pill: "Олон апп ашиглах ерөнхий чадвар уу, нэг домэйн уу? Домэйн цөмд орохгүй.",
    },
    {
      kind: "split",
      eyebrow: "Апп загвар",
      title: "Апп *pkg/nexus*-ээр өөрийгөө зарлана",
      points: [
        "Апп өөрийн repo-д бичигдэнэ: App Store-оор эсвэл distribution-ий локал апп болж ирнэ.",
        "Эрх, цэс, маршрутаа платформд даалгана — суулгалт ба эрхийг платформ шалгана.",
        "Өөрийн schema-тай ирнэ; гарын үсэгтэй каталогоос суулгана.",
      ],
      codeLabel: "main.go · pkg/nexus",
      code: `func main() {
    mymodule.New(db) // calls nexus.Register
    host.Run()
}

type Module interface {
    ID() string
    // Name, Version, Dependencies …
    Permissions() []PermissionDefinition
    Menus() []MenuDefinition
    RegisterRoutes(r chi.Router,
        workspaceAuth func(http.Handler) http.Handler)
}`,
    },
    {
      kind: "steps",
      eyebrow: "Distribution",
      title: "Бүтээгдэхүүн цөмийг *авч*, брэндлээд түгжинэ",
      steps: [
        { title: "Авах", text: "go.mod-д …/backend vX.Y.Z, эсвэл core/ snapshot." },
        { title: "Нэмэх", text: "main.go-д өөрийн аппуудаа nexus.Register, дараа нь host.Run." },
        { title: "Брэндлэх", text: "Орчны хувьсагч ба /brand хавтас — цөмийн код засахгүй." },
        { title: "Түгжих", text: "backend/vX.Y.Z tag ба core.lock; distribution-ci pseudo-version-ийг унагана." },
        { title: "Шинэчлэх", text: "Нэг commit-оор tag солино; буцаахад өмнөх tag руу go get." },
      ],
      takeaway: "Жишээ: contract.mn, enotary.mn, App Store.",
    },
    {
      kind: "split",
      eyebrow: "Брэнд",
      title: "Брэнд бол *тохиргоо*, fork биш",
      points: [
        "Нэр, лого, өнгө, загварыг орчны хувьсагчаар өгнө.",
        "brand/copy.json нь i18n түлхүүрийг хэл тус бүрээр дарна.",
        "Зөвшөөрөгдөөгүй утга чимээгүй хаягдана; контейнер дахин асахад хүчинтэй.",
      ],
      codeLabel: ".env",
      code: `BRAND_NAME=Gerege Documents
BRAND_LOGO_URL=/brand/logo.svg
BRAND_THEME_COLOR=#2f4fe0
BRAND_THEME_STYLE=nexus
BRAND_THEME_ACCENT=cobalt
BRAND_COPY_FILE=/brand/copy.json
BRAND_THEME_CSS_FILE=/brand/theme.css`,
    },
    {
      kind: "layers",
      eyebrow: "Хостын зураг",
      title: "Нэг frontend, нэг API — *hostname* л салгана",
      layers: [
        { name: "Ажлын орчин", items: ["nexus.gerege.net · /api/v1"] },
        { name: "Оператор", items: ["admin.* · /cp", "monitoring.*", "reports.* · DWH", "backups.*"] },
        { name: "Нээлттэй", items: ["docs.* · нэвтрэлтгүй"] },
        { name: "Хөгжүүлэгч ба AI", items: ["developer.* · OAuth2 клиент", "mcp.* · Claude, ChatGPT, Gemini"] },
        { name: "Бусдын дотор", items: ["embed.* · Telegram, өөр Nexus"] },
      ],
    },
    {
      kind: "cards",
      eyebrow: "Аюулгүй байдал",
      title: "Хил бүрийг *хоёр* давхарга сахина",
      cards: [
        {
          tag: "Host",
          title: "Тусдаа ambient authority",
          text: "cp_session host-only, SameSite=Strict. Байгууллагын админы данс хулгайлагдсан ч консолд хүрэхгүй.",
        },
        {
          tag: "Lockout",
          title: "Таамаглалын хамгаалалт",
          text: "15 минутад 5 амжилтгүй оролдлого — түгжээ.",
        },
        {
          tag: "Audit",
          title: "Impersonation",
          text: "Хэрэглэгчийн өгөгдөлд хүрдэг цорын ганц консолын үйлдэл — хугацаатай, бүртгэгддэг.",
        },
        {
          tag: "Frame",
          title: "frame-ancestors 'none'",
          text: "Зөвхөн embed.* хост frame-д орно; бусад бүгд хаалттай.",
        },
      ],
      takeaway: "CI: govulncheck, gosec, migration-backed race test.",
    },
    {
      kind: "flow",
      eyebrow: "Ажиллагаа",
      title: "main-ээс prod руу *автоматаар*",
      nodes: [
        { title: "Push main", text: "CI тест ба image зэрэг" },
        { title: "GHCR", text: "Image нэг удаа, commit SHA-гаар" },
        { title: "deploy-dev.yml", text: "Self-hosted runner, зөвхөн main" },
        { title: "Health 180 с", text: "/health ба нүүр хуудас" },
        { title: "Буцаалт", text: "Эрүүл биш бол өмнөх tag, job улаан" },
      ],
      caption: "Буцаалт image-ийг л буцаана: migration нэг хувилбарын турш хойш нийцтэй байх ёстой.",
    },
    {
      kind: "cards",
      eyebrow: "Хүрээ",
      title: "Хоёр хэл, *дөрвөн* native клиент",
      cards: [
        {
          tag: "mn · en",
          title: "Хэл",
          text: "Монгол эх сурвалж, англи орчуулга ба буцах хэл. Бусад хэл 2026-11-03-нд хасагдсан.",
        },
        {
          tag: "Native",
          title: "Nexus Work",
          text: "SwiftUI, WinUI 3, Kotlin — вэб shell-тэй bridge гэрээгээр ярилцана.",
        },
        {
          tag: "1.168.0",
          title: "Одоогийн хувилбар",
          text: "PlatformVersion; image-д ldflags-аар шатаагдаж, манифестын platform шаардлагыг шалгана.",
        },
      ],
    },
    {
      kind: "cards",
      eyebrow: "Цаашид",
      title: "Нээлттэй *ажил* баримтад бичигдсэн",
      cards: [
        {
          tag: "Tag",
          title: "Snapshot → tag",
          text: "Snapshot distribution одоо main-ий SHA-г дагана; дүрэм нь tag-ийг дагах.",
        },
        {
          tag: "Host",
          title: "monitoring.*",
          text: "Changelog 1.63.0-ийн дагуу production-д хараахан нээгдээгүй.",
        },
        {
          tag: "Store",
          title: "Апп каталогоос",
          text: "Шалгуур: нэг ч бизнес аппгүй ачаалж, апп бүрийг каталогоос авдаг платформ.",
        },
      ],
    },
    {
      kind: "end",
      title: "Кодоос уншиж *бичсэн* баримт",
      sub: "Дугаар, нэр бүр backend/, frontend/, deploy/ дотор шалгагдсан.",
      links: [
        { label: "Архитектур", href: "/docs/architecture" },
        { label: "Танилт ба эрх", href: "/docs/identity" },
        { label: "Distribution", href: "/docs/distribution" },
        { label: "Дэд домэйнууд", href: "/docs/systems-subdomains" },
        { label: "Ажиллагаа", href: "/docs/operations" },
        { label: "Бусад слайд", href: "/docs/presentations" },
      ],
    },
  ],
};

export default deck;
