/**
 * The operator console's client.
 *
 * Deliberately not part of src/shell/api.ts. That module speaks to the platform on
 * behalf of a tenant user: it knows about the session cookie, the tenant
 * header, the re-login dance the shell performs on a 401. None of that applies
 * here, and sharing the module would mean every screen in the product carrying
 * the console's calls in its bundle.
 *
 * Addresses are relative. The console is served on its own hostname and its
 * API is /api/platform/v1 on that same hostname, so a relative path is always
 * right and an absolute one — the pattern src/shared/api/base.ts has to unpick for the
 * device lines — would be a way to get it wrong.
 */

import { ApiError, Unauthorized, request as sharedRequest } from "@/shared/api/request";

// Production stays same-origin. Development deliberately uses two hostnames
// and two ports, so the optional value lets admin.localhost:3000 call the API at
// admin.localhost:8080 without weakening either host gate.
export const BASE = process.env.NEXT_PUBLIC_CONTROL_PLANE_API_URL || "/api/platform/v1";

// The monitoring app (app/monitoring) is on a host of its own and reaches this
// API on the console's host; its layout says where, once, before any call.
// ponytail: one address per page load, a module variable; a context if two
// consoles ever share a page.
let base = BASE;
export function setConsoleAPI(address: string) {
  base = address;
}
export function consoleAPI(): string {
  return base;
}

export type OperatorRole = "superadmin" | "operator" | "support" | "auditor";

export interface Operator {
  id: string;
  email: string;
  name: string;
  role: OperatorRole;
  /** Whether this account may also sign in by e-ID QR (linked from the operators screen). */
  eid_linked?: boolean;
}

/** One app in the console's rail, as GET /apps/menus shapes it. */
export interface ConsoleTile {
  id: string;
  label: string;
  /** True when the labels are text to print; false when they are translation keys (the built-ins). */
  literal?: boolean;
  icon: string;
  order: number;
  sections: { id: string; label: string; items: { href: string; exact?: boolean; label: string; icon: string }[] }[];
}

/** One row of the console's App Store. */
export interface ListedApp {
  id: string;
  slug: string;
  name: string;
  description: string;
  version: string;
  builtin: boolean;
  /** Where the row comes from: the one built-in (profile), a core app, or the catalogue. */
  source: "builtin" | "core" | "catalog";
  /** A lucide icon name. */
  icon: string;
  /** The catalogue's own category; empty for builtin/core. */
  category: string;
  runnable: boolean;
  installed: boolean;
  enabled: boolean;
  installed_version?: string;
}

/** An app of the global catalogue and its place in the local App Store (backend/internal/console/catalog/local.go). */
export interface StoreApp {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  version: string;
  kind: "console" | "organisation";
  /** In this deployment's store: added by an operator, or compiled into the binary. */
  local: boolean;
  /** Added by an operator, so one can take it out; a compiled app is local without that. */
  removable: boolean;
  installed: boolean;
  /** Open only to the organisations and people the console listed (GET /catalog/audience/{id}). */
  restricted: boolean;
  core: boolean; // installed for everyone, never switched off (PUT /catalog/audience/{id})
}

/** An organisation or a person an app is open to. */
export interface AudienceMember {
  id: string;
  name: string;
  email?: string;
}

/** Who one app is open to: everyone, or only those listed. */
export interface AppAudience {
  app_id: string;
  core: boolean;
  restricted: boolean;
  organisations: AudienceMember[];
  people: AudienceMember[];
}

export interface Me {
  operator: Operator;
  expires_at: string;
  stepped_up: boolean;
}

export interface TenantSummary {
  id: string;
  slug: string;
  name: string;
  registration_number: string;
  created_at: string;
  user_count: number;
  app_count: number;
  last_activity_at: string | null;
  suspended_at: string | null;
  suspension_reason: string;
  deletion_scheduled_at: string | null;
  maintenance_at?: string | null;
  /** The built-in developer organisation: never suspended or deleted. */
  root?: boolean;
}

export interface Quota {
  tenant_id: string;
  max_users: number | null;
  max_storage_mb: number | null;
  max_ai_calls_monthly: number | null;
  enforcement: "soft" | "hard";
  users: number;
  /** Which limits this build actually applies; the rest are recorded only. */
  enforced: string[];
  /** When the limits were last written; the organisation's creation if never. */
  updated_at: string;
}

export interface Impersonation {
  id: string;
  operator_email: string;
  user_email: string;
  reason: string;
  redeemed_at: string | null;
  ends_at: string;
  created_at: string;
}

export interface PersonMembership {
  tenant_id: string;
  tenant_name: string;
  tenant_slug: string;
  roles: string[];
  suspended: boolean;
}

export interface Person {
  id: string;
  email: string;
  name: string;
  locked_until: string | null;
  failed_logins: number;
  sessions: number;
  memberships: PersonMembership[];
}

