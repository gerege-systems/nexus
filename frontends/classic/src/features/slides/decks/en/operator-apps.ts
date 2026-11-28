import type { Deck } from "../../types";

const deck: Deck = {
  slug: "operator-apps",
  eyebrow: "Operator apps",
  title: "Monitoring, data warehouse, backups",
  description: "Time-series charts inside the console, and two apps on their own subdomains beside it — they share the console session.",
  hosts: ["reports.*", "backups.*"],
  slides: [
    {
      kind: "cover",
      eyebrow: "Gerege Nexus · Operator apps",
      title: "Three apps, *one* console",
      sub: "Time-series charts, a warehouse you ask with AI, backups proven by restore — all on console roles and audit.",
      tags: ["/cp/ops/monitoring", "reports.*", "backups.*"],
      meta: "Gerege Systems · 2026",
    },
    {
      kind: "cards",
      eyebrow: "Problem",
      title: "The console home speaks *once*",
      cards: [
        {
          tag: "/health",
          title: "No timeline",
          text: "The console home sums up «how it is now» — one number, no trend.",
        },
        {
          tag: "SQL",
          title: "Every question is SQL",
          text: "Asking about activity and usage across organisations means someone writes a query.",
        },
        {
          tag: "Backups",
          title: "Untested backups",
          text: "We need to know not just that a backup exists, but that it was restored.",
        },
      ],
    },
    {
      kind: "statement",
      eyebrow: "Answer",
      title: "The warehouse's and the backups' own host is just an *address*",
      pill: "No session or API of its own — console roles, audit and address allowlist still apply",
    },
    {
      kind: "table",
      eyebrow: "Monitoring · inside the console (Ops › Monitor)",
      title: "The same numbers, *over time*",
      head: ["Path", "What it shows"],
      rows: [
        ["/cp/ops/monitoring", "RPS, error rate (1% threshold), p95, active alerts; CPU, memory"],
        ["/cp/ops/monitoring/api", "Requests by response status code, RPS, errors, p95"],
        ["/cp/ops/monitoring/external", "Error rate and p95 per external system"],
        ["/cp/ops/monitoring/infra", "CPU, memory, disk, Postgres connections (%)"],
        ["/cp/ops/alerts", "What Alertmanager is firing now, severity, silenced or not"],
      ],
    },
    {
      kind: "split",
      eyebrow: "Monitoring · Backend",
      title: "No *PromQL* over the wire",
      points: [
        "The browser picks series by name; the query lives on the server.",
        "Each named query matches the /health number — charts and home never disagree.",
        "Unknown name or range → 400 unknown series or range.",
      ],
      codeLabel: "GET /api/platform/v1/metrics/series",
      code: "?names=rps,error_rate,p95&range=1h\n\n15m → step 15s\n1h  → step 1m\n6h  → step 2m\n24h → step 5m\n7d  → step 30m",
    },
    {
      kind: "stats",
      eyebrow: "Monitoring · Limits",
      title: "Limits are written *in code*",
      stats: [
        { value: "5", label: "range options: 15m to 7d" },
        { value: "12", label: "series names per request, max" },
        { value: "5 s", label: "per-query limit (monitoringTimeout)" },
        { value: "1 min", label: "chart refresh interval" },
      ],
    },
    {
      kind: "cards",
      eyebrow: "Monitoring · When it fails",
      title: "Unmeasured is not *zero*",
      cards: [
        {
          tag: "PROMETHEUS_URL",
          title: "Not configured",
          text: "The screen shows «PROMETHEUS_URL not configured», not zeros.",
        },
        {
          tag: "measured: false",
          title: "Series without data",
          text: "«Not measured», not a flat zero. NaN and ±Inf points become gaps in the chart.",
        },
        {
          tag: "/health",
          title: "Never a 500",
          text: "Each section fails on its own: with Prometheus down, alerts, backups and jobs still show.",
        },
      ],
    },
    {
      kind: "flow",
      eyebrow: "Data warehouse · reports.* /dwh",
      title: "Ask in words, get *SQL* back",
      nodes: [
        { title: "Question", text: "1–2000 characters" },
        { title: "Model", text: "{sql, explanation} JSON" },
        { title: "selectOnly", text: "select/with, no ;" },
        { title: "dwh.ask", text: "read-only, 5 s" },
        { title: "Rows", text: "up to 200, SQL shown" },
      ],
      caption: "The model is the provider and model chosen in console Settings → AI (llm.Chat).",
    },
    {
      kind: "table",
      eyebrow: "Data warehouse · dwh schema",
      title: "Not a copy, a *mart*",
      head: ["Mart", "Source", "Contents"],
      rows: [
        ["dim_organisation", "registry.tenants", "One row per organisation"],
        ["fact_usage_daily", "registry.usage_events", "day × organisation × metric"],
        ["fact_activity_daily", "workspace.audit_events", "day × organisation × action"],
        ["fact_growth_daily", "registry.users", "New people, memberships, organisations per day"],
        ["loads", "—", "Last load of each mart"],
      ],
    },
    {
      kind: "split",
      eyebrow: "Data warehouse · Safeguards",
      title: "Model-written SQL is *not trusted*",
      points: [
        "dwh.ask is SECURITY DEFINER, owned by gerege_nexus_dwh_reader — SELECT on dwh only.",
        "SET ROLE is barred inside the function — no way back to the session role.",
        "A second statement errors; writes are refused by both transaction and grants.",
      ],
      codeLabel: "ask.go → query",
      code: "BEGIN READ ONLY\nSET LOCAL statement_timeout = '5s'\nSELECT dwh.ask(<sql>, 200)\nROLLBACK",
    },
    {
      kind: "stats",
      eyebrow: "Data warehouse · Loading",
      title: "Each mart is rewritten *whole*",
      stats: [
        { value: "1 h", label: "load interval (loadEvery)" },
        { value: "10 min", label: "timeout per load" },
        { value: "200", label: "row cap on an AI answer" },
        { value: "30", label: "days on the BI board's daily activity line" },
      ],
      takeaway: "Each mart in its own transaction — if one fails, the rest stay fresh.",
    },
    {
      kind: "statement",
      eyebrow: "Backups · backups.*",
      title: "An untested backup is no *backup*",
      pill: "The app never runs pg_dump — it reads the log and records restore tests",
    },
    {
      kind: "table",
      eyebrow: "Backups · Rules",
      title: "26 hours, *30* days",
      head: ["Condition", "Healthy"],
      rows: [
        ["Last backup", "Newer than 26 hours and ok"],
        ["Last restore_test", "Newer than 30 days"],
        ["Backups in the last 30 days", "None failed"],
        ["Any of these fails", "«Needs attention» + reason on one line"],
      ],
    },
    {
      kind: "cards",
      eyebrow: "Backups · Safeguards",
      title: "A wrong click *overwrites* nothing",
      cards: [
        {
          tag: "CapSettingsWrite",
          title: "Write access",
          text: "superadmin and operator record tests; support and auditor read only.",
        },
        {
          tag: "operator.Do",
          title: "One transaction",
          text: "The restore_test row and backup.restore_test audit are written together — never one alone.",
        },
        {
          tag: "API",
          title: "No delete path",
          text: "No endpoint deletes or edits history rows — read and append only.",
        },
        {
          tag: "Host",
          title: "Manual restores",
          text: "The app starts no restore. Restore on the host, then record it here.",
        },
      ],
    },
    {
      kind: "layers",
      eyebrow: "Shared pattern",
      title: "Borrowing the console *session*",
      layers: [
        { name: "Host", items: ["reports.*", "backups.*"] },
        { name: "proxy.ts", items: ["consoleAppHostDecision", "/ → rewrite or 308", "other paths 404"] },
        { name: "Frame", items: ["AppFrame.tsx", "cp.me()", "console sign-in form"] },
        { name: "Console API", items: ["/api/platform/v1", "cp_session host-only", "HostGate + CIDR list"] },
      ],
    },
    {
      kind: "cards",
      eyebrow: "Deploy",
      title: "Three things needed *together*",
      cards: [
        { tag: "1", title: "nginx", text: "<app>.<domain> → frontend." },
        { tag: "2", title: "Frontend env", text: "REPORTS_HOST or BACKUPS_HOST. Empty means 404 in production." },
        {
          tag: "3",
          title: "ALLOWED_ORIGINS",
          text: "https://<app>.<domain> on the console API. Subdomains of one domain — SameSite=Strict cookie is same-site.",
        },
      ],
    },
    {
      kind: "end",
      title: "The details are *in the docs*",
      sub: "Every host, role and failure mode, written from the code.",
      links: [
        { label: "Monitoring", href: "/docs/systems-monitoring/en" },
        { label: "Data warehouse", href: "/docs/systems-dwh/en" },
        { label: "Backups", href: "/docs/systems-backups/en" },
        { label: "Subdomains", href: "/docs/systems-subdomains/en" },
        { label: "Runbook", href: "/docs/runbooks/en" },
        { label: "All slides", href: "/docs/presentations/en" },
      ],
    },
  ],
};

export default deck;
