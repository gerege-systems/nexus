import type { Deck } from "../types";

const deck: Deck = {
  slug: "embed-mcp",
  eyebrow: "Embed · MCP",
  title: "Nexus бусдын дотор",
  description: "Telegram, Teams, өөр Nexus дотор mini app болох, AI туслахаас Nexus руу MCP-ээр илгээх.",
  hosts: ["embed.nexus.gerege.net", "mcp.nexus.gerege.net"],
  slides: [
    {
      kind: "cover",
      eyebrow: "Gerege Nexus",
      title: "Nexus *бусдын* дотор",
      sub: "Mini app болж host дотор нээгдэнэ. AI туслах MCP-ээр Nexus руу илгээнэ.",
      tags: ["embed.nexus.gerege.net", "mcp.nexus.gerege.net", "OAuth", "MCP"],
      meta: "Gerege Systems · 2026",
    },
    {
      kind: "cards",
      eyebrow: "Асуудал",
      title: "Хүмүүс Nexus-д биш, *өөр газар* суудаг",
      cards: [
        { tag: "Чат", title: "Telegram", text: "Ажил bot, super-app дотор явагдана. Тусдаа таб нээх нь нэг алхам илүү." },
        {
          tag: "Байгууллага",
          title: "Microsoft Teams",
          text: "Байгууллагын хүмүүс өдөржин Teams дотор. Nexus тэнд «Added by your org» апп болох ёстой.",
        },
        {
          tag: "AI",
          title: "Claude, ChatGPT, Gemini",
          text: "Төлөвлөгөө, дүгнэлт туслахад бичигдэнэ. Түүнийг Nexus руу хуулж зөөх нь гар ажил.",
        },
      ],
    },
    {
      kind: "statement",
      eyebrow: "Шийдэл",
      title: "Nexus өөрөө *зочин* болно — нэг протокол, хоёр тал",
      pill: "embed.* · mcp.*",
    },
    {
      kind: "cards",
      eyebrow: "Embed · хоёр чиглэл",
      title: "Host ба guest нэг *хэл* ярина",
      cards: [
        {
          tag: "Host",
          title: "Бусдын апп Nexus дотор",
          text: '`type: "external"` апп, manifest-д `embed: "iframe"`. `/apps/ext/<slug>` дээр frame-д нээгдэнэ.',
        },
        {
          tag: "Guest",
          title: "Nexus бусдын дотор",
          text: "`embed.<домэйн>` хаягаар Telegram, банкны апп, өөр Nexus дотор mini app болно.",
        },
        {
          tag: "Нэг протокол",
          title: "Nexus дотор Nexus",
          text: "Хоёр тал ижил протоколтой тул нэг Nexus нөгөөг mini app болгон ажиллуулна.",
        },
      ],
      takeaway: "Каталог, App Store, суулгалт, эрх — бүгд external аппынхтай ижил.",
    },
    {
      kind: "flow",
      eyebrow: "Embed · host урсгал",
      title: "Цэснээс frame хүртэл *нэг* хүсэлт",
      nodes: [
        { title: "Цэс", text: "/apps/ext/<slug>" },
        { title: "POST launch", text: "/api/v1/miniapps/<slug>/launch" },
        { title: "403 consent_required", text: "Зөвшөөрлийн карт → approve: true" },
        { title: "200", text: "launch_url, origin, token" },
        { title: "iframe", text: "#nexus_launch=<token>&nexus_host=…" },
      ],
      caption: "Суугаагүй эсвэл mini app биш бол 404. Impersonation дор нээгдэхгүй.",
    },
    {
      kind: "split",
      eyebrow: "Embed · SDK",
      title: "Апп нэг скриптээр host-тэй *ярина*",
      points: [
        "Launch токен нь RS256 id_token, 5 минут хүчинтэй.",
        "Токен URL fragment-аар ирнэ — сервер, access log руу явахгүй.",
        "Апп jwks.json-оор iss, aud, exp-ийг шалгаад өөрийн session нээнэ.",
        "v1 method: ready, close, setTitle, openLink, theme, getLaunchToken.",
      ],
      code: `const app = window.NexusMiniApp;
app.launchToken;
await app.ready();
await app.setTitle("Оноо");
const { scheme } = await app.theme();
app.on("theme-changed", ({ scheme }) => …);
const token = await app.refreshToken();
await app.close();`,
      codeLabel: "https://<nexus host>/miniapp-sdk.js",
    },
    {
      kind: "table",
      eyebrow: "Embed · guest хост",
      title: "embed.* дээр *дөрвөн* зүйл өөр",
      head: ["", "Юу өөр вэ"],
      rows: [
        ["Frame", "frame-ancestors = EMBED_FRAME_ANCESTORS; хоосон бол 'none' — зөвхөн top-level webview"],
        ["Cookie", "Set-Cookie бүр Secure; SameSite=None; Partitioned (CHIPS)"],
        ["/, /login", "/embed руу — host-ийн launch-аар нэвтрэх дэлгэц"],
        ["Chrome", "Толгой, мобайл таб зурагдахгүй (workAreaOnly); 401 үед /embed дахин нэвтрүүлнэ"],
      ],
    },
    {
      kind: "steps",
      eyebrow: "Embed · нэвтрэлт",
      title: "Host *данс* хэлнэ, хүнийг e-ID таньна",
      steps: [
        { title: "Host нээнэ", text: "embed.<домэйн>/?host=<id> — Telegram initData эсвэл nexus_launch fragment-тай." },
        { title: "Exchange", text: "POST /api/v1/auth/embed/exchange {host, payload}. Гарын үсэг, хугацаа буруу бол 401." },
        { title: "signed_in", text: "Холбоос бий бол шууд /profile руу." },
        { title: "bind", text: "Анх ирсэн identity-г e-ID-ээр нэг удаа холбоно. Host-ын үгээр данс үүсэхгүй." },
      ],
      takeaway: "EMBED_HOSTS: telegram (HMAC, ≤ 5 минут), oidc (өөр Nexus), teams (Entra ID v2).",
    },
    {
      kind: "cards",
      eyebrow: "Embed · аюулгүй байдал",
      title: "Frame бүр *хашаатай*",
      cards: [
        { tag: "sandbox", title: "Хязгаартай frame", text: 'allow="" — камер, байршил, төлбөр үгүй. referrerPolicy no-referrer.' },
        {
          tag: "postMessage",
          title: "Гурван шалгалт",
          text: "event.source яг тэр frame, origin нь launch_url-ийнх, дугтуй зөв хэлбэртэй. Бусдыг хариугүй хаяна.",
        },
        { tag: "isolation", title: "Өөр site л", text: "Платформын өөрийн site дээрх launch_url-ийг enforce үед 403. Анхдагч нь warn." },
      ],
    },
    {
      kind: "layers",
      eyebrow: "Native shell гэрээ",
      title: "Гүүр зөвхөн *гол* frame-д хүрнэ",
      layers: [
        { name: "Native бүрхүүл", items: ["macOS", "Windows", "iOS", "Android", "kiosk"] },
        { name: "window.GeregeShell", items: ["Гэрээ v1.6", "Document start", "Object.freeze", "Origin шалгалт"] },
        { name: "Web ажлын муж", items: ["data-shell", "invoke()", "on()", "Хөтчийн горим өөрчлөгдөхгүй"] },
        { name: "Mini app iframe", items: ["Гүүрт шууд хүрэхгүй", "Host шийдэж relay хийнэ", "openLink → external.open"] },
      ],
    },
    {
      kind: "statement",
      eyebrow: "MCP",
      title: "Туслахад «Nexus руу явуул» гэвэл *ирнэ*",
      pill: "mcp.nexus.gerege.net/mcp",
    },
    {
      kind: "split",
      eyebrow: "MCP · холбох",
      title: "Нэг хаяг, *гурван* туслах",
      points: [
        "Claude: Settings → Connectors → Add custom connector.",
        "ChatGPT: Developer mode → Create, Authentication OAuth.",
        "Gemini CLI ба Claude Code: доорх тушаал.",
        "Ирсэн зүйл хонх ба «AI-аас ирсэн» (/account/received)-д гарна.",
      ],
      code: `# Gemini CLI
gemini mcp add --transport http nexus https://mcp.nexus.gerege.net/mcp
/mcp auth nexus

# Claude Code
claude mcp add --transport http nexus https://mcp.nexus.gerege.net/mcp
/mcp   # nexus → Authenticate`,
      codeLabel: "terminal",
    },
    {
      kind: "flow",
      eyebrow: "MCP · OAuth урсгал",
      title: "Туслах Nexus-ийг *өөрөө* олж холбогдоно",
      nodes: [
        { title: "POST /mcp", text: "401 + WWW-Authenticate: resource_metadata" },
        { title: "Resource metadata", text: "authorization_servers: [SSO_ISSUER] · RFC 9728" },
        { title: "AS metadata", text: "oauth-authorization-server · RFC 8414" },
        { title: "Register", text: "/oauth2/register → client_id · RFC 7591" },
        { title: "Нэвтрэх, зөвшөөрөх", text: "/oauth2/auth → /oauth2/token · PKCE заавал" },
        { title: "tools/call", text: "send_to_nexus {title, content}" },
      ],
      caption: "Бүх зам proxy-д байгаа /api/, /oauth2/, /.well-known/ дээр — nginx-д шинэ мөр хэрэггүй.",
    },
    {
      kind: "stats",
      eyebrow: "MCP · хэрэгсэл",
      title: "*Ганц* хэрэгсэл, явцуу эрх",
      stats: [
        { value: "1", label: "хэрэгсэл — send_to_nexus" },
        { value: "200", label: "тэмдэгт хүртэл гарчиг" },
        { value: "200 000", label: "тэмдэгт хүртэл markdown агуулга" },
        { value: "30", label: "хоног — эргэлттэй refresh token" },
      ],
      takeaway: "Stateless JSON-RPC: initialize, ping, tools/list, tools/call. SSE, session байхгүй.",
    },
    {
      kind: "cards",
      eyebrow: "MCP · аюулгүй байдал",
      title: "Бүртгэл нээлттэй, эрх *тогтмол*",
      cards: [
        { tag: "Callback", title: "Явцуу бүртгэл", text: "Зөвхөн туслахуудын callback эсвэл loopback. Хаяг тутамд минутад 10 бүртгэл." },
        { tag: "nexus.send", title: "Тогтмол scope", text: "mcp_ client юу ч хүссэн openid profile offline_access nexus.send л авна." },
        {
          tag: "Унтраалга",
          title: "Оператор хаана",
          text: "ai.assistant_registration унтарвал register 403, хуучин туслахууд ажилласаар.",
        },
        {
          tag: "Janitor",
          title: "Хоосон бүртгэл арилна",
          text: "30 хоногоос хуучин, нэг ч удаа хэрэглэгдээгүй mcp_ client-ийг 15 минут тутам устгана.",
        },
      ],
    },
    {
      kind: "table",
      eyebrow: "AI үйлчилгээ үзүүлэгчид",
      title: "Таван үйлчилгээ үзүүлэгч, *хоёр* wire формат",
      head: ["ai.provider", "Client", "Анхдагч загвар"],
      rows: [
        ["gemini (анхдагч)", "gemini.Client", "gemini-2.5-flash"],
        ["openai", "llm.OpenAI", "gpt-4o-mini"],
        ["deepseek", "llm.OpenAI", "deepseek-chat"],
        ["qwen", "llm.OpenAI", "qwen-plus"],
        ["anthropic", "llm.Anthropic", "claude-sonnet-4-5"],
      ],
    },
    {
      kind: "end",
      title: "Nexus хаана ч *нээгдэнэ*",
      sub: "Mini app, bridge гэрээ, AI connector, үйлчилгээ үзүүлэгчдийн дэлгэрэнгүй.",
      links: [
        { label: "Mini App", href: "/docs/mini-apps" },
        { label: "AI connector (MCP)", href: "/docs/systems-ai-connectors" },
        { label: "Bridge гэрээ", href: "/docs/shell-contract" },
        { label: "AI үйлчилгээ үзүүлэгчид", href: "/docs/systems-ai" },
        { label: "Дэд домэйнууд", href: "/docs/systems-subdomains" },
        { label: "Бүх слайд", href: "/docs/slides" },
      ],
    },
  ],
};

export default deck;