/** One app an organisation could have on this deployment (GET /tenants/apps). */
export interface OrganisationApp {
  id: string;
  slug: string;
  name: string;
  /** A distribution default: every organisation gets it without asking — when it is allowed. */
  default: boolean;
}

/**
 * The apps one organisation is allowed (GET /tenants/{id}/apps): every app, or
 * exactly `allowed`. An app taken off the list is closed, not uninstalled.
 */
export interface AppAccess {
  tenant_id: string;
  all: boolean;
  allowed: string[];
  apps: (OrganisationApp & { allowed: boolean; installed: boolean; enabled: boolean })[];
  updated_at?: string;
}

export interface CreatedTenant {
  id: string;
  slug: string;
  name: string;
  installed: string[];
  failed: string[];
  invited: boolean;
  invite_error?: string;
  /** True when the administrator was chosen rather than invited. */
  admin_existed?: boolean;
  /** Where the invited administrator types the mailed code; set when invited. */
  set_password_url?: string;
}

export interface TenantApp {
  id: string;
  name: string;
  version: string;
  status: string;
  enabled: boolean;
  installed_at: string;
}

export interface TenantMember {
  user_id: string;
  email: string;
  name: string;
  roles: string[];
}

export interface TenantActivity {
  action: string;
  resource: string;
  user_id: string;
  created_at: string;
}

export interface AuditEntry {
  id: string;
  operator_id: string;
  operator_email: string;
  action: string;
  target_type: string;
  target_id: string;
  reason: string;
  before: unknown;
  after: unknown;
  ip: string;
  created_at: string;
  /** Who or what the target is, in words; empty when the id is readable or gone. */
  target_name: string;
}

/** One line of an app's history: the same shape as an audit row, named for
 * where it is read — GET /apps/{id}/history. */
export type ConsoleAppAudit = AuditEntry;

/** The profile dashboard: the signed-in operator's own account and trail —
 * GET /me/activity. */
export interface MyActivity {
  account: {
    id: string;
    email: string;
    name: string;
    role: OperatorRole;
    created_at: string;
    last_login_at: string | null;
    eid_linked: boolean;
  };
  /** The caller's own rows, newest first, at most 20. */
  activity: AuditEntry[];
  actions_last_7_days: number;
}

export interface TenantDetail extends TenantSummary {
  legal_name: string;
  tax_number: string;
  apps: TenantApp[];
  members: TenantMember[];
  // The organisation's own active roles, offered when somebody is added.
  roles: { code: string; name: string }[];
  activity: TenantActivity[];
  operator_actions: AuditEntry[];
  quota: Quota;
  impersonations: Impersonation[];
}

// Unauthorized (every 401) and RequestFailed (any other refusal, with the API's
// `code`) are the shared request layer's classes; screens keep these names.
export { Unauthorized, ApiError as RequestFailed };

/** A package app as the package-runner last left it (docs/PACKAGES.md). */
export type PackageApp = {
  app_id: string;
  slug: string;
  wanted: boolean;
  desired_version: string;
  approved_version: string;
  running_version: string;
  status: "PENDING" | "RUNNING" | "HELD" | "FAILED" | "STOPPED";
  failed_version: string;
  last_error: string;
  updated_at: string;
};

export function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  return sharedRequest<T>(path, { ...init, base: consoleAPI() }).then((body) => (body ?? {}) as T);
}

/** An e-ID finish's body: the verifier only when a return carried one. */
// flow_token: the start's token echoed, where the flow cookie does not reach (eidflow.Token).
function eidFinish(sessionID: string, user_challenge_verifier?: string, flow_token?: string) {
  return { session_id: sessionID, user_challenge_verifier, flow_token };
}

export interface SetupStatus {
  /** Where the console is: its own host's /cp (backend setup.ConsoleURL). */
  console_url?: string;
  /** True while the deployment has no operator and no organisation. */
  required: boolean;
  /** False until the console opens the site (platform.launched). */
  launched?: boolean;
}

/** One line of the wizard's system check (backend setup.Check). */
export interface SetupCheck {
  id: "database" | "schema" | "redis" | "encryption" | "origin" | "console" | string;
  status: "ok" | "warning" | "blocking";
  detail?: string;
}

/** What the wizard's last step sends: the console's first operator and a
 * code from the authenticator enrolled with `secret` (backend setup.Account). */
export interface SetupCompletion {
  name: string;
  email: string;
  password: string;
  confirm_password: string;
  secret: string;
  code: string;
}

