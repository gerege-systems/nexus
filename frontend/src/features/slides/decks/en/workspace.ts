import type { Deck } from "../../types";

const deck: Deck = {
  slug: "workspace",
  eyebrow: "Workspace",
  title: "Organisations and citizens, one place",
  description: "nexus.gerege.net: sign in with e-ID and handle requests, messages, signatures, reports and partnerships in one workspace.",
  hosts: ["nexus.gerege.net"],
  slides: [
    {
      kind: "cover",
      eyebrow: "Gerege Nexus",
      title: "One *workspace*",
      sub: "Organisations and citizens handle requests, messages, documents and signatures in one place.",
      tags: ["e-ID", "Requests", "Messages", "Signatures", "Reports", "Partners"],
      meta: "nexus.gerege.net · 2026",
    },
    {
      kind: "cards",
      eyebrow: "Problem",
      title: "Every app reinvents the *wheel*",
      cards: [
        {
          tag: "01",
          title: "Scattered requests",
          text: "Each app draws its own Inbox and Outbox, so citizens search many places.",
        },
        {
          tag: "02",
          title: "Repeated forms",
          text: "The same details are filled in again for every contract and letter.",
        },
        {
          tag: "03",
          title: "Unequal signatures",
          text: "Not every e-signature carries the same legal weight: only e-ID is qualified.",
        },
      ],
    },
    {
      kind: "statement",
      eyebrow: "Answer",
      title: "Apps do their work.\nThe *platform* gives requests, messages and signatures.",
      pill: "One model · any app",
    },
    {
      kind: "cards",
      eyebrow: "Sign-in",
      title: "Sign in with your *ID card*",
      cards: [
        { tag: "e-ID", title: "QR / national ID", text: "Proven by the ID card certificate. One e-ID, one person." },
        { tag: "Passkey", title: "Device key", text: "With a key on the device, no password." },
        {
          tag: "SSO",
          title: "Google, Apple · organisation IdP",
          text: "Google, Apple, Facebook, X, GitHub or the organisation's own account.",
        },
        { tag: "Password", title: "+ TOTP", text: "Something you know, plus a second factor." },
      ],
      takeaway: "The platform is closed (`private`): only pre-registered or invited people sign in.",
    },
    {
      kind: "stats",
      eyebrow: "Session",
      title: "Time limits protect the *person*",
      stats: [
        { value: "12 h", label: "Absolute work session lifetime" },
        { value: "90 min", label: "Idle sign-out" },
        { value: "256 bit", label: "Token; only a SHA-256 digest is stored" },
        { value: "365 days", label: "Native device grant hard limit" },
      ],
      takeaway: "A person removed from membership loses their session immediately.",
    },
    {
      kind: "cards",
      eyebrow: "Organisations and staff",
      title: "Two spaces: *home* and organisation",
      cards: [
        { tag: "Home", title: "Citizen space", text: "Everyone has a personal workspace: services, requests, details." },
        {
          tag: "Invite",
          title: "Invite by national ID",
          text: "Admins invite by ID, name and role from «Staff»; it opens sign-up even when closed.",
        },
        {
          tag: "Join",
          title: "QR, code, search",
          text: "Citizens request via «Join organisation»; policy is by request, open or closed.",
        },
      ],
    },
    {
      kind: "split",
      eyebrow: "Apps and menus",
      title: "Name menu groups by *content*",
      points: [
        "The platform gives no fixed «Modules / Settings» group.",
        "Each screen names its app group via `parent_id`.",
        "Mongolian names go in `labels`; the manifest rejects «App», «Modules».",
        "Three App Stores: console, organisation (`/apps`), personal (`/me/apps`).",
      ],
      codeLabel: "manifest.json",
      code: `"menus": [
  { "id": "contracts", "label": "Contracts",
    "labels": { "mn": "Гэрээ" }, "icon": "file-text" },
  { "id": "contract_list", "parent_id": "contracts",
    "labels": { "mn": "Бүх гэрээ" },
    "path": "/apps/contracts" }
]`,
    },
    {
      kind: "flow",
      eyebrow: "Requests",
      title: "Every request takes *one path*",
      nodes: [
        { title: "Service", text: "No separate «Submit» button — pick a card" },
        { title: "Request", text: "App stores it, publishes a `PersonItem`" },
        { title: "Inbox", text: "Provider queue, seen by entitled members" },
        { title: "Decision", text: "New status, same words on both sides" },
        { title: "Sent", text: "Citizen is notified via `nexus.Notify`" },
      ],
      caption: "«Inbox» and «Sent» are one list under the «Requests» filter in «Messages» — no per-app tabs.",
    },
    {
      kind: "table",
      eyebrow: "Service reach",
      title: "Choose *who* can use a service",
      head: ["Reach", "Who can use", "Where it shows"],
      rows: [
        ["Staff (default)", "Own staff only", "Own «Services»"],
        ["Partners", "Active partners", "«Other organisations' services»"],
        ["Public", "Everyone on the platform", "«Other organisations' services»"],
      ],
    },
    {
      kind: "cards",
      eyebrow: "Messages",
      title: "Three conversations, *one* messenger",
      cards: [
        {
          tag: "org",
          title: "Citizen ↔ organisation",
          text: "Citizens see replies under the organisation name; the staff name sits small below.",
        },
        { tag: "staff", title: "Between staff", text: "Active members of one organisation, 1:1 or group." },
        { tag: "partner", title: "Between partners", text: "Two active partner orgs or people, one thread per pair." },
      ],
      takeaway: "All messages are private: RLS blocks other organisations' threads at the database level.",
    },
    {
      kind: "table",
      eyebrow: "Signatures",
      title: "Two rails, *not* interchangeable",
      head: ["", "HSM", "e-ID"],
      rows: [
        ["What", "Gerege eSign hardware", "e-ID Mongolia remote signature"],
        ["Where the key is", "Server side", "Citizen's own device"],
        ["Citizen does", "Proves with phone + ID", "Approves with PIN2"],
        ["Flow", "Synchronous", "Start → code → poll → fetch"],
        ["Legal weight", "Simple", "Qualified"],
      ],
    },
    {
      kind: "steps",
      eyebrow: "On behalf of an organisation",
      title: "*Four* checks before e-ID",
      steps: [
        { title: "Access", text: "Active in the org, not impersonating, has app rights." },
        { title: "e-ID link", text: "The account has e-ID linked." },
        { title: "Registry", text: "The org profile has a state registry number." },
        { title: "Representation", text: "e-ID `representations` hold a valid `NTRMN-<registry>`." },
      ],
      takeaway: "The key stays the citizen's: this is a representation record, not an org seal.",
    },
    {
      kind: "cards",
      eyebrow: "Reports",
      title: "Apps declare, the *engine* runs",
      cards: [
        { tag: "30 sec", title: "Query ceiling", text: "Slow reports never hold pool connections and stall others." },
        { tag: "Excel · CSV", title: "One `Result`", text: "Screen and export share one source — never two numbers." },
        { tag: "cron", title: "Schedule, email", text: "Scheduled reports go only to active members' addresses." },
        {
          tag: "Cross-org",
          title: "counterparty · full",
          text: "A contractor sees only its own rows; the parent org sees everything.",
        },
      ],
    },
    {
      kind: "cards",
      eyebrow: "Partnerships",
      title: "Links both sides *approve*",
      cards: [
        {
          tag: "3 pairs",
          title: "Who with whom",
          text: "Org↔org, org↔person, person↔person — all one row.",
        },
        { tag: "pending → active", title: "Like LinkedIn", text: "One side sends a request, the other accepts." },
        {
          tag: "Privacy",
          title: "No search by name",
          text: "Found only by exact `@username` or verified phone.",
        },
      ],
      takeaway: "Partners span two tenants, so they live in the core — not a CRM.",
    },
    {
      kind: "cards",
      eyebrow: "Details and sharing",
      title: "Fill once, use *everywhere*",
      cards: [
        { tag: "Codes", title: "One platform dictionary", text: "`person.birth_date`, `org.bank.account` — one meaning per code." },
        { tag: "e-ID", title: "Verified", text: "Name, ID number and birth date from e-ID cannot be edited." },
        { tag: "Consent", title: "Requests, not forms", text: "Partners get details via a request card in chat." },
        { tag: "Open", title: "Never asked", text: "Partners see ID-card and public details directly." },
      ],
      takeaway: "Precedent: Singapore's MyInfo, Estonia's X-Road «once-only» principle.",
    },
    {
      kind: "cards",
      eyebrow: "Easy mode · /board",
      title: "Distributions customise it *freely*",
      cards: [
        {
          tag: "Classic",
          title: "Core dashboard",
          text: "`/account/dashboard`, `/organisation/dashboard` — inside the workspace menu.",
        },
        {
          tag: "Easy",
          title: "Base example",
          text: "Home · Services · Reports · Settings. Header, menu, colours belong to the distribution.",
        },
        { tag: "Rule 1", title: "Space never switches itself", text: "Changing pages keeps the personal / org space." },
        { tag: "Rule 2", title: "The server decides access", text: "Hiding in menus is comfort; the API checks rights itself." },
      ],
    },
    {
      kind: "layers",
      eyebrow: "Languages and native",
      title: "Two languages, *four* clients",
      layers: [
        { name: "Native shell", items: ["macOS", "Windows", "iOS/iPadOS", "Android"] },
        { name: "Native parts", items: ["Sign-in", "Settings", "Device grant in Keychain"] },
        { name: "Web Work (/work)", items: ["Every screen after sign-in", "inside a webview"] },
        { name: "One origin", items: ["nexus.gerege.net", "Same /api as the browser", "No secrets in the client"] },
        { name: "Dictionary", items: ["mn — source", "en — translation, fallback"] },
      ],
    },
    {
      kind: "end",
      title: "One *workspace*",
      sub: "Apps do their work — the platform gives sign-in, requests, messages, signatures and reports.",
      links: [
        { label: "Identity and access", href: "/docs/identity/en" },
        { label: "Writing apps", href: "/docs/modules/en" },
        { label: "Documents and signing", href: "/docs/signing/en" },
        { label: "Messages", href: "/docs/messages/en" },
        { label: "Details and sharing", href: "/docs/profile-details/en" },
        { label: "Native clients", href: "/docs/native/en" },
        { label: "All slides", href: "/docs/presentations/en" },
      ],
    },
  ],
};

export default deck;
