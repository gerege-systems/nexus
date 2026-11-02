/**
 * website — The public landing page: what the platform is, before anyone
 * signs in.
 */
export const website = {
  // The menu follows the order of the page, so a reader who picks the first
  // item lands near the top rather than at the bottom. Which of these appear
  // depends on which sections the deployment renders — see src/shared/landing.ts.
  "website.menu.architecture": { mn: "Архитектур", en: "Architecture" },
  "website.menu.applications": { mn: "Аппууд", en: "Applications" },
  "website.menu.platform": { mn: "Платформын суурь", en: "Platform" },
  "website.menu.trust": { mn: "Аюулгүй байдал", en: "Security" },
  "website.menu.technology": { mn: "Технологи", en: "Technology" },
  // The section is `#features`; what it argues is that identity is the floor.
  "website.menu.identity": { mn: "Танилт", en: "Identity" },
  "website.menu.console": { mn: "Консол", en: "Console" },
  "website.menu.developers": { mn: "Хөгжүүлэгчид", en: "Developers" },
  // Leaves the product for the published documentation. The other menu items
  // scroll within this page, so this one is marked as leaving.
  "website.menu.docs": { mn: "Баримт бичиг", en: "Documentation" },
  "website.menu.toggle": { mn: "Цэс", en: "Menu" },

  "website.action.sign_in": { mn: "Нэвтрэх", en: "Sign in" },
  "website.action.sign_in_password": { mn: "Нууц үгээр нэвтрэх", en: "Sign in with a password" },
  "website.action.eid_sign_in": { mn: "eID-ээр нэвтрэх", en: "Sign in with eID" },
  // The second way in, beside "Sign in": the header's accent button, the
  // hero's and the closing band's. On the home page it opens the sign-in card
  // in place; everywhere else it is the link to /login.
  "website.action.visit_platform": { mn: "Платформд зочлох", en: "Visit the platform" },
  "website.action.get_started": { mn: "Эхлэх", en: "Get started" },

  // ─── Hero ──────────────────────────────────────────────────────────────────
  // Every line of the first screen is a key, because every line is a claim
  // about the deployment: a distribution rewrites them in copy.json and the
  // page follows. The defaults describe the platform, not any one product.
  //
  // The two short facts above the headline. Not a rating and not a customer
  // count — this image cannot know either for any deployment, and a number it
  // made up would be printed on somebody's front door.
  "website.hero.proof_title": { mn: "Gerege Eco System-ийн суурь платформ", en: "The base platform of the Gerege Eco System" },
  "website.hero.proof_body": { mn: "Нэг нэвтрэлт — бүх үйлчилгээ", en: "One sign-in for every service" },
  // The headline, as its two lines: each language chooses its own break, and
  // a line is never broken by the browser mid-phrase.
  "website.hero.title_1": { mn: "Байгууллагын бүх систем", en: "All your organisation’s systems" },
  "website.hero.title_2": { mn: "нэг найдвартай цөм дээр.", en: "on one reliable core." },
  "website.hero.lede": {
    mn: "Танилт, эрх, апп, гарын үсэг, тайлан, AI, хяналт — нэг платформд. Хүн нэг удаа {eid}-аар нэвтэрч, байгууллага бүр өөрийн хананы цаана ажиллана.",
    en: "Identity, permissions, apps, signing, reports, AI, monitoring — on one platform. A person signs in once with {eid}, and each organisation works behind its own wall.",
  },

  // ─── Pictures ──────────────────────────────────────────────────────────────
  // Alternative text for the deployment's pictures (src/features/landing/landing-media.ts). The
  // files are the deployment's, so are these words: copy.json overrides them
  // when the screenshots show something more specific.
  "website.media.hero_alt": { mn: "Гарт барьсан утсан дээр нээлттэй {brand}", en: "{brand} open on a phone held in a hand" },
  "website.media.showcase_alt_1": { mn: "{brand}-ийн нүүр дэлгэц", en: "The {brand} home screen" },
  "website.media.showcase_alt_2": { mn: "{brand}-ийн жагсаалтын дэлгэц", en: "A {brand} list screen" },
  "website.media.showcase_alt_3": { mn: "{brand}-ийн дэлгэрэнгүй дэлгэц", en: "A {brand} detail screen" },

  "website.view.features_eyebrow": { mn: "IDENTITY БА ACCESS", en: "IDENTITY AND ACCESS" },
  "website.view.features_title": {
    mn: "Нэг серверийн identity ба access урсгал",
    en: "One server-side identity and access flow",
  },
  "website.view.features_lede": {
    mn: "{brand} нь local login, eID, federated SSO-г tenant membership, role, audit болон OIDC provider-тэй нэг server-side урсгалд холбодог.",
    en: "{brand} connects local login, eID and federated SSO to tenant membership, roles, audit and its OIDC provider in one server-side flow.",
  },

  "website.feature.instant_title": {
    mn: "eID-ийн гурван суваг",
    en: "Three eID channels",
  },
  "website.feature.instant_body": {
    mn: "Регистрээр push, компьютерт QR, утсанд App2App. Урсгал бүрийг backend эхлүүлж, backend шалгана.",
    en: "Push by registration number, QR on a computer, App2App on a phone. The backend starts every flow and checks it.",
  },
  "website.feature.sso_title": { mn: "Нэг нэвтрэлт — олон систем", en: "One sign-in, many systems" },
  "website.feature.sso_body": {
    mn: "Суурилуулсан OIDC provider идэвхтэй session-ийг зөвхөн бүртгэлтэй, баталгаажсан redirect бүхий клиентэд дахин ашиглана.",
    en: "The built-in OIDC provider reuses an active session only for clients with a registered, verified redirect.",
  },
  "website.feature.passwordless_title": { mn: "Credential сервер талд үлдэнэ", en: "Credentials stay server-side" },
  "website.feature.passwordless_body": {
    mn: "eID-ийн нууц түлхүүр, provider-ийн credential хөтөчид очихгүй. Session token зөвхөн hash хэлбэрээр хадгалагдана.",
    en: "The eID secret and provider credentials never reach the browser. Session tokens are stored only as hashes.",
  },
  "website.feature.channels_title": {
    mn: "Апп ба вэб — нэг урсгал",
    en: "App and web — one flow",
  },
  "website.feature.channels_body": {
    mn: "Вэб ба утасны апп ижил backend endpoint ашиглана. Утсан дээр provider-ийн credential хадгалагдахгүй.",
    en: "The web and the phone app use the same backend endpoints. No provider credential is kept on the phone.",
  },

  "website.view.trust_eyebrow": {
    mn: "Аюулгүй байдал",
    en: "Security",
  },
  "website.view.trust_title": {
    mn: "Нууц мэдээлэл сервер дээрээ үлдэнэ",
    en: "Secrets stay on the server",
  },
  "website.view.trust_lede": {
    mn: "Нэвтрэлт, эрх, аудит, SSO — бүгд нэг серверийн урсгалд. Хөтөч, утсанд нууц түлхүүр хэзээ ч очдоггүй.",
    en: "Sign-in, permissions, audit and SSO — all in one server-side flow. A secret key never reaches the browser or the phone.",
  },
  "website.trust.cookie": { mn: "httpOnly, SameSite session cookie", en: "httpOnly, SameSite session cookie" },
  "website.trust.rbac": { mn: "Tenant-аар тусгаарласан role ба permission", en: "Roles and permissions isolated per tenant" },
  "website.trust.allowlist": { mn: "Бүртгэлтэй OAuth2 redirect URI шалгалт", en: "Registered OAuth2 redirect URI validation" },
  "website.trust.audit": { mn: "Login ба access audit event", en: "Login and access audit events" },

  // Key kept as-is: it is internal, and renaming it would touch every caller
  // for no user-visible gain. The value is what reaches the screen.
  "website.tech.erp_body": { mn: "Модульт аппууд, tenant тусгаарлалт, RBAC", en: "Modular apps, tenant isolation, RBAC" },
  "website.tech.eid_body": { mn: "Push, QR, App2App, баталгаажсан identity", en: "Push, QR, App2App, verified identity" },
  "website.tech.sso_body": { mn: "Холбогдсон аппууд, нэг session", en: "Connected applications, one session" },
  // The steps' names. They were literals; as keys a deployment that tells the
  // story as its own product's steps can (website.tech.* in copy.json).
  "website.tech.erp_title": { mn: "{brand}", en: "{brand}" },
  "website.tech.eid_title": { mn: "{eid}", en: "{eid}" },
  "website.tech.sso_title": { mn: "OIDC / SSO", en: "OIDC / SSO" },
  "website.tech.eyebrow": {
    mn: "Хэрхэн ажилладаг",
    en: "How it works",
  },
  "website.tech.title": {
    mn: "Нэвтрэлтээс ажил хүртэл — 3 алхам",
    en: "From sign-in to work — 3 steps",
  },
  "website.tech.lede": {
    mn: "Хэн бэ гэдгийг eID, юу хийж болохыг админ, аль апп руу орохыг та өөрөө сонгоно.",
    en: "eID says who you are, your administrator what you may do, and you choose which app to open.",
  },

  // ─── Showcase ──────────────────────────────────────────────────────────────
  // Drawn only beside the deployment's own screenshots (LANDING_MEDIA_FILE →
  // showcase), so these defaults are read only by a deployment that supplied
  // pictures and not words; a deployment with pictures should write its own.
  "website.showcase.eyebrow": { mn: "Апп", en: "The app" },
  "website.showcase.title": { mn: "Өдөр тутмын үйлчилгээ гарын дор", en: "Everyday services, close at hand" },
  "website.showcase.lede": {
    mn: "Утас, вэб хоёр дээр ижил ажилладаг {brand}-ийн дэлгэцүүд.",
    en: "The screens of {brand}, the same on the phone and on the web.",
  },
  "website.showcase.point_1_title": { mn: "{eid}-ээр нэвтэрнэ", en: "Sign in with {eid}" },
  "website.showcase.point_1_body": {
    mn: "Нууц үг санах шаардлагагүй — баталгаажсан иргэний тодорхойлолтоор нэг удаа нэвтэрнэ.",
    en: "No password to remember — sign in once with a verified citizen identity.",
  },
  "website.showcase.point_2_title": { mn: "Нэг ажлын орчин", en: "One workspace" },
  "website.showcase.point_2_body": {
    mn: "Байгууллагын аппууд нэг цэсэнд, эрхийг нь админ олгоно.",
    en: "Your organisation's apps in one menu, with access granted by its administrators.",
  },
  "website.showcase.point_3_title": { mn: "Утас ба вэб", en: "Phone and web" },
  "website.showcase.point_3_body": {
    mn: "Нэг бүртгэл утасны апп, вэб хоёр дээр ижил ажиллана.",
    en: "One account works the same in the phone app and on the web.",
  },
  "website.showcase.point_4_title": { mn: "Аюулгүй хадгална", en: "Kept safe" },
  "website.showcase.point_4_body": {
    mn: "Session сервер талд хадгалагдаж, өгөгдөл танай байгууллагын орчноос гарахгүй.",
    en: "Sessions stay on the server and data stays inside your organisation's environment.",
  },

  // ─── Closing call to action ───────────────────────────────────────────────
  "website.cta.title": { mn: "Систем бүрээ дахин бүтээхээ боль.", en: "Stop rebuilding every system." },
  "website.cta.lede": {
    mn: "Танилт, эрх, гарын үсэг, AI, хяналт — бэлэн. Та зөвхөн өөрийн бизнесийн логикоо бичнэ.",
    en: "Identity, permissions, signing, AI, monitoring — ready. You write only your own business logic.",
  },

  // ─── The platform itself ───────────────────────────────────────────────────
  // Everything above this line argues for the sign-in. Everything below argues
  // for the platform behind it, and was moved here from the documentation site,
  // which used to make the same case in a second place that could drift.

  "website.arch.eyebrow": { mn: "ЯАГААД ЭНЭ АРХИТЕКТУР", en: "WHY THIS ARCHITECTURE" },
  "website.arch.title": {
    mn: "Нэг API процесс, тенант бүрт тусдаа суулгалт",
    en: "One API process, separate installation state per tenant",
  },
  "website.arch.lede": {
    mn: "Compile хийсэн module-ууд Go process дотор route, menu, permission, migration-аа бүртгэнэ. Аль модуль идэвхтэйг tenant бүрийн installation state шийднэ.",
    en: "Compiled modules register routes, menus, permissions and migrations in the Go process. Each tenant's installation state decides which modules are enabled.",
  },
  "website.arch.modules_title": { mn: "Компиллогдсон Go модулиуд", en: "Compiled-in Go modules" },
  "website.arch.modules_body": {
    mn: "Модуль бүр `pkg/nexus` Go гэрээг хэрэгжүүлж нэг API бинарид компиллогдоно. Маршрут, цэс, эрх, миграцаа module өөрөө бүртгэнэ.",
    en: "Each module implements the `pkg/nexus` Go contract and compiles into one API binary. The module registers its routes, menus, permissions and migrations.",
  },
  "website.arch.store_title": { mn: "Тенант бүрийн апп стор", en: "An app store for each tenant" },
  "website.arch.store_body": {
    mn: "Аль байгууллагад аль апп идэвхтэйг өгөгдлийн сан шийднэ. Суулгаагүй апп руу хандвал хориглоно — код нь байгаа ч хаалга нь хаалттай.",
    en: "The database decides which apps an organisation runs. An app that is not installed refuses the request: the code is there, the door is not open.",
  },
  "website.arch.dag_title": { mn: "Хамаарал шийдвэрлэгч", en: "Dependency resolution" },
  "website.arch.dag_body": {
    mn: "Рекурсив шийдвэрлэлт, мөчлөг илрүүлэлт, хувилбарын шалгалт. Апп суулгахад түүний хамаарал бүр тохирох хувилбартайгаа хамт орно.",
    en: "Recursive resolution with cycle detection and version checks, so installing an app brings every dependency it needs at a version that fits.",
  },
  "website.arch.catalog_title": { mn: "Bundled эсвэл signed remote каталог", en: "Bundled or signed remote catalogue" },
  "website.arch.catalog_body": {
    mn: "Default горимд release-тэй ирсэн `catalog/apps.json`-ийг уншина. `APP_CATALOG_URL` тохируулбал Ed25519 гарын үсэгтэй remote catalog-ийг шалгаж, cache болон bundled файл руу аюулгүй fallback хийнэ.",
    en: "By default the release reads its bundled `catalog/apps.json`. With `APP_CATALOG_URL`, it verifies an Ed25519-signed remote catalogue and safely falls back to its cache or bundled file.",
  },

  "website.apps.eyebrow": { mn: "ҮНДСЭН DISTRIBUTION", en: "BASE DISTRIBUTION" },
  "website.apps.title": { mn: "Нэг built-in апп, нэмэгдэх боломжтой платформ", en: "One built-in app, an extensible platform" },
  "website.apps.lede": {
    mn: "Цөм дотор зөвхөн SSO клиентийн удирдлага суурилагдсан. Бизнесийн аппууд тусдаа distribution-аар хөрвүүлэгдэж, өөрийн каталогоор нэмэгдэнэ — цөмд гар хүрэхгүй.",
    en: "Only SSO client management is built into the core. Business apps are compiled by a separate distribution and added through its own catalogue — the core is not touched.",
  },
  "website.apps.sso_clients": { mn: "SSO клиентүүд — OAuth2/OIDC клиент бүртгэл", en: "SSO Clients — OAuth2/OIDC client registration" },

  "website.depth.eyebrow": { mn: "ПЛАТФОРМЫН СУУРЬ", en: "UNDER THE PLATFORM" },
  "website.depth.title": {
    mn: "Бүтээгдэхүүн болгонд дахин бичих шаардлагагүй зүйлс",
    en: "The parts you would otherwise rewrite for every product",
  },
  "website.depth.lede": {
    mn: "Эдгээр нь base runtime-д бодитоор байгаа shared capability-ууд. Гадаад provider ашигладаг хэсэг нь production credential болон тохиргоо шаарддаг.",
    en: "These shared capabilities exist in the base runtime. Features that call external providers still require production credentials and configuration.",
  },
  "website.depth.resilience_title": { mn: "Хүсэлтийн хамгаалалт", en: "Request protection" },
  "website.depth.resilience_body": {
    mn: "Хэт олон зэрэг хүсэлтийг 503-аар хязгаарлах load shedder, гадаад дуудлагын timeout, зориулалтын retry бодлого платформд хэрэгжсэн.",
    en: "The platform implements concurrency load shedding, outbound timeouts and operation-specific retry policies.",
  },
  "website.depth.gov_title": { mn: "e-ID Mongolia connector", en: "The e-ID Mongolia connector" },
  "website.depth.gov_body": {
    mn: "e-ID Mongolia-ийн нэвтрэлт ба гарын үсгийн connector код багтсан. Live үйлчилгээ нь endpoint ба client credential шаардана.",
    en: "The codebase includes the e-ID Mongolia sign-in and signing connector. Live use requires its endpoint and client credentials.",
  },
  "website.depth.security_title": { mn: "Кодонд хэрэгжсэн хамгаалалт", en: "Controls implemented in code" },
  "website.depth.security_body": {
    mn: "Session token hash-аар, нууц үг bcrypt-ээр хадгалагдана. Tenant хүсэлт database role, tenant context болон RLS хамгаалалттай хүснэгтүүдээр тусгаарлагдана.",
    en: "Session tokens are hashed and passwords use bcrypt. Tenant requests are isolated with a database role, tenant context and RLS on declared tenant tables.",
  },
  "website.depth.ai_title": { mn: "Өөрийн өгөгдөлд холбогдсон AI", en: "AI wired to your own data" },
  "website.depth.ai_body": {
    mn: "Gemini түлхүүр өгвөл чат, яриа таних, унших, орчуулга ажиллана. Бизнес өгөгдөлд хандах хэрэгслийг тухайн distribution-ийн апп өөрөө бүртгэнэ.",
    en: "With a Gemini key, chat, speech, text-to-speech and translation are available. Product apps register the tools that expose their own business data.",
  },
  "website.depth.i18n_title": { mn: "Долоон locale, англи fallback", en: "Seven locales with English fallback" },
  "website.depth.i18n_body": {
    mn: "Монгол, англи эх мөрүүд дээр НҮБ-ын бусад таван хэлний overlay нэмэгдэнэ. Орчуулга дутвал англи руу fallback хийж, CI үлдсэн цоорхойг тайлагнана.",
    en: "Mongolian and English source strings are joined by five UN-language overlays. Missing translations fall back to English and CI reports the remaining gaps.",
  },
  "website.depth.observability_title": { mn: "Ажиглалт ба аудит", en: "Observability and audit" },
  "website.depth.observability_body": {
    mn: "Хэмжүүр, амьд ба бэлэн байдлын шалгалт, хэн юуг хэзээ өөрчилснийг бүртгэсэн ул мөр — эхний өдрөөс.",
    en: "Metrics, liveness and readiness probes, and a trail of who changed what and when — from the first day.",
  },

  "website.message.footer_note": {
    mn: "{brand} · Gerege Eco System · Хаалттай платформ",
    en: "{brand} · Gerege Eco System · Private platform",
  },

  // Shown only by a deployment running under its own name — see SiteFooter.
  //
  // Deliberately not `{brand}`: this sentence names the platform underneath,
  // and interpolating the deployment's own name would have Gerege Salus
  // announcing that it is powered by Gerege Salus.
  "website.message.powered_by": {
    mn: "Gerege Nexus дээр суурилсан",
    en: "Powered by Gerege Nexus",
  },

  // Нэвтэрсэн хүний hero: eID картын оронд ирсэн гэрээ.
  "website.action.my_contracts": { mn: "Надад ирсэн гэрээ", en: "My incoming contracts" },
  "website.action.open_platform": { mn: "Платформ руу", en: "Open the platform" },
  "website.view.hero_inbox_title": { mn: "Танд ирсэн гэрээ", en: "Contracts sent to you" },
  "website.service.eyebrow": { mn: "ЭНЭ СУУЛГАЦЫН ҮЙЛЧИЛГЭЭ", en: "THIS DEPLOYMENT’S SERVICES" },
  "website.service.title": { mn: "Нэг платформ, {count} хаяг", en: "One platform, {count} addresses" },
  "website.service.lede": {
    mn: "{brand} бол ганц сайт биш. Хэсэг бүр өөрийн хаягтай, өөрийн хамгаалалттай — тиймээс нэг нь унавал нөгөө нь хамт унахгүй, нэг cookie бүх хаалгыг онгойлгохгүй.",
    en: "{brand} is not a single site. Each part has its own address and its own protection — so if one goes down the others do not follow, and one cookie does not open every door.",
  },

  "website.service.eid_title": { mn: "{eid}", en: "{eid}" },
  "website.service.eid_body": {
    mn: "Хэрэглэгчийг иргэний цахим үнэмлэхээр нь таньдаг. Нууц үг санах шаардлагагүй — утсан дээрх апп-аар зөвшөөрнө.",
    en: "Knows people by their national digital ID. No password to remember — you approve in the app on your phone.",
  },
  "website.service.admin_title": { mn: "Операторын консол", en: "Operator console" },
  "website.service.admin_body": {
    mn: "Байгууллага үүсгэх, түр зогсоох, эрх олгох, аудитын бүртгэл унших. Хэрэглэгчийн нэвтрэлтээс тусдаа.",
    en: "Create and suspend organisations, grant access, read the audit trail. Separate from a user's sign-in.",
  },
  "website.service.dwh_title": { mn: "Дата агуулах", en: "Data warehouse" },
  "website.service.dwh_body": {
    mn: "Үйл ажиллагааны өгөгдлийг өдөр бүр татаж цэвэрлэнэ. Бизнесийн нэр томьёогоор загварчилж, BI ба AI-д бэлдэнэ.",
    en: "Operational data pulled and cleaned every day, modelled in business terms and ready for BI and AI.",
  },
  "website.service.backups_title": { mn: "Нөөцлөлт", en: "Backups" },
  "website.service.backups_body": {
    mn: "Өдөр бүр 03:15-д. Серверээс гарахаасаа өмнө шифрлэгдэж, эх сервер нь устгаж чадахгүй газар хадгалагдана.",
    en: "Daily at 03:15. Encrypted before it leaves the server, and kept where the source server cannot delete it.",
  },
  "website.service.monitor_title": { mn: "Хяналт", en: "Monitoring" },
  "website.service.monitor_body": {
    mn: "Метрик, лог, trace, сэрэмжлүүлэг. Хяналт нэмэлт биш — платформын суурь хэсэг.",
    en: "Metrics, logs, traces and alerts. Monitoring is not an extra — it is part of the platform's foundation.",
  },
  "website.service.developer_title": { mn: "Хөгжүүлэгчийн портал", en: "Developer portal" },
  "website.service.developer_body": {
    mn: "Апп бичиж, OIDC client бүртгэж, App Store-д илгээнэ. Нэвтрэлт, эрх, тайлан, AI-г платформоос авна.",
    en: "Build apps, register OIDC clients and publish to the App Store. Sign-in, permissions, reports and AI come from the platform.",
  },
  "website.service.mcp_title": { mn: "AI туслах (MCP)", en: "AI assistants (MCP)" },
  "website.service.mcp_body": {
    mn: "Claude, ChatGPT, Gemini-д «Nexus руу явуул» гэхэд хариулт нь таны «AI-аас ирсэн» хэсэгт ирж, хонх дуугарна.",
    en: "Say «send it to Nexus» to Claude, ChatGPT or Gemini and the answer lands in your «From AI» and rings your bell.",
  },
  "website.service.docs_title": { mn: "Баримт бичиг", en: "Documentation" },
  "website.service.docs_body": {
    mn: "Кодоос уншиж бичсэн архитектур, модуль, танилт, ажиллагаа. Долоон хэлээр.",
    en: "Architecture, modules, identity and operations — written from the code. In seven languages.",
  },

  "website.view.hero_inbox_empty": {
    mn: "Одоогоор хариу хүлээж буй гэрээ алга.",
    en: "Nothing is waiting for your signature right now.",
  },
  "website.view.hero_inbox_new": { mn: "Шинэ", en: "New" },
  "website.view.hero_inbox_opened": { mn: "Уншсан", en: "Opened" },
  "website.view.hero_inbox_more": { mn: "өөр гэрээ", en: "more" },
  // ─── The 2026-10 design ────────────────────────────────────────────────────
  "website.menu.services": { mn: "Үйлчилгээ", en: "Services" },
  "website.footer.resources": { mn: "Нөөц", en: "Resources" },
  "website.home.sign_in": { mn: "{eid}", en: "{eid}" },
  "website.hero.mock_org": { mn: "Танай байгууллага", en: "Your organisation" },
  "website.hero.mock_approve": { mn: "PIN1 · Зөвшөөрөх", en: "PIN1 · Approve" },

  "website.how.step1_title": { mn: "{eid}-аар нэвтэрнэ", en: "Sign in with {eid}" },
  "website.how.step1_body": {
    mn: "QR уншуулах, регистрийн дугаар эсвэл утсаараа шууд. Код таарвал PIN1-ээ оруулж зөвшөөрнө.",
    en: "Scan a QR code, use your registration number, or go straight from your phone. If the code matches, enter PIN1 to approve.",
  },
  "website.how.step2_title": { mn: "Байгууллагаа сонгоно", en: "Choose your organisation" },
  "website.how.step2_body": {
    mn: "Админ олгосон эрх, үүргээрээ орно. Байгууллага бүрийн өгөгдөл тусдаа, үйлдэл бүр аудитад бичигдэнэ.",
    en: "You enter with the access and role your administrator gave you. Each organisation's data is separate, and every action is audited.",
  },
  "website.how.step3_title": { mn: "Аппуудаа ашиглана", en: "Use your apps" },
  "website.how.step3_body": {
    mn: "Холбогдсон систем бүр нэг session-ийг хүлээн зөвшөөрнө — дахин нэвтрэх, өөр нууц үг хэрэггүй.",
    en: "Every connected system accepts the one session — no second sign-in, no other password.",
  },
  "website.how.code": { mn: "Код", en: "Code" },
  "website.how.org_other": { mn: "Өөр байгууллага", en: "Another organisation" },
  "website.how.role": { mn: "Үүрэг: Админ", en: "Role: Admin" },

  "website.trust.chip_oidc": { mn: "OAuth2 / OIDC", en: "OAuth2 / OIDC" },
  "website.trust.chip_rbac": { mn: "RBAC", en: "RBAC" },
  "website.trust.chip_tenant": { mn: "Tenant тусгаарлалт", en: "Tenant isolation" },
  "website.trust.chip_audit": { mn: "Аудит лог", en: "Audit log" },
  "website.trust.chip_backup": { mn: "Шифрлэсэн нөөц", en: "Encrypted backups" },
  "website.hero.chip_1": { mn: "{eid}", en: "{eid}" },
  "website.hero.chip_2": { mn: "OIDC provider", en: "OIDC provider" },
  "website.hero.chip_3": { mn: "RLS тусгаарлалт", en: "RLS isolation" },
  "website.hero.chip_4": { mn: "5 AI провайдер", en: "5 AI providers" },
  "website.hero.chip_5": { mn: "4 native платформ", en: "4 native platforms" },
  "website.action.for_developers": { mn: "Хөгжүүлэгчдэд", en: "For developers" },
  "website.cta.eyebrow": { mn: "ЭХЛЭХ", en: "GET STARTED" },
  "website.cta.title_2": { mn: "{brand} дээр босго.", en: "Build on {brand}." },
} as const;