export const cp = {
  // The first-run wizard (backend internal/console/setup): the steps answer
  // only while the deployment has no operator and no organisation, and only
  // with the setup token the server printed in its start-up log.
  setupStatus: () => request<SetupStatus>("/setup/status"),
  setupChecks: (token: string) =>
    request<{ checks: SetupCheck[]; ready: boolean }>("/setup/checks", { headers: { "X-Setup-Token": token } }),
  setupEnrol: (token: string, email: string) =>
    request<{ secret: string; uri: string }>("/setup/enrol", {
      method: "POST",
      headers: { "X-Setup-Token": token },
      body: JSON.stringify({ email }),
    }),
  setupComplete: (token: string, completion: SetupCompletion) =>
    request<{ console_url: string }>("/setup/complete", {
      method: "POST",
      headers: { "X-Setup-Token": token },
      body: JSON.stringify(completion),
    }),

  me: () => request<Me>("/me"),
  myActivity: () => request<MyActivity>("/me/activity"),

  signIn: (email: string, password: string, code: string) =>
    request<{ operator: Operator; expires_at: string }>("/session", {
      method: "POST",
      body: JSON.stringify({ email, password, code }),
    }),

  signOut: () => request<{ status: string }>("/session", { method: "DELETE" }),

  // The console's own App Store. The rail is drawn from `consoleAppMenus`;
  // the store screen reads `consoleApps` and writes with a reason.
  consoleAppMenus: () => request<{ apps: ConsoleTile[] }>("/apps/menus"),
  consoleApps: () => request<{ apps: ListedApp[] }>("/apps"),
  consoleAppHistory: (id: string) => request<{ entries: ConsoleAppAudit[] }>(`/apps/${encodeURIComponent(id)}/history`),
  installApp: (id: string, reason = "") =>
    request<{ status: string }>(`/apps/${encodeURIComponent(id)}/install`, { method: "POST", body: JSON.stringify({ reason }) }),
  upgradeApp: (id: string, reason = "") =>
    request<{ status: string }>(`/apps/${encodeURIComponent(id)}/upgrade`, { method: "POST", body: JSON.stringify({ reason }) }),
  enableApp: (id: string, reason = "") =>
    request<{ status: string }>(`/apps/${encodeURIComponent(id)}/enable`, { method: "POST", body: JSON.stringify({ reason }) }),
  disableApp: (id: string, reason = "") =>
    request<{ status: string }>(`/apps/${encodeURIComponent(id)}/disable`, { method: "POST", body: JSON.stringify({ reason }) }),
  uninstallApp: (id: string, reason = "") =>
    request<{ status: string }>(`/apps/${encodeURIComponent(id)}`, { method: "DELETE", body: JSON.stringify({ reason }) }),

  // e-ID QR: the same session e-ID issues for the tenant screens, finished here
  // against an operator account. Both finishes are long polls, so they take the
  // signal that drops one the moment the operator cancels.
  eidAvailable: () => request<{ enabled: boolean; mock?: boolean }>("/session/eid"),
  // Getting started: what the public site needs before it may open, and
  // whether it is open (backend/internal/console/launch).
  launch: () => request<LaunchState>("/launch"),
  unlinkEID: (reason = "") => request<{ status: string }>("/me/eid", { method: "DELETE", body: JSON.stringify({ reason }) }),
  // `phone` asks for a same-device return: the console is open on the phone
  // that holds the e-ID app, and `browser` is the hint back to this browser
  // (src/features/auth/eid-login.tsx browserHint, without its "?"). The API sends a
  // callback only under v3 device links.
  eidStart: (phone?: { browser: string }) =>
    request<{
      session_id: string;
      device_link_url?: string;
      device_link?: string;
      qr_refresh?: boolean;
      verification_code: string;
      expires_at?: string;
      flow_token?: string;
    }>(
      "/session/eid/start",
      phone ? { method: "POST", body: JSON.stringify({ same_device: true, browser: phone.browser }) } : { method: "POST" },
    ),
  // The mock rail's «Dev нэвтрэх» (404 anywhere else); then the v3 QR code, redrawn once a second while the screen waits.
  eidApproveMock: (sessionID: string) =>
    request<void>("/session/eid/mock-approve", { method: "POST", body: JSON.stringify({ session_id: sessionID }) }),
  eidQR: (sessionID: string, signal?: AbortSignal) =>
    request<{ device_link_url: string }>("/session/eid/qr", {
      method: "POST",
      body: JSON.stringify({ session_id: sessionID }),
      signal,
    }),
  // `userChallengeVerifier`: what the e-ID app returned with after a same-device approval; only /cp/eid/callback has it.
  eidSignIn: (sessionID: string, signal?: AbortSignal, userChallengeVerifier?: string, flowToken?: string) =>
    request<{ state: string; operator?: Operator }>("/session/eid", {
      method: "POST",
      body: JSON.stringify(eidFinish(sessionID, userChallengeVerifier, flowToken)),
      signal,
    }),
  linkEID: (sessionID: string, signal?: AbortSignal, userChallengeVerifier?: string) =>
    request<{ state: string; eid_linked?: boolean }>("/me/eid", {
      method: "POST",
      body: JSON.stringify(eidFinish(sessionID, userChallengeVerifier)),
      signal,
    }),

  tenants: (search: string) => request<{ tenants: TenantSummary[] }>(`/tenants?q=${encodeURIComponent(search)}`),

  tenant: (id: string) => request<TenantDetail>(`/tenants/${encodeURIComponent(id)}`),

  // Across every organisation at once: which limits are set where, and which
  // app is installed where.

  // The assistant, as it stands for every organisation: the prompts it carries
  // into a conversation and the corpus it answers from.
  prompts: () => request<{ prompts: Prompt[] }>("/assistant/prompts"),
  savePrompt: (key: string, content: string, active: boolean, reason = "") =>
    request<{ status: string }>(`/assistant/prompts/${encodeURIComponent(key)}`, {
      method: "PUT",
      body: JSON.stringify({ content, active, reason }),
    }),
  knowledge: () => request<{ knowledge: Knowledge[] }>("/assistant/knowledge"),
  addKnowledge: (entry: { title: string; content: string; source_url: string }, reason = "") =>
    request<{ status: string }>("/assistant/knowledge", {
      method: "POST",
      body: JSON.stringify({ ...entry, reason }),
    }),
  removeKnowledge: (id: string, reason = "") =>
    request<{ status: string }>(`/assistant/knowledge/${encodeURIComponent(id)}`, {
      method: "DELETE",
      body: JSON.stringify({ reason }),
    }),

  // Who the platform has been asked to write to, across every organisation.

  audit: (params: { action?: string; target_type?: string; target_id?: string } = {}) => {
    const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value) as [string, string][]);
    return request<{ entries: AuditEntry[] }>(`/audit?${query.toString()}`);
  },

  operators: () => request<{ operators: OperatorSummary[] }>("/operators"),

  // Everybody with an account on this deployment, and one of them in full.
  roster: (search = "", filter = "", offset = 0) =>
    request<Roster>(`/people/roster?q=${encodeURIComponent(search)}&filter=${encodeURIComponent(filter)}&offset=${offset}`),
  person: (id: string) => request<PersonDetail>(`/people/${encodeURIComponent(id)}`),

  // Adding an operator. The answer carries the password and the enrolment once
  // and is never repeatable: nothing on the server can show them again.
  addOperator: (body: { email: string; name: string; role: string; reason?: string }) =>
    request<CreatedOperator>("/operators", { method: "POST", body: JSON.stringify(body) }),
  confirmEnrolment: (id: string, code: string, reason = "") =>
    request<{ status: string }>(`/operators/${encodeURIComponent(id)}/enrolment`, {
      method: "POST",
      body: JSON.stringify({ code, reason }),
    }),
  setOperatorEnabled: (id: string, enabled: boolean, reason = "") =>
    request<{ status: string }>(`/operators/${encodeURIComponent(id)}/${enabled ? "enable" : "disable"}`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  setOperatorRole: (id: string, role: string, reason = "") =>
    request<{ status: string }>(`/operators/${encodeURIComponent(id)}/role`, {
      method: "POST",
      body: JSON.stringify({ role, reason }),
    }),
  changeName: (name: string) => request<{ status: string }>("/me/name", { method: "PUT", body: JSON.stringify({ name }) }),
  changePassword: (current: string, next: string) =>
    request<{ status: string }>("/me/password", {
      method: "POST",
      body: JSON.stringify({ current, next }),
    }),

  createTenant: (body: {
    /** The only detail typed: the rest comes from the Gerege register. */
    registration_number: string;
    apps?: string[];
    admin_user_id?: string;
    admin_email?: string;
    admin_name?: string;
    reason?: string;
    /** Absent or null: every app. A list, even an empty one: exactly those. */
    allowed_apps?: string[] | null;
  }) => request<CreatedTenant>("/tenants", { method: "POST", body: JSON.stringify(body) }),

  organisationApps: () => request<{ apps: OrganisationApp[] }>("/tenants/apps"),
  tenantApps: (id: string) => request<AppAccess>(`/tenants/${encodeURIComponent(id)}/apps`),
  setTenantApps: (id: string, body: { all: boolean; allowed: string[]; reason?: string }) =>
    request<{ status: string }>(`/tenants/${encodeURIComponent(id)}/apps`, { method: "PUT", body: JSON.stringify(body) }),

  // What the register says about a registration number, and who on this
  // deployment has proved who they are with e-ID.
  findOrganisation: (regNo: string) => request<DirectoryOrganisation>(`/directory/organisation?reg_no=${encodeURIComponent(regNo)}`),
  addMember: (tenantID: string, userID: string, reason: string, roles: string[] = []) =>
    request<{ status: string }>(`/tenants/${encodeURIComponent(tenantID)}/people`, {
      method: "POST",
      body: JSON.stringify({ user_id: userID, reason, roles }),
    }),
  setMemberRoles: (tenantID: string, userID: string, roles: string[], reason = "") =>
    request<{ status: string }>(`/tenants/${encodeURIComponent(tenantID)}/people/${encodeURIComponent(userID)}/roles`, {
      method: "PUT",
      body: JSON.stringify({ roles, reason }),
    }),
  findPerson: (regNo: string) => request<DirectoryPerson>(`/directory/person?reg_no=${encodeURIComponent(regNo)}`),
  // A person filed by register number before they sign in (people.Create):
  // an organisation's first admin on a site that has not opened yet.
  createPerson: (body: { reg_number: string; name: string; email?: string }) =>
    request<{ user_id: string; existed: boolean }>("/people", { method: "POST", body: JSON.stringify(body) }),
  verifiedPeople: (search = "") =>
    request<{ people: VerifiedPerson[]; directory: boolean }>(`/directory/people?q=${encodeURIComponent(search)}`),

  suspend: (id: string, reason = "") =>
    request<{ status: string }>(`/tenants/${id}/suspend`, { method: "POST", body: JSON.stringify({ reason }) }),
  resume: (id: string, reason = "") =>
    request<{ status: string }>(`/tenants/${id}/resume`, { method: "POST", body: JSON.stringify({ reason }) }),
  requestDeletion: (id: string, reason = "") =>
    request<{ status: string }>(`/tenants/${id}/deletion`, { method: "POST", body: JSON.stringify({ reason }) }),
  cancelDeletion: (id: string, reason = "") =>
    request<{ status: string }>(`/tenants/${id}/deletion`, { method: "DELETE", body: JSON.stringify({ reason }) }),
  deletions: () => request<{ tenants: TenantSummary[] }>("/deletions"),

  setQuota: (id: string, body: Partial<Quota> & { reason?: string }) =>
    request<{ status: string }>(`/tenants/${id}/quota`, { method: "PUT", body: JSON.stringify(body) }),

  impersonate: (tenantID: string, userID: string, reason = "") =>
    request<{ url: string; minutes: number }>(`/tenants/${tenantID}/impersonate`, {
      method: "POST",
      body: JSON.stringify({ user_id: userID, reason }),
    }),

  /** The export is a download rather than a fetch: it is a file. */
  exportURL: (id: string) => `${BASE}/tenants/${id}/export`,

  usage: (tenantID: string) => request<Usage>(`/tenants/${tenantID}/usage`),
  usageCSVURL: (tenantID: string) => `${BASE}/tenants/${tenantID}/usage.csv`,

  health: () => request<Overview>("/health"),
  /** Named series over a window, for the monitoring app's charts. */
  series: (names: SeriesName[], range: SeriesRange) => request<SeriesAnswer>(`/metrics/series?names=${names.join(",")}&range=${range}`),
  /** The data warehouse (app/dwh, reports.*): its BI overview, a question to its AI, a reload. */
  dwhOverview: () => request<DwhOverview>("/dwh/overview"),
  dwhAsk: (question: string) => request<DwhAnswer>("/dwh/ask", { method: "POST", body: JSON.stringify({ question }) }),
  dwhLoad: () => request<{ status: string }>("/dwh/load", { method: "POST" }),

  // System Operations: the three reads its screens stand on. Each one is a
  // list the front page only counts.
  platformUsage: () => request<PlatformUsage>("/usage"),
  reportSchedules: () => request<{ schedules: ReportSchedule[] }>("/report-schedules"),
  backups: (limit = 50) => request<{ backups: BackupEntry[]; status: Overview["backups"] }>(`/backups?limit=${limit}`),
  catalogStatus: () => request<Overview["catalog"]>("/catalog/status"),
  catalogOverview: () => request<{ catalog: Overview["catalog"]; platform: Overview["version"] }>("/catalog/overview"),
  packages: () => request<{ packages: PackageApp[] }>("/catalog/packages"),
  approvePackage: (appID: string, reason = "") =>
    request<{ status: string }>(`/catalog/packages/${encodeURIComponent(appID)}/approve`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  retryPackage: (appID: string, reason = "") =>
    request<{ status: string }>(`/catalog/packages/${encodeURIComponent(appID)}/retry`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  // The local App Store: picked from the global catalogue the sync holds.
  globalApps: () => request<{ apps: StoreApp[] }>("/catalog/global"),
  localApps: () => request<{ apps: StoreApp[] }>("/catalog/local"),
  addLocalApp: (appID: string, reason = "") =>
    request<{ status: string }>("/catalog/local", { method: "POST", body: JSON.stringify({ app_id: appID, reason }) }),
  removeLocalApp: (appID: string, reason = "") =>
    request<{ status: string }>(`/catalog/local/${encodeURIComponent(appID)}`, { method: "DELETE", body: JSON.stringify({ reason }) }),
  appAudience: (appID: string) => request<AppAudience>(`/catalog/audience/${encodeURIComponent(appID)}`),
  setAppAudience: (
    appID: string,
    body: { core: boolean; restricted: boolean; organisation_ids: string[]; person_ids: string[]; reason?: string },
  ) => request<{ status: string }>(`/catalog/audience/${encodeURIComponent(appID)}`, { method: "PUT", body: JSON.stringify(body) }),
  syncCatalog: (reason = "") =>
    request<{ status: string; changed: boolean }>("/catalog/sync", { method: "POST", body: JSON.stringify({ reason }) }),
  deploy: (ref: string, reason = "") =>
    request<{ status: string; url: string }>("/deploy", { method: "POST", body: JSON.stringify({ ref, reason }) }),
  recordRestoreTest: (detail: string, reason = "") =>
    request<{ status: string }>("/backups/restore-test", { method: "POST", body: JSON.stringify({ detail, reason }) }),
  // Core updates: the distribution's pending core-sync pull request, the
  // button that asks its workflow to open one, and the one that merges it.
  coreUpdates: () => request<CoreUpdates>("/updates"),
  prepareCoreUpdate: (reason = "") =>
    request<{ status: string; url: string }>("/updates/prepare", { method: "POST", body: JSON.stringify({ reason }) }),
  applyCoreUpdate: (prNumber: number, reason = "") =>
    request<{ status: string; url: string }>("/updates/apply", { method: "POST", body: JSON.stringify({ pr_number: prNumber, reason }) }),

  settings: () => request<{ settings: Setting[]; warnings: string[] }>("/settings"),
  setSetting: (key: string, value: string, reason = "") =>
    request<{ status: string }>(`/settings/${encodeURIComponent(key)}`, { method: "PUT", body: JSON.stringify({ value, reason }) }),

  credentials: () => request<{ credentials: Credential[]; sealing_configured: boolean }>("/credentials"),
  setCredential: (name: string, value: string, reason = "") =>
    request<{ status: string }>(`/credentials/${encodeURIComponent(name)}`, { method: "PUT", body: JSON.stringify({ value, reason }) }),
  clearCredential: (name: string, reason = "") =>
    request<{ status: string }>(`/credentials/${encodeURIComponent(name)}`, { method: "DELETE", body: JSON.stringify({ reason }) }),

  flagOverride: (key: string, tenantID: string, enabled: boolean | null, reason = "") =>
    request<{ status: string }>(`/flags/${encodeURIComponent(key)}/override`, {
      method: "PUT",
      body: JSON.stringify({ tenant_id: tenantID, enabled, reason }),
    }),

  maintenance: (tenantID: string, on: boolean, message: string, reason = "") =>
    request<{ status: string }>(`/tenants/${tenantID}/maintenance`, { method: "POST", body: JSON.stringify({ on, message, reason }) }),

  announcements: () => request<{ announcements: Announcement[] }>("/announcements"),
  announce: (body: Partial<Announcement> & { title: string; reason?: string }) =>
    request<{ status: string }>("/announcements", { method: "POST", body: JSON.stringify(body) }),
  withdraw: (id: string, reason = "") =>
    request<{ status: string }>(`/announcements/${id}`, { method: "DELETE", body: JSON.stringify({ reason }) }),

  rpApplications: (status = "") => request<{ applications: RPApplication[] }>(`/rp-applications?status=${encodeURIComponent(status)}`),
  decideRPApplication: (id: string, decision: "APPROVED" | "REJECTED", note = "") =>
    request<{ status: string }>(`/rp-applications/${id}/decision`, { method: "POST", body: JSON.stringify({ decision, note }) }),
};

export interface LaunchItem {
  id: "system" | "signin" | "organisation" | "ai" | "core_register";
  required: boolean;
  done: boolean;
  detail?: string;
}

export interface LaunchState {
  launched: boolean;
  ready: boolean;
  items: LaunchItem[];
}

export interface Setting {
  key: string;
  kind: "bool" | "int" | "duration" | "string" | "enum";
  default: string;
  env?: string;
  options?: string[];
  description: string;
  current: string;
  /** Where the current value came from: the console, the environment, or the code. */
  source: "database" | "environment" | "default";
  updated_at: string | null;
}

/**
 * A credential as the console may see it.
 *
 * There is no field here that holds the value, and that is the point of the
 * type: the platform has no route that returns one. `hint` is the last four
 * characters of a value stored in the database — enough to tell two keys apart
 * and to see that a rotation landed, and not enough to use.
 */
export interface Credential {
  name: string;
  env: string;
  description: string;
  docs?: string;
  source: "database" | "environment" | "unset";
  hint?: string;
  updated_at: string | null;
  updated_by: string | null;
}

/** A developer's application to be an e-ID CA relying party (/dev/ca). */
export interface RPApplication {
  id: string;
  ca_application_id: string;
  user_id: string;
  user_email: string;
  org_name: string;
  org_register: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  website: string;
  purpose: string;
  callback_hosts: string;
  cert_subject: string;
  note: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  review_note: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface Announcement {
  id: string;
  tenant_id: string | null;
  kind: "info" | "warning" | "maintenance";
  title: string;
  body: string;
  starts_at: string;
  ends_at: string | null;
  created_at: string;
}

export interface Overview {
  /** False when this deployment has no Prometheus: the screen says so. */
  monitoring: boolean;
  grafana_url: string;
  api: { requests_per_second: number; error_rate: number; p95_seconds: number; read: boolean };
  /** state is green, amber, red — or unknown, when nothing has measured it. */
  external: Array<{ system: string; error_rate: number; p95_seconds: number; state: string; measured: boolean }>;
  infra: Array<{ name: string; value: number; unit: string; warning: number; state: string; measured: boolean }>;
  alerts: Array<{
    name: string;
    severity: string;
    summary: string;
    starts_at: string;
    runbook: string;
    silenced: boolean;
  }>;
  background: Array<{ name: string; last_run: string | null; ok: boolean; detail: string; pending: number }>;
  tenant_trouble: Array<{ tenant_id: string; name: string; failures: number; sample: string }>;
  backups: {
    /** False when the status could not be read; `configured` is then unknown. */
    read: boolean;
    configured: boolean;
    last_backup_at: string | null;
    last_size_mb: number;
    last_ok: boolean;
    last_detail: string;
    last_restore_test_at: string | null;
  };
  catalog: {
    last_sync_at: string | null;
    ok: boolean;
    detail: string;
    apps: Array<{ app_id: string; name: string; versions: Record<string, number>; total: number }>;
  };
  version: { platform: string; release: string; migration: number; migration_applied_at: string | null };
  warnings: string[];
}

export interface UsageSeries {
  metric: string;
  points: Array<{ day: string; value: number }>;
  /** A sum for counted metrics, the latest reading for storage, the peak for people. */
  total: number;
  month_to_date: number;
  limit: number | null;
  /** Whether crossing the limit actually stops anything today. */
  enforced: boolean;
}

export interface Usage {
  tenant_id: string;
  series: UsageSeries[];
  /** Null when nothing has ever been counted, which the screen says. */
  collected: string | null;
}

/** One instruction the assistant carries into every conversation. */
export interface Prompt {
  key: string;
  content: string;
  active: boolean;
  /** Null for a key the deployment has never written; the screen still offers it. */
  updated_at: string | null;
}

/** One entry in the corpus every organisation's assistant answers from. */
export interface Knowledge {
  id: string;
  title: string;
  content: string;
  source_url: string;
  updated_at: string;
}

export interface Verification {
  id: string;
  tenant_id: string;
  /** Empty when the organisation has since been deleted; the row stays. */
  tenant_name: string;
  source: string;
  purpose: string;
  email: string;
  status: "PENDING" | "VERIFIED" | "EXPIRED";
  created_at: string;
  verified_at: string | null;
}

/** One organisation's line in the platform usage report. */
export interface TenantUsageLine {
  tenant_id: string;
  tenant_name: string;
  slug: string;
  suspended: boolean;
  /** Only the metrics counted for this organisation this month. */
  metrics: Record<string, number>;
  /** Null is "never counted", which reads differently from a row of zeroes. */
  collected: string | null;
}

export interface PlatformUsage {
  month: string;
  metrics: string[];
  tenants: TenantUsageLine[];
  totals: Record<string, number>;
}

export interface ReportSchedule {
  id: string;
  tenant_id: string;
  tenant_name: string;
  name: string;
  report_key: string;
  cron: string;
  format: string;
  recipients: string[];
  active: boolean;
  last_run_at: string | null;
  last_status: string;
  last_error: string;
}

/** GET /updates — backend/internal/console/releases/updates.go. */
export interface CoreUpdates {
  /** Where the distribution lives (CORE_SYNC_PROVIDER); absent from an older backend, which is GitHub. */
  provider?: "github" | "gitlab";
  /** False until the provider's env is set (CORE_SYNC_REPOSITORY, GITHUB_SYNC_TOKEN…); `missing` names which. */
  configured: boolean;
  missing?: string[];
  repository?: string;
  running: { core_sha: string; core_date: string | null; platform: string; release: string };
  /** The newest open core-sync pull request; null when the core is current. */
  pending: CorePendingUpdate | null;
  /** Set when the provider (GitHub or GitLab, despite the name) could not be read; `pending` then means nothing. */
  github_error?: "unauthorized" | "not_found" | "unavailable";
  checked_at: string;
  /** Core releases the App Store registry lists above this binary, newest first (kernel/corerelease); absent from an older backend. */
  newer?: CoreRelease[];
  /** When the registry last answered; absent when none is configured. */
  registry_checked_at?: string;
}

/** One core release as the App Store registry lists it. */
export interface CoreRelease {
  version: string;
  tag: string;
  commit: string;
  released_at: string;
  kind: "feature" | "fix" | "security" | "breaking" | "docs";
  summary: Record<string, string>;
  web_image?: string;
}

export interface CorePendingUpdate {
  /** The pull request number, or on GitLab the merge request's iid. */
  number: number;
  url: string;
  title: string;
  branch: string;
  head_sha: string;
  target_sha: string;
  created_at: string;
  ci: "success" | "pending" | "failure";
  mergeable_state: string;
  commits: Array<{ sha: string; subject: string }>;
}

export interface BackupEntry {
  id: string;
  kind: "backup" | "restore_test";
  started_at: string;
  finished_at: string | null;
  size_mb: number;
  ok: boolean;
  detail: string;
  /** Empty for the script's own rows; an operator id for a hand-written one. */
  recorded_by: string;
}

export interface OperatorSummary extends Operator {
  disabled_at: string | null;
  last_login_at: string | null;
  created_at: string;
  /** False until somebody proves the authenticator works; such an account cannot sign in. */
  enrolled: boolean;
}

/** Shown once, when an operator is added, and never again. */
export interface CreatedOperator {
  id: string;
  email: string;
  name: string;
  role: string;
  /** The authenticator's secret, and the URI a QR code is drawn from. */
  secret: string;
  uri: string;
  /** Generated here rather than chosen: the first thing it should be used for is changing it. */
  password: string;
}

/** What the Gerege Core register says about a registration number. */
export interface DirectoryOrganisation {
  core_id: number;
  name: string;
  legal_name: string;
  registration_number: string;
  suggested_slug: string;
  email: string;
  phone: string;
  address: string;
}

/** Somebody who has signed in with e-ID on this deployment. */
export interface VerifiedPerson {
  user_id: string;
  name: string;
  email: string;
  reg_number: string;
  linked_at: string;
  last_seen_at: string;
  /** How many organisations they already belong to. */
  organisations: number;
}

/** One row of the people roster. */
export interface RosterPerson {
  id: string;
  email: string;
  name: string;
  /** Whether e-ID has ever vouched for this account. */
  verified: boolean;
  /** How many federated providers it is linked to. */
  providers: number;
  organisations: number;
  sessions: number;
  /** The newest session, which is as close to "last here" as the schema holds. */
  last_seen_at: string | null;
  locked_until: string | null;
  active: boolean;
  created_at: string;
}

export interface Roster {
  people: RosterPerson[];
  total: number;
  counts: { verified: number; locked: number; homeless: number; signed_in: number };
}

/** One way into an account: e-ID, or a federated provider by its issuer. */
export interface PersonIdentity {
  kind: string;
  subject: string;
  detail: string;
  linked_at: string;
  last_seen_at: string | null;
}

export interface PersonMembership {
  tenant_id: string;
  tenant_name: string;
  slug: string;
  roles: string[];
  joined_at: string;
}

export interface PersonSession {
  id: string;
  tenant_id: string | null;
  created_at: string;
  last_seen_at: string | null;
  expires_at: string;
}

export interface PersonDetail extends RosterPerson {
  identities: PersonIdentity[];
  memberships: PersonMembership[];
  open_sessions: PersonSession[];
  impersonations: Array<{ operator_email: string; reason: string; created_at: string }>;
}

/** What the register says about a person's registration number. */
export interface DirectoryPerson {
  core_id: number;
  name: string;
  email: string;
  phone: string;
  registration_number: string;
}

/** The series the API draws (backend/internal/console/observability/series.go). */
export type SeriesName =
  | "rps"
  | "error_rate"
  | "p95"
  | "requests_by_status"
  | "external_error_rate"
  | "external_p95"
  | "cpu"
  | "memory"
  | "disk"
  | "postgres_connections";
export type SeriesRange = "15m" | "1h" | "6h" | "24h" | "7d";
export interface SeriesLine {
  label: string;
  points: [number, number][];
}
export interface Series {
  name: SeriesName;
  measured: boolean;
  lines: SeriesLine[];
  error?: string;
}
export interface SeriesAnswer {
  monitoring: boolean;
  range: SeriesRange;
  step: number;
  series: Series[];
}

/** The data warehouse (backend/internal/console/dwh). */
export interface DwhLoad {
  mart: string;
  loaded_at: string;
  rows: number;
  took_ms: number;
}
export interface DwhPoint {
  day: string;
  value: number;
}
export interface DwhOverview {
  loads: DwhLoad[];
  organisations: number;
  active_organisations: number;
  people: number;
  members: number;
  events_30d: number;
  activity: DwhPoint[];
  new_people: DwhPoint[];
  busiest: { id: string; name: string; value: number }[];
  usage_month: Record<string, number>;
}
export interface DwhAnswer {
  sql: string;
  explanation: string;
  rows: Record<string, unknown>[];
}
