import type { Deck } from "../../types";

const deck: Deck = {
  slug: "nexus",
  eyebrow: "Overview",
  title: "Gerege Nexus",
  description:
    "A closed foundation platform that unites organizations, citizens and operators in one binary, each with its own permission and data boundary.",
  hosts: ["nexus.gerege.net", "+8 hosts"],
  slides: [
    {
      kind: "cover",
      eyebrow: "Gerege Eco System",
      title: "Gerege *Nexus*",
      sub: "A closed foundation platform for organizations, citizens and operators",
      tags: ["One binary", "e-ID", "RLS", "pkg/nexus", "Distribution"],
      meta: "nexus.gerege.net · v1.168.0",
    },
    {
      kind: "cards",
      eyebrow: "Problem",
      title: "Every product rebuilds the *foundation*",
      cards: [
        {
          tag: "01",
          title: "Sign-in and access",
          text: "e-ID, sessions, roles rewritten each time. Checks scattered across handlers hide bugs and the full picture.",
        },
        {
          tag: "02",
          title: "Data boundary",
          text: "One forgotten `WHERE tenant_id` can leak another organization's rows.",
        },
        {
          tag: "03",
          title: "Operations",
          text: "Console, backups, monitoring, docs, deploy — non-business work repeated in every product.",
        },
      ],
    },
    {
      kind: "statement",
      eyebrow: "Answer",
      title: "One *core* — many products.",
      pill: "The core owns shared capabilities; products own their domain",
    },
    {
      kind: "cards",
      eyebrow: "What it is",
      title: "Three spaces, *one* binary",
      cards: [
        {
          tag: "Organization",
          title: "Workspace",
          text: "Each organization is a tenant: members, roles, installed apps, documents, reports, audit.",
        },
        {
          tag: "Citizen",
          title: "“My home”",
          text: "Everyone has their own space; they can belong to many organizations and switch between them.",
        },
        {
          tag: "Operator",
          title: "Console",
          text: "A separate console to run the installation — own accounts, own cookie, own roles.",
        },
      ],
      takeaway: "Closed: only authorized users sign in with e-ID.",
    },
    {
      kind: "table",
      eyebrow: "Architecture",
      title: "Three flows never *import* each other",
      head: ["", "Workspace", "Personal", "Operator"],
      rows: [
        ["For", "People in an organization", "The person", "Installation operator"],
        ["API", "/api/v1/*", "/api/v1/me/*", "/api/platform/v1/*"],
        ["Cookie", "session_token", "session_token", "cp_session"],
        ["DB role", "gerege_nexus_tenant", "gerege_nexus_tenant", "gerege_nexus_operator"],
        ["Go package", "internal/workspace/*", "internal/workspace/person", "internal/console/*"],
      ],
    },
    {
      kind: "layers",
      eyebrow: "Layers",
      title: "Each layer depends only *downward*",
      layers: [
        { name: "Client", items: ["Browser", "macOS", "Windows", "iOS/iPadOS", "Android"] },
        { name: "Frontend · Next.js 16", items: ["Workspace", "Personal space", "Console", "Console apps", "Docs"] },
        { name: "API · Go 1.26", items: ["/api/v1", "/me", "/api/platform/v1", "CORS · CSRF · LoadShedder"] },
        { name: "Core · internal/platform", items: ["dbguard", "security · config · flags", "telemetry", "External clients"] },
        { name: "Data", items: ["PostgreSQL 16: workspace · registry · operator", "Redis 7", "S3 backups"] },
      ],
    },
    {
      kind: "flow",
      eyebrow: "Data isolation",
      title: "A forgotten WHERE returns *nothing*",
      nodes: [
        { title: "Query", text: "pgxpool with request context" },
        { title: "PrepareConn", text: "dbguard knows the connection and who" },
        { title: "SET ROLE", text: "gerege_nexus_tenant + app.current_tenant / current_user" },
        { title: "RLS", text: "Only that organization's or person's rows" },
      ],
      caption: "WHERE tenant_id stays the primary check; dbguard + RLS is the second layer.",
    },
    {
      kind: "stats",
      eyebrow: "Guarantees",
      title: "*Tests* guard the numbers",
      stats: [
        { value: "367", label: "HTTP routes, 95 for operators — checked by golden file" },
        { value: "36 · 58 · 9", label: "workspace · registry · operator tables — schema_split_test" },
        { value: "0", label: "Business apps in the core catalog" },
        { value: "20", label: "Distributions carrying the core: 18 Go dependency, 2 snapshot" },
      ],
      takeaway: "Tests watch not theory, but wrong things slipping through silently.",
    },
    {
      kind: "cards",
      eyebrow: "Identity",
      title: "The *server* decides access",
      cards: [
        {
          tag: "e-ID",
          title: "Many rails, one question",
          text: "e-ID, passkey, password, Google, Apple, GitHub, SSO — all end in “which local account?”",
        },
        {
          tag: "private",
          title: "Closed mode",
          text: "A verified e-ID grants nothing: only pre-registered or invited people get in.",
        },
        {
          tag: "12 h",
          title: "Session",
          text: "Workspace 12 h, 90 min idle; console 8 h, second factor required.",
        },
        {
          tag: "256 bit",
          title: "Token",
          text: "Generated by crypto/rand; only a SHA-256 digest is stored.",
        },
      ],
    },
    {
      kind: "table",
      eyebrow: "Operator roles",
      title: "Four roles — not a *ladder*",
      head: ["Capability", "superadmin", "operator", "support · auditor"],
      rows: [
        ["tenant.read · audit.read", "●", "●", "● · ●"],
        ["tenant.create · settings.write", "●", "●", "— · —"],
        ["user.impersonate", "●", "—", "● · —"],
        ["tenant.delete · deploy.trigger", "●", "—", "— · —"],
      ],
    },
    {
      kind: "statement",
      eyebrow: "Hard rule",
      title: "Nexus is a *pure* core — no business apps.",
      pill: "A shared capability for many apps, or one domain? Domains stay out of the core.",
    },
    {
      kind: "split",
      eyebrow: "App model",
      title: "Apps declare themselves via *pkg/nexus*",
      points: [
        "Apps live in their own repo: shipped via App Store or as a distribution's local app.",
        "They hand permissions, menus and routes to the platform — it checks installs and access.",
        "They bring their own schema; installed from a signed catalog.",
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
      title: "Products *take* the core, brand it, pin it",
      steps: [
        { title: "Take", text: "…/backend vX.Y.Z in go.mod, or a core/ snapshot." },
        { title: "Add", text: "nexus.Register your apps in main.go, then host.Run." },
        { title: "Brand", text: "Env vars and a /brand folder — no core code edits." },
        { title: "Pin", text: "backend/vX.Y.Z tag and core.lock; distribution-ci rejects pseudo-versions." },
        { title: "Update", text: "Swap the tag in one commit; roll back with go get to the old tag." },
      ],
      takeaway: "Examples: contract.mn, enotary.mn, App Store.",
    },
    {
      kind: "split",
      eyebrow: "Brand",
      title: "Branding is *configuration*, not a fork",
      points: [
        "Name, logo, colors and style come from env vars.",
        "brand/copy.json overrides i18n keys per language.",
        "Disallowed values are silently dropped; applied on container restart.",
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
      eyebrow: "Host map",
      title: "One frontend, one API — *hostname* separates",
      layers: [
        { name: "Workspace", items: ["nexus.gerege.net · /api/v1"] },
        { name: "Operator", items: ["admin.* · /cp", "monitoring.*", "reports.* · DWH", "backups.*"] },
        { name: "Public", items: ["docs.* · no sign-in"] },
        { name: "Developers and AI", items: ["developer.* · OAuth2 clients", "mcp.* · Claude, ChatGPT, Gemini"] },
        { name: "Embedded", items: ["embed.* · Telegram, other Nexus"] },
      ],
    },
    {
      kind: "cards",
      eyebrow: "Security",
      title: "*Two* layers guard every boundary",
      cards: [
        {
          tag: "Host",
          title: "Separate ambient authority",
          text: "cp_session host-only, SameSite=Strict. A stolen org admin account still can't reach the console.",
        },
        {
          tag: "Lockout",
          title: "Brute-force protection",
          text: "5 failed attempts in 15 minutes — locked.",
        },
        {
          tag: "Audit",
          title: "Impersonation",
          text: "The only console action touching user data — time-limited and logged.",
        },
        {
          tag: "Frame",
          title: "frame-ancestors 'none'",
          text: "Only the embed.* host can be framed; all others are closed.",
        },
      ],
      takeaway: "CI: govulncheck, gosec, migration-backed race test.",
    },
    {
      kind: "flow",
      eyebrow: "Operations",
      title: "From main to prod *automatically*",
      nodes: [
        { title: "Push main", text: "CI tests and image in parallel" },
        { title: "GHCR", text: "Image built once, by commit SHA" },
        { title: "deploy-dev.yml", text: "Self-hosted runner, main only" },
        { title: "Health 180 s", text: "/health and home page" },
        { title: "Rollback", text: "Unhealthy: previous tag, job red" },
      ],
      caption: "Rollback reverts only the image: migrations must stay backward-compatible for one release.",
    },
    {
      kind: "cards",
      eyebrow: "Scope",
      title: "Two languages, *four* native clients",
      cards: [
        {
          tag: "mn · en",
          title: "Languages",
          text: "Mongolian source, English translation and fallback. Other languages removed 2026-11-03.",
        },
        {
          tag: "Native",
          title: "Nexus Work",
          text: "SwiftUI, WinUI 3, Kotlin — talk to the web shell via a bridge contract.",
        },
        {
          tag: "1.168.0",
          title: "Current version",
          text: "PlatformVersion; burned into the image via ldflags, checked against manifest platform requirements.",
        },
      ],
    },
    {
      kind: "cards",
      eyebrow: "Next",
      title: "Open *work* is documented",
      cards: [
        {
          tag: "Tag",
          title: "Snapshot → tag",
          text: "Snapshot distributions track main's SHA today; the rule is to track a tag.",
        },
        {
          tag: "Host",
          title: "monitoring.*",
          text: "Per changelog 1.63.0, not yet open in production.",
        },
        {
          tag: "Store",
          title: "Apps from the catalog",
          text: "Goal: a platform that boots with zero business apps and pulls each from the catalog.",
        },
      ],
    },
    {
      kind: "end",
      title: "Docs *written* by reading the code",
      sub: "Every number and name verified in backend/, frontend/, deploy/.",
      links: [
        { label: "Architecture", href: "/docs/architecture/en" },
        { label: "Identity and access", href: "/docs/identity/en" },
        { label: "Distribution", href: "/docs/distribution/en" },
        { label: "Subdomains", href: "/docs/systems-subdomains/en" },
        { label: "Operations", href: "/docs/operations/en" },
        { label: "More slides", href: "/docs/presentations/en" },
      ],
    },
  ],
};

export default deck;
