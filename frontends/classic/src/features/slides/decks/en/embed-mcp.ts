import type { Deck } from "../../types";

const deck: Deck = {
  slug: "embed-mcp",
  eyebrow: "Embed · MCP",
  title: "Nexus inside others",
  description: "Nexus as a mini app in Telegram, Teams or another Nexus, and AI assistants sending to Nexus over MCP.",
  hosts: ["embed.<domain>", "mcp.nexus.gerege.net"],
  slides: [
    {
      kind: "cover",
      eyebrow: "Gerege Nexus",
      title: "Nexus inside *others*",
      sub: "It opens as a mini app inside a host. AI assistants send to Nexus over MCP.",
      tags: ["embed.<domain>", "mcp.nexus.gerege.net", "OAuth", "MCP"],
      meta: "Gerege Systems · 2026",
    },
    {
      kind: "cards",
      eyebrow: "Problem",
      title: "People live *elsewhere*, not in Nexus",
      cards: [
        { tag: "Chat", title: "Telegram", text: "Work runs in bots and super-apps. A separate tab is one step too many." },
        {
          tag: "Organization",
          title: "Microsoft Teams",
          text: "Staff spend all day in Teams. Nexus must be there as an «Added by your org» app.",
        },
        {
          tag: "AI",
          title: "Claude, ChatGPT, Gemini",
          text: "Plans and summaries are written in assistants. Copying them to Nexus is manual.",
        },
      ],
    },
    {
      kind: "statement",
      eyebrow: "Solution",
      title: "Nexus becomes the *guest* — one protocol, two sides",
      pill: "embed.* · mcp.*",
    },
    {
      kind: "cards",
      eyebrow: "Embed · two directions",
      title: "Host and guest speak one *language*",
      cards: [
        {
          tag: "Host",
          title: "Other apps inside Nexus",
          text: '`type: "external"` app, manifest `embed: "iframe"`. Opens in a frame at `/apps/ext/<slug>`.',
        },
        {
          tag: "Guest",
          title: "Nexus inside others",
          text: "At `embed.<domain>`: a mini app in Telegram, a bank app or another Nexus.",
        },
        {
          tag: "One protocol",
          title: "Nexus inside Nexus",
          text: "Both sides share the protocol, so one Nexus runs another as a mini app.",
        },
      ],
      takeaway: "Catalog, App Store, installs and permissions — all the same as external apps.",
    },
    {
      kind: "flow",
      eyebrow: "Embed · host flow",
      title: "From menu to frame in *one* request",
      nodes: [
        { title: "Menu", text: "/apps/ext/<slug>" },
        { title: "POST launch", text: "/api/v1/miniapps/<slug>/launch" },
        { title: "403 consent_required", text: "Consent card → approve: true" },
        { title: "200", text: "launch_url, origin, token" },
        { title: "iframe", text: "#nexus_launch=<token>&nexus_host=…" },
      ],
      caption: "404 if not installed or not a mini app. Never opens under impersonation.",
    },
    {
      kind: "split",
      eyebrow: "Embed · SDK",
      title: "One script lets apps *talk* to the host",
      points: [
        "The launch token is an RS256 id_token, valid for 5 minutes.",
        "It arrives in the URL fragment — never reaching servers or access logs.",
        "The app checks iss, aud, exp via jwks.json and opens its own session.",
        "v1 methods: ready, close, setTitle, openLink, theme, getLaunchToken.",
      ],
      code: `const app = window.NexusMiniApp;
app.launchToken;
await app.ready();
await app.setTitle("Score");
const { scheme } = await app.theme();
app.on("theme-changed", ({ scheme }) => …);
const token = await app.refreshToken();
await app.close();`,
      codeLabel: "https://<nexus host>/miniapp-sdk.js",
    },
    {
      kind: "table",
      eyebrow: "Embed · guest host",
      title: "*Four* things differ on embed.*",
      head: ["", "What differs"],
      rows: [
        ["Frame", "frame-ancestors = EMBED_FRAME_ANCESTORS; empty means 'none' — top-level webview only"],
        ["Cookie", "Every Set-Cookie is Secure; SameSite=None; Partitioned (CHIPS)"],
        ["/, /login", "Redirect to /embed — sign-in via the host's launch"],
        ["Chrome", "No shell of its own — the ordinary responsive layout; on 401 /embed signs in again"],
      ],
    },
    {
      kind: "steps",
      eyebrow: "Embed · sign-in",
      title: "Host names the *account*, e-ID proves the person",
      steps: [
        { title: "Host opens", text: "embed.<domain>/?host=<id> — with Telegram initData or a nexus_launch fragment." },
        { title: "Exchange", text: "POST /api/v1/auth/embed/exchange {host, payload}. Bad signature or expiry → 401." },
        { title: "signed_in", text: "If linked, straight to /profile." },
        { title: "bind", text: "A new identity is linked once via e-ID. Hosts never create accounts." },
      ],
      takeaway: "EMBED_HOSTS: telegram (HMAC, ≤ 5 minutes), oidc (another Nexus), teams (Entra ID v2).",
    },
    {
      kind: "cards",
      eyebrow: "Embed · security",
      title: "Every frame is *fenced*",
      cards: [
        { tag: "sandbox", title: "Restricted frame", text: 'allow="" — no camera, geo, payments. referrerPolicy no-referrer.' },
        {
          tag: "postMessage",
          title: "Three checks",
          text: "event.source is that frame, origin is launch_url's, envelope is valid. Others dropped silently.",
        },
        {
          tag: "isolation",
          title: "Other sites only",
          text: "A launch_url on the platform's own site is 403 under enforce. Default: warn.",
        },
      ],
    },
    {
      kind: "layers",
      eyebrow: "Native shell contract",
      title: "The bridge reaches only the *main* frame",
      layers: [
        { name: "Native shell", items: ["macOS", "Windows", "iOS", "Android", "kiosk"] },
        { name: "window.GeregeShell", items: ["Contract v1.6", "Document start", "Object.freeze", "Origin check"] },
        { name: "Web work area", items: ["data-shell", "invoke()", "on()", "Browser mode unchanged"] },
        { name: "Mini app iframe", items: ["No direct bridge access", "Host decides and relays", "openLink → external.open"] },
      ],
    },
    {
      kind: "statement",
      eyebrow: "MCP",
      title: "Tell an assistant «send to Nexus» — it *arrives*",
      pill: "mcp.nexus.gerege.net/mcp",
    },
    {
      kind: "split",
      eyebrow: "MCP · connect",
      title: "One URL, *three* assistants",
      points: [
        "Claude: Settings → Connectors → Add custom connector.",
        "ChatGPT: Developer mode → Create, Authentication OAuth.",
        "Gemini CLI and Claude Code: the commands below.",
        "Items land in the bell and «From AI» (/account/received).",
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
      eyebrow: "MCP · OAuth flow",
      title: "Assistants discover and connect *themselves*",
      nodes: [
        { title: "POST /mcp", text: "401 + WWW-Authenticate: resource_metadata" },
        { title: "Resource metadata", text: "authorization_servers: [SSO_ISSUER] · RFC 9728" },
        { title: "AS metadata", text: "oauth-authorization-server · RFC 8414" },
        { title: "Register", text: "/oauth2/register → client_id · RFC 7591" },
        { title: "Sign in, consent", text: "/oauth2/auth → /oauth2/token · PKCE only" },
        { title: "tools/call", text: "send_to_nexus {title, content}" },
      ],
      caption: "All paths sit under the proxied /api/, /oauth2/, /.well-known/ — no new nginx lines.",
    },
    {
      kind: "stats",
      eyebrow: "MCP · tools",
      title: "A *single* tool, narrow scope",
      stats: [
        { value: "1", label: "tool — send_to_nexus" },
        { value: "200", label: "characters max title" },
        { value: "200 000", label: "characters max markdown content" },
        { value: "30", label: "days — rotating refresh token" },
      ],
      takeaway: "Stateless JSON-RPC: initialize, ping, tools/list, tools/call. No SSE, no sessions.",
    },
    {
      kind: "cards",
      eyebrow: "MCP · security",
      title: "Open registration, *fixed* scope",
      cards: [
        {
          tag: "Callback",
          title: "Narrow registration",
          text: "Only assistant callbacks or loopback. 10 registrations/min per address.",
        },
        {
          tag: "nexus.send",
          title: "Fixed scope",
          text: "Any mcp_ client gets only openid profile offline_access nexus.send.",
        },
        {
          tag: "Kill switch",
          title: "Operator in control",
          text: "ai.assistant_registration off: register is 403, old assistants still work.",
        },
        {
          tag: "Janitor",
          title: "Unused clients removed",
          text: "mcp_ clients older than 30 days and never used are deleted every 15 minutes.",
        },
      ],
    },
    {
      kind: "table",
      eyebrow: "AI providers",
      title: "Five providers, *two* wire formats",
      head: ["ai.provider", "Client", "Default model"],
      rows: [
        ["gemini (default)", "gemini.Client", "gemini-2.5-flash"],
        ["openai", "llm.OpenAI", "gpt-4o-mini"],
        ["deepseek", "llm.OpenAI", "deepseek-chat"],
        ["qwen", "llm.OpenAI", "qwen-plus"],
        ["anthropic", "llm.Anthropic", "claude-sonnet-4-5"],
      ],
    },
    {
      kind: "end",
      title: "Nexus *opens* anywhere",
      sub: "Details on mini apps, the bridge contract, AI connectors and providers.",
      links: [
        { label: "Mini App", href: "/docs/mini-apps/en" },
        { label: "AI connector (MCP)", href: "/docs/systems-ai-connectors/en" },
        { label: "Bridge contract", href: "/docs/shell-contract/en" },
        { label: "AI providers", href: "/docs/systems-ai/en" },
        { label: "Subdomains", href: "/docs/systems-subdomains/en" },
        { label: "All slides", href: "/docs/presentations/en" },
      ],
    },
  ],
};

export default deck;
