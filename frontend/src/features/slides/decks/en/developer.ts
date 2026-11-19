import type { Deck } from "../../types";

const deck: Deck = {
  slug: "developer",
  eyebrow: "Developers",
  title: "Building apps on Nexus",
  description:
    "The developer portal, writing apps with pkg/nexus, local and App Store apps, package apps, the signed catalog, the docs site.",
  hosts: ["developer.*", "docs.*"],
  slides: [
    {
      kind: "cover",
      eyebrow: "Gerege Nexus · Developers",
      title: "The core is the platform, the app is *yours*",
      sub: "Write it with pkg/nexus, keep it in your own repo, ship it through the App Store.",
      tags: ["developer.*", "pkg/nexus", "App Store", "docs.*"],
      meta: "Gerege Nexus · 2026",
    },
    {
      kind: "cards",
      eyebrow: "Problem",
      title: "Apps inside the core break *silently*",
      cards: [
        {
          tag: "Schema",
          title: "Every app's tables, together",
          text: "Tables came only from platform migrations, so every install carried schemas of apps no longer in the repo.",
        },
        {
          tag: "Access",
          title: "A switch listing names",
          text: "An app split into another repo drops out of the switch with no compile error — a silent gap: it runs, but is no longer gated.",
        },
        {
          tag: "Menu",
          title: "Empty fixed groups",
          text: "Two headings, «App» and «Settings», forced the same boxes on every app; most were empty or vaguely named.",
        },
      ],
    },
    {
      kind: "statement",
      eyebrow: "Hard rule",
      title: "Nexus is a *pure core* — no business apps",
      pill: "Apps live in their own repo or in a distribution",
    },
    {
      kind: "cards",
      eyebrow: "What the core owns",
      title: "One question: shared capability or *domain*?",
      cards: [
        {
          tag: "In the core",
          title: "Capabilities many apps use",
          text: "Auth and access, organisations and people, app installs, menus, requests/notifications, files, signing, reports, AI, console.",
        },
        {
          tag: "Outside the core",
          title: "A single business domain",
          text: "Documents, notary, contracts, payments, test and demo apps — all outside the core.",
        },
        {
          tag: "Testing",
          title: "Without writing an app",
          text: "To test a new rail, use the pkg/nexus contract and nexustest.",
        },
      ],
      takeaway: "The «Demo request» and «Documents» screens left the core under this rule.",
    },
    {
      kind: "cards",
      eyebrow: "developer.*",
      title: "Developer portal — home of *OAuth2* clients",
      cards: [
        {
          tag: "/dev/apps",
          title: "OAuth2 clients",
          text: "Create, edit, delete, rotate secrets; redirect URIs, scopes, signing keys, tokens and consents.",
        },
        {
          tag: "/dev/ca",
          title: "e-ID CA applications",
          text: "Apply to become a relying party (RP): AUTH, SIGN or both. An operator decides in the console.",
        },
        {
          tag: "/dev/docs",
          title: "Docs and SDKs",
          text: "Guides, OIDC endpoints, scope reference, e-ID, iOS, Android and desktop SDK links.",
        },
      ],
      takeaway: "A developer is an ordinary platform user — signs in with e-ID, not an operator.",
    },
    {
      kind: "stats",
      eyebrow: "The portal in numbers",
      title: "Clients to *CA applications*, one site",
      stats: [
        { value: "8", label: "screens under /dev" },
        { value: "3", label: "Grants: authorization_code (PKCE), refresh_token, client_credentials" },
        { value: "10", label: "Max PENDING applications per person at once" },
        { value: "1", label: "Time client_secret is shown — on create or rotate" },
      ],
      takeaway: "An 11th PENDING application gets 429; deciding a decided one gets 409.",
    },
    {
      kind: "steps",
      eyebrow: "From zero to a published app",
      title: "Five steps to the *App Store*",
      steps: [
        { title: "Your own repo", text: "Not the Nexus repo. The app registers itself via pkg/nexus." },
        { title: "Full manifest", text: "id, name, short_name, version, platform, surfaces, labels.mn." },
        { title: "Access, schema", text: "Delegate Permissions to the platform; own schema with migrations and RLS." },
        { title: "Submit", text: "release.sh: pins the bundle by digest, sends the manifest to the App Store." },
        { title: "Review", text: "Once a reviewer publishes, other platforms add it from the «Global» tab." },
      ],
      takeaway: "Same id, so replacing the local version keeps installs and data.",
    },
    {
      kind: "split",
      eyebrow: "pkg/nexus",
      title: "The app *declares*, the platform assembles",
      points: [
        "nexus.Register is a compile-time registry: routes, menus, code checks all ask it.",
        "RegisterRoutes gets middleware already installed and access already decided.",
        "Embed migrations and pass them from the constructor — they run only on install.",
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
      eyebrow: "Access and menus",
      title: "Platform checks access, the *app* names menus",
      points: [
        "RoutePermissionPrefix: prefix.read for GET/HEAD, prefix.manage for any change.",
        "An empty string is a real answer: «platform, don't gate», the app checks itself.",
        "Name a group by its contents; each screen points to its group by parent_id.",
        "The manifest check rejects «App» and «Modules».",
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
      eyebrow: "Where apps come from",
      title: "The only difference is *where from*",
      head: ["", "Local app", "App Store app", "Package app"],
      rows: [
        ["Owner", "The platform, the distribution itself", "Publisher", "Publisher"],
        ["Registry", "Distribution catalog", "Signed registry", "Container image named in the catalog"],
        ["Review", "Platform team", "App Store review", "Review + digest-pinned image"],
        ["Updates", "With platform releases", "When a new version is published", "When the catalog lists a new version"],
        ["Data", "Platform DB", "Platform DB", "This platform's DB, own schema"],
      ],
    },
    {
      kind: "flow",
      eyebrow: 'type: "package"',
      title: "Package apps add *zero lines* to the host",
      nodes: [
        { title: "Manifest", text: "image@sha256 — tags refused" },
        { title: "Signed catalog", text: "the runner verifies it itself" },
        { title: "package-runner", text: "Reconciles every 15 seconds" },
        { title: "nexus_pkg_<slug>", text: "Own role, NOBYPASSRLS" },
        { title: "/app/<slug>", text: "Shell mounts it without an iframe" },
      ],
      caption: "Only the runner holds the Docker socket and DB owner rights; the API can't reach them.",
    },
    {
      kind: "layers",
      eyebrow: "Catalog sources",
      title: "Registry down, the store *keeps running*",
      layers: [
        { name: "Remote registry", items: ["Ed25519 signature", "ETag, 304", "Sync default 1h"] },
        { name: "Disk cache", items: ["Signature re-verified", "Replay floor", ".tmp → rename"] },
        { name: "Bundled file", items: ["catalog/apps.json", "Ships with the release", "Last fallback"] },
      ],
    },
    {
      kind: "cards",
      eyebrow: "Trust",
      title: "Bad signature, *nothing* gets through",
      cards: [
        {
          tag: "Submit",
          title: "CI doesn't publish",
          text: "publish-catalog only submits; it lands in_review, and a person publishes at developer.gerege.mn/review.",
        },
        {
          tag: "Replay",
          title: "Older catalogs refused",
          text: "generated_at is inside the signature; a document older than the accepted one gets ErrStaleCatalog.",
        },
        {
          tag: "Digest",
          title: "Image contents guaranteed",
          text: "Images are pinned by digest, so the catalog signature vouches for the image too. Cosign not required for now.",
        },
      ],
    },
    {
      kind: "cards",
      eyebrow: "docs.*",
      title: "Docs are a *public*, static site",
      cards: [
        {
          tag: "Build",
          title: "No Markdown at runtime",
          text: "Every page is built statically; no console session, no API.",
        },
        {
          tag: "pages.mjs",
          title: "A single list",
          text: "Add or remove pages in one place. Links to unlisted files go to GitHub.",
        },
        {
          tag: "Reading",
          title: "Search, translation, Mermaid",
          text: "⌘K search, language switch, edit on GitHub; untranslated pages 308 to the Mongolian source.",
        },
      ],
    },
    {
      kind: "statement",
      eyebrow: "/docs/presentations",
      title: "Decks are *data* too — one idea per slide",
      pill: "A deck is a TypeScript file, drawn on a 1920×1080 stage",
    },
    {
      kind: "end",
      title: "Start your app in *your own repo*",
      sub: "Write it with pkg/nexus, complete the manifest, submit to the App Store.",
      links: [
        { label: "Writing apps", href: "/docs/modules/en" },
        { label: "Package apps", href: "/docs/packages/en" },
        { label: "App Store registry", href: "/docs/systems-app-store/en" },
        { label: "Developer portal", href: "/docs/systems-developer/en" },
        { label: "Docs site", href: "/docs/systems-docs/en" },
        { label: "All decks", href: "/docs/presentations/en" },
      ],
    },
  ],
};

export default deck;
