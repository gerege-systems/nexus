/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The core API client: the request every other client is built on, and the
// endpoints that belong to the platform itself rather than to an app.
//
// Every distribution imports this file. An app's endpoint added here is an
// endpoint every deployment carries whether or not it has the app — which is
// how src/shell/api.ts reached 1831 lines and became the file app work changed most
// often (40 of the last 133 commits that touched an app).
// check-api-boundaries.mjs is what says so now.

import { apiBase } from "@/shared/api/base";
import { request } from "@/shared/api/request";

export { apiBase };
export { FRESH_SIGN_IN_REQUIRED, request, setFreshSignInHandler, type FreshSignInHandler } from "@/shared/api/request";

export interface MyNotification {
  id: string;
  app: string;
  /** The organisation that sent it, by name; absent for the platform's own. */
  sender?: string;
  kind: string;
  title: string;
  body: string;
  link: string;
  created_at: string;
  read_at: string | null;
}

/** A person's sandbox organisation, as GET/POST /me/sandbox answer it. */
export interface MySandbox {
  workspace_id: string;
  workspace_name: string;
  slug: string;
  deletion_scheduled_at?: string;
}

/** One question on an organisation's join form (internal/platform/joinform). */
export interface JoinField {
  key: string;
  label: string;
  type: "text" | "textarea" | "phone" | "email" | "date" | "number" | "select";
  required: boolean;
  options?: string[];
}

/** An organisation's door: whose it is, how it lets people in, what it asks. */
export interface JoinDoor {
  slug: string;
  name: string;
  join_policy: string;
  fields: JoinField[];
  accepting: boolean;
}

export const APP_MENU_CHANGED_EVENT = "gerege:app-menu-changed";

/**
 * Email verification — proving an address, through the hosted service.
 *
 * The platform holds no mailbox credential and issues no keys of its own: it
 * asks the verification service for a link and finds out when the person came
 * back. The service key is a server-side secret and never reaches this code.
 */
export interface EmailVerification {
  id: string;
  /** Who asked: an app module id, or "portal". */
  source: string;
  purpose?: string;
  email: string;
  redirect_url?: string;
  status: "PENDING" | "VERIFIED" | "EXPIRED";
  expires_at: string;
  verified_at?: string;
  created_at: string;
}

/** One kind of notification a person has had, and whether it comes by e-mail (person/notify.go). */
export interface NotificationEmailKind {
  kind: string;
  app: string;
  title: string;
  /** The module mails this kind at all (nexus.Notification.SendEmail); false is the bell's only. */
  send_email: boolean;
  muted: boolean;
}

/** A code sent by SMS to the number a person is proving (profile/phone.go). */
export interface PendingPhone {
  id: string;
  phone: string;
  expires_at: string;
}

/** A code mailed to the address a person is changing theirs to (profile/email.go). */
export interface PendingEmailChange {
  id: string;
  email: string;
  expires_at: string;
}

export type OAuth2Scope = {
  name: string;
  description: string;
  description_mn: string;
  sensitive?: boolean;
};

export type ConsentPrompt = {
  client_id: string;
  client_name: string;
  client_uri?: string;
  logo_uri?: string;
  redirect_uri: string;
  scopes: OAuth2Scope[];
  // Nullable because a server that has recorded no grant sends `null`, and the
  // screens this type feeds are rendered against deployments of several ages.
  already_granted: string[] | null;
};

/** GET /profile/dashboard — the tenant-side profile dashboard, same shape as
 * the console's own MyActivity (backend/internal/workspace/profile/dashboard.go). */
export interface ProfileDashboard {
  account: {
    id: string;
    name: string;
    email: string;
    created_at: string;
    // "personal", "organisation", or "none" — see auth.WorkspaceKindNone.
    workspace_kind: string;
  };
  last_login_at: string | null;
  eid_linked: boolean;
  actions_last_7_days: number;
  actions_by_month?: number[]; // the same rows per month, the last six, this month last
  /** The caller's own rows in the current workspace, newest first, at most 20. */
  activity: Array<{
    id: string;
    action: string;
    target_type: string;
    target_id: string;
    details: Record<string, unknown>;
    created_at: string;
  }>;
}

export const coreApi = {
  // `login` is a username or an e-mail address; the server tells them apart
  // (a username carries no "@").
  // An account with a second factor answers with a challenge instead of a
  // session; loginSecondFactor finishes it.
  login: (login: string, password: string) =>
    request<{ expires_at: string; user?: unknown; second_factor_required?: boolean; challenge?: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ login, password }),
    }),

  loginSecondFactor: (challenge: string, code: string) =>
    request<{ expires_at: string; user: unknown }>("/auth/login/second-factor", {
      method: "POST",
      body: JSON.stringify({ challenge, code }),
    }),

  startEID: (callbackUrl = "") =>
    request<{
      session_id: string;
      device_link_url?: string;
      device_link?: string;
      verification_code: string;
      expires_at: string;
      mock?: boolean;
    }>("/auth/eid/start", { method: "POST", body: JSON.stringify({ callbackUrl }) }),
  startEIDByNationalID: (nationalId: string, callbackUrl = "") =>
    request<{ session_id: string; device_link_url?: string; device_link?: string; verification_code: string; expires_at: string }>(
      "/auth/eid/start-id",
      { method: "POST", body: JSON.stringify({ national_id: nationalId, callbackUrl }) },
    ),
  // The poll is a long poll the API holds open for up to 25s, so the caller
  // passes a signal to drop it the moment the citizen cancels or leaves.
  // userChallengeVerifier is what the e-ID app appends to the return address
  // after a same-device approval; only the callback page has one to send.
  // A v3 QR code (qr_refresh on the start answer) is redrawn once a second
  // from here; `link` says the session was started by startLinkEID, whose
  // flow is kept under its own key. 404 = nothing to redraw.
  // The mock e-ID rail's «Dev нэвтрэх» (404 anywhere else): approves the
  // session, which on the mock rail waits for it.
  approveMockEID: (sessionId: string) =>
    request<void>("/auth/eid/mock-approve", { method: "POST", body: JSON.stringify({ session_id: sessionId }) }),
  refreshEIDQR: (sessionId: string, link = false, signal?: AbortSignal) =>
    request<{ device_link_url: string }>("/auth/eid/qr", { method: "POST", body: JSON.stringify({ session_id: sessionId, link }), signal }),
  pollEID: (sessionId: string, signal?: AbortSignal, userChallengeVerifier?: string) =>
    request<{ state: string; expires_at?: string; identity?: unknown }>("/auth/eid/poll", {
      method: "POST",
      body: JSON.stringify(
        userChallengeVerifier ? { session_id: sessionId, user_challenge_verifier: userChallengeVerifier } : { session_id: sessionId },
      ),
      signal,
    }),

  // end_session_url is set only on a deployment that signs people in through
  // an SSO provider. The session here is already gone by the time it is
  // returned; what is left is to send the browser there so the provider ends
  // its own, and returns the person to this deployment afterwards.
  logout: () => request<{ status: string; end_session_url?: string }>("/auth/logout", { method: "POST" }),

  // The caller's own record. There is no id parameter: the session decides
  // whose profile is read, so this cannot be pointed at somebody else.
  profile: () =>
    request<{
      id: string;
      name: string;
      email: string;
      created_at: string;
      is_admin: boolean;
      organisations: Array<{ id: string; name: string; slug: string }>;
      // The person's own workspace, apart from the organisations because it is
      // not one — see backend/internal/workspace/profile/person.go. Absent for
      // somebody who has never needed one.
      home?: { id: string; name: string; slug: string } | null;
      identities: Array<{
        kind: string;
        provider: string;
        subject: string;
        email?: string;
        name?: string;
        surname?: string;
        linked_at: string;
        last_seen_at: string;
        claims?: Record<string, unknown>;
        issuer?: string;
        removable?: boolean;
      }>;
      active_sessions: number;
    }>("/profile"),

  // The tenant-side counterpart of the console's own /cp/profile: the
  // caller's account, their last sign-in, whether e-ID is linked, and their
  // own trail in the workspace they are currently standing in — none of it
  // crossing into another member's rows or another workspace's.
  profileDashboard: () => request<ProfileDashboard>("/profile/dashboard"),

  // The caller's own password, and only the caller's own — the current one is
  // asked for by the server, not just this form; see
  // backend/internal/workspace/profile/password.go.
  // `current` is empty for somebody setting their first password (the profile
  // answers has_password: false); the server asks for it only when there is one.
  changePassword: (current: string, next: string) =>
    request<{ status: string }>("/profile/password", {
      method: "POST",
      body: JSON.stringify({ current, next }),
    }),

  // The caller's own username — backend/internal/workspace/profile/username.go.
  passkeyLoginBegin: () =>
    request<{ ceremony: string; options: { publicKey: Record<string, unknown> } }>("/auth/passkey/begin", { method: "POST", body: "{}" }),
  passkeyLoginFinish: (ceremony: string, credential: Record<string, unknown>) =>
    request<{ expires_at: string; user: unknown }>("/auth/passkey/finish", {
      method: "POST",
      body: JSON.stringify({ ceremony, credential }),
    }),
  passkeys: () =>
    request<{ passkeys: { id: string; name: string; created_at: string; last_used_at: string | null }[] }>("/profile/passkeys"),
  passkeyRegisterBegin: () =>
    request<{ ceremony: string; options: { publicKey: Record<string, unknown> } }>("/profile/passkeys/begin", {
      method: "POST",
      body: "{}",
    }),
  passkeyRegisterFinish: (ceremony: string, name: string, credential: Record<string, unknown>) =>
    request<{ id: string; name: string }>("/profile/passkeys", {
      method: "POST",
      body: JSON.stringify({ ceremony, name, credential }),
    }),
  passkeyDelete: (id: string) => request<void>(`/profile/passkeys/${encodeURIComponent(id)}`, { method: "DELETE" }),

  twoFactorStatus: () => request<{ enabled: boolean; recovery_codes_remaining: number }>("/profile/2fa"),
  twoFactorSetup: () => request<{ secret: string; otpauth_uri: string }>("/profile/2fa/setup", { method: "POST", body: "{}" }),
  twoFactorConfirm: (code: string) =>
    request<{ enabled: boolean; recovery_codes: string[] }>("/profile/2fa/confirm", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),
  twoFactorDisable: (code: string) =>
    request<{ enabled: boolean }>("/profile/2fa/disable", { method: "POST", body: JSON.stringify({ code }) }),

  setUsername: (username: string) =>
    request<{ status: string; username: string }>("/profile/username", {
      method: "POST",
      body: JSON.stringify({ username }),
    }),

  // The caller's own e-mail address — backend/internal/workspace/profile/email.go.
  // `email` is "" while the account still has the address this platform
  // invented for it (`invented`); a change is a code mailed to the new address.
  profileEmail: () =>
    request<{
      email: string;
      invented: boolean;
      verified: boolean;
      pending: PendingEmailChange | null;
      can_change: boolean;
      blocked: "" | "eid_address_link" | "mail_unavailable";
    }>("/profile/email"),
  startEmailChange: (email: string) =>
    request<PendingEmailChange>("/profile/email/start", { method: "POST", body: JSON.stringify({ email }) }),
  confirmEmailChange: (id: string, code: string) =>
    request<{ status: string; email: string }>("/profile/email/confirm", { method: "POST", body: JSON.stringify({ id, code }) }),

  // The caller's own phone number — backend/internal/workspace/profile/phone.go.
  // `verified_at` is set once a code sent to `phone` by SMS came back.
  profilePhone: () =>
    request<{ phone: string; verified_at: string | null; pending: PendingPhone | null; can_send: boolean }>("/profile/phone"),
  startPhone: (phone: string) => request<PendingPhone>("/profile/phone/start", { method: "POST", body: JSON.stringify({ phone }) }),
  confirmPhone: (id: string, code: string) =>
    request<{ phone: string; verified_at: string }>("/profile/phone/confirm", { method: "POST", body: JSON.stringify({ id, code }) }),
  removePhone: () => request<void>("/profile/phone", { method: "DELETE" }),

  // The caller's own record at the e-ID CA, read through the relying-party
  // credential and addressed by the e-ID linked to this account. A record
  // passes through untouched; a CA refusal does not: 502 eid_forbidden says
  // this platform was not granted PKI_READ, 404 eid_not_found that the CA has
  // no record, 404 eid_not_linked that there is no e-ID to ask about.
  eidPerson: <T = unknown>(resource: "summary" | "certificates" | "devices" | "activity" | "children" | "representations", query = "") =>
    request<T>(`/profile/eid/${resource}${query}`),

  // Detach one linked identity. Scoped to the caller for the same reason
  // profile() is: the body names a provider and an account there, never a
  // person. The answer is the list that remains, so the screen never has to
  // guess which buttons should still exist.
  // Нэвтэрсэн данс дээрээ e-ID-ээ холбох. Эхлүүлэх нь ч дансных: нийтийн
  // `/auth/eid/start`-ын QR код «нэвтрэх» гэж уншигддаг тул дансны эзэн
  // түүнийг өөр иргэнд үзүүлж, тэр иргэний зөвшөөрлөөр дансаа түүнд холбож
  // чадаж байв. Энэ эхлэл утсан дээр «e-ID холбох: <данс>» гэж харуулна, мөн
  // дуусгах нь зөвхөн эндээс эхэлсэн session-ийг л хүлээн авна.
  // `callbackUrl` is a phone's same-device return (/auth/eid/callback); the
  // API uses it only under v3 device links.
  startLinkEID: (nationalId?: string, callbackUrl?: string) =>
    request<{
      session_id: string;
      device_link_url?: string;
      device_link?: string;
      qr_refresh?: boolean;
      verification_code: string;
      expires_at?: string;
    }>("/profile/identities/eid/start", { method: "POST", body: JSON.stringify({ national_id: nationalId, callbackUrl }) }),
  // `userChallengeVerifier` is what the e-ID app returned with after a
  // same-device approval; only /auth/eid/callback has it.
  linkEID: (sessionID: string, signal?: AbortSignal, userChallengeVerifier?: string) =>
    request<{ state: string; identities?: unknown[] }>("/profile/identities/eid", {
      method: "POST",
      body: JSON.stringify(
        userChallengeVerifier ? { session_id: sessionID, user_challenge_verifier: userChallengeVerifier } : { session_id: sessionID },
      ),
      signal,
    }),
  unlinkIdentity: (body: { kind: string; issuer?: string; subject: string }) =>
    request<{
      identities: Array<{
        kind: string;
        provider: string;
        subject: string;
        email?: string;
        name?: string;
        surname?: string;
        linked_at: string;
        last_seen_at: string;
        claims?: Record<string, unknown>;
        issuer?: string;
        removable?: boolean;
      }>;
    }>("/profile/identities/unlink", { method: "POST", body: JSON.stringify(body) }),

  // A first sign-in from an external provider, waiting on e-ID. The binding
  // token names it; nobody is signed in yet, so it is the whole authority.
  bindingSession: (binding: string) =>
    request<{
      provider: string;
      email: string;
      name: string;
      consented: boolean;
      claims: Record<string, unknown>;
      eid_claims: string[];
    }>(`/auth/bind/session?b=${encodeURIComponent(binding)}`),

  bindingConsent: (binding: string) =>
    request<{ consented: boolean }>("/auth/bind/consent", {
      method: "POST",
      body: JSON.stringify({ binding }),
    }),

  bindingEIDStart: (binding: string, nationalId?: string, callbackUrl?: string) =>
    request<{
      session_id: string;
      device_link_url?: string;
      device_link?: string;
      qr_refresh?: boolean;
      verification_code: string;
      expires_at?: string;
    }>("/auth/bind/eid/start", { method: "POST", body: JSON.stringify({ binding, national_id: nationalId, callbackUrl }) }),

  bindingEIDPoll: (binding: string, sessionId: string, signal?: AbortSignal, userChallengeVerifier?: string) =>
    request<{ state: string; expires_at?: string; bound?: boolean }>("/auth/bind/eid/poll", {
      method: "POST",
      body: JSON.stringify(
        userChallengeVerifier
          ? { binding, session_id: sessionId, user_challenge_verifier: userChallengeVerifier }
          : { binding, session_id: sessionId },
      ),
      signal,
    }),

  // Who is asking, for the sign-in screen to name while nobody is signed in.
  // Resolved by the server rather than read out of the URL: a name taken from a
  // query parameter is a name anybody can write, which is how a convincing
  // "sign in to <your bank>" screen gets built.
  oauthClientInfo: (clientId: string) =>
    request<{ client_id: string; client_name: string; logo_uri?: string }>(`/oauth2/client-info?client_id=${encodeURIComponent(clientId)}`),

  // How this deployment signs people in. `enabled` false is the ordinary case:
  // the login screen shows its own e-ID and password forms. `enabled` true means
  // identity belongs to `provider_name`, and the screen's job is to hand the
  // browser to `start_url` rather than to ask for anything.
  ssoConfig: () =>
    request<{
      enabled: boolean;
      provider_name?: string;
      start_url?: string;
      callback_host?: string;
      local_login: boolean;
      // Reported available only when it can actually be used: a deployment that
      // federates has closed its own sign-in paths, and Google is one of them.
      google: { enabled: boolean; start_url?: string };
      // Apple, Facebook, X, GitHub — only the ones switched on with their
      // keys set, in the order the screen shows them. Absent from an older API.
      social?: { key: string; name: string; start_url: string }[];
      // "private" means this deployment provisions nobody: somebody who has
      // never been invited cannot get in however they authenticate, so the
      // screen says so instead of letting them find out by failing.
      access_mode?: "public" | "private";
      // The card's two ways in, each a console setting: e-ID (on by default)
      // and a username or e-mail with its password (off by default). Absent
      // from an older API, which offered e-ID only.
      eid_login?: boolean;
      username_login?: boolean;
      passkey_login?: boolean;
      // False until the console opens the site (platform.launched).
      launched?: boolean;
    }>("/auth/sso/config"),

  // permissions carries the effective grant of every role the member holds; it
  // is empty for administrators, who bypass the check.
  getMe: () =>
    request<{
      id: string;
      tenant_id: string;
      tenant_name: string;
      workspace_kind?: string;
      sandbox?: boolean;
      name: string;
      email: string;
      is_admin: boolean;
      permissions?: string[];
      impersonated?: boolean;
      edge_views?: boolean;
      notices?: Array<{ kind: string; title: string; body: string }>;
    }>("/auth/me"),

  // The organisations the signed-in person may act for. A membership in one is
  // the common case, so callers should expect a list of one rather than treat
  // it as an error.
  // What this person asked other organisations for. Empty on a workspace
  // nothing has published into, which is every organisation and a home whose
  // requests have not started yet — see backend/db/migrations/00086.
  // Who provides a service, deployment-wide. Read by anybody signed in: it is
  // what organisations chose to say in public, and finding one is the point.
  searchDirectory: (code: string) =>
    request<{
      providers: Array<{ slug: string; name: string; code: string; title: string }>;
    }>(`/me/directory?code=${encodeURIComponent(code)}`),
  // The registered organisations by name or address, to ask to join.
  searchOrganisations: (q: string) =>
    request<{ organisations: Array<{ slug: string; name: string }> }>(`/me/directory/organisations?q=${encodeURIComponent(q)}`),
  // Asking an organisation to let you in, by the slug in its address.
  //
  // What the reply is depends on the organisation: one that answers requests
  // gives back a place in its queue and the outcome arrives later through
  // getMyItems; an open one has already admitted the person, which `joined`
  // says and which the screen has to act on — the workspace list gained an
  // entry a moment ago.
  askToJoin: (slug: string, message: string, answers?: Record<string, string>) =>
    request<{ ok: boolean; joined: boolean; workspace_id: string; workspace_name: string }>("/me/join-requests", {
      method: "POST",
      body: JSON.stringify({ slug, message, answers }),
    }),
  // Байгууллагаа өөрөө нээх: e-ID-ийн төлөөллүүд ба нээх үйлдэл.
  getMyRepresentations: () =>
    request<{
      representations: Array<{
        register: string;
        name: string;
        role: string;
        right_type: string;
        valid_from?: string;
        valid_to?: string;
        can_found: boolean;
        registered: boolean;
        workspace_id?: string;
      }>;
    }>("/me/representations"),
  foundedOrganisations: () =>
    request<{
      organisations: Array<{ id: string; name: string; slug: string; deletion_scheduled_at: string | null; restorable: boolean }>;
    }>("/me/organisations/founded"),
  deleteFoundedOrganisation: (id: string) =>
    request<{ deletion_scheduled_at: string }>(`/me/organisations/${encodeURIComponent(id)}/deletion`, { method: "POST" }),
  restoreFoundedOrganisation: (id: string) =>
    request<{ restored: boolean }>(`/me/organisations/${encodeURIComponent(id)}/deletion`, { method: "DELETE" }),
  deleteMyAccount: () => request<{ deletion_scheduled_at: string }>("/me/deletion", { method: "POST" }),
  // The person's one sandbox organisation (backend/internal/workspace/person/sandbox.go):
  // a test workspace that needs no legal entity. GET answers 204, which is null here,
  // until it is opened; POST opens it (201) or answers the one they have (200).
  mySandbox: () => request<MySandbox | undefined>("/me/sandbox").then((sb) => sb ?? null),
  openSandbox: (name?: string) => request<MySandbox>("/me/sandbox", { method: "POST", body: JSON.stringify(name ? { name } : {}) }),
  foundOrganisation: (register: string, slug: string) =>
    request<{ workspace_id: string; workspace_name: string }>("/me/organisations", {
      method: "POST",
      body: JSON.stringify({ register, slug }),
    }),
  getMyItems: () =>
    request<{
      items: Array<{
        id: string;
        source_app: string;
        source_ref: string;
        provider: string;
        code: string;
        status: string;
        answer: string;
        /** The app's page for this request (backend nexus.PersonItem.Screen). */
        screen?: string;
        opened_at: string;
        updated_at: string;
      }>;
    }>("/me/items"),
  // What modules told this person (the header's bell), already in the
  // Accept-Language this client sends. `before` is the last id of a page; `ownOnly`, what the
  // session's organisation sent and nothing else (an organisation's «Мэдэгдэл»).
  getMyNotifications: (before = "", ownOnly = false) =>
    request<{ items: MyNotification[]; next_cursor?: string }>(
      `/me/notifications?${new URLSearchParams({ ...(before ? { before } : {}), ...(ownOnly ? { from: "workspace" } : {}) })}`,
    ),
  getMyUnreadCount: () => request<{ unread: number }>("/me/notifications/unread-count"),
  // The API's own /health, beside /api/v1 rather than under it: `version` is
  // this product's own (a distribution's, host.Options.Version) — the v2
  // shell's footer — and `platform_version` the core's. Null when it is not reachable
  // from the browser, which a deployment's proxy may well decide.
  platformHealth: () =>
    request<{ version?: string; platform_version?: string; status?: string }>("/health", {
      base: apiBase().replace(/\/api\/v1\/?$/, ""),
      credentials: "omit",
    }).catch(() => null),
  // An organisation's own «Хүсэлт» (backend access/org_requests.go): what citizens asked of it, what it asked of them.
  getOrgRequests: (box: "inbox" | "outbox") =>
    request<{
      requests: Array<{
        id: string;
        app: string;
        title: string;
        code?: string;
        ref?: string;
        /** The app's page for the request, and its simple-decision API (nexus.PersonItem.Screen, Decide). */
        screen?: string;
        decide?: string;
        link?: string;
        status: string;
        answer?: string;
        party: string;
        party_email: string;
        at: string;
      }>;
    }>(`/admin/access/requests/${box}`),
  markNotificationRead: (id: string) => request<void>(`/me/notifications/${encodeURIComponent(id)}/read`, { method: "POST" }),
  markAllNotificationsRead: () => request<void>("/me/notifications/read-all", { method: "POST" }),
  // Which kinds also come by e-mail — backend/internal/person/notify.go EmailKinds.
  notificationEmailKinds: () => request<{ kinds: NotificationEmailKind[] }>("/me/notifications/email-kinds"),
  setNotificationEmail: (kind: string, on: boolean) =>
    request<void>(`/me/notifications/email-mutes/${encodeURIComponent(kind)}`, { method: on ? "DELETE" : "PUT" }),
  getTenants: () =>
    request<{
      current: string;
      tenants: Array<{ id: string; name: string; slug: string; kind?: string; sandbox?: boolean }>;
      // Which of them this session is reading across. Always contains current.
      active: string[];
    }>("/auth/tenants"),

  // Read across several organisations at once, the way Odoo's allowed companies
  // work. New rows still go to the one being acted in — that is decided by the
  // row-level policies, not here.
  setActiveTenants: (tenantIds: string[]) =>
    request<{ active: string[] }>("/auth/tenants/active", {
      method: "POST",
      body: JSON.stringify({ tenant_ids: tenantIds }),
    }),

  // Moves the session to another of them. The server rotates the token and
  // re-sets the cookie, so everything fetched before this call belongs to the
  // tenant just left — the caller reloads rather than patching state.
  switchTenant: (tenantId: string) =>
    request<{ tenant_id: string; switched: boolean; expires_at?: string }>("/auth/switch-tenant", {
      method: "POST",
      body: JSON.stringify({ tenant_id: tenantId }),
    }),

  getMenus: () =>
    request<
      Array<{
        id: string;
        app_id?: string;
        app_name?: string;
        parent_id?: string;
        label: string;
        path?: string;
        external_url?: string;
        icon: string;
        order: number;
        app_icon?: string;
        /** One of the platform's places: "inbox", "outbox", "settings" or "services" (backend MenuDefinition.Place). */
        place?: string;
        /** A line under the label where the entry is a card: a service. */
        description?: string;
      }>
    >("/menus"),
  // The kinds of request the caller's installed apps take (a menu entry with
  // `request`, backend MenuDefinition.Request): where each one's form is.
  getRequestKinds: () =>
    request<
      Array<{
        id: string;
        app_id?: string;
        app_name?: string;
        label: string;
        path?: string;
        external_url?: string;
        icon: string;
        order: number;
      }>
    >("/menus/requests"),

  // Odoo-style tenant access control
  getAccessOverview: () =>
    request<{
      roles: Array<{
        id: string;
        code: string;
        name: string;
        description: string;
        active: boolean;
        system: boolean;
        permissions: string[];
      }>;
      permissions: Array<{ code: string; name: string; description: string; app: string }>;
      members: Array<{ membership_id: string; user_id: string; name: string; email: string; is_admin: boolean; roles: string[] }>;
    }>("/admin/access/overview"),
  // People waiting at this organisation's door, and the answer. Administrator
  // only, like the rest of /admin/access: accepting one grants access.
  getJoinRequests: () =>
    request<{
      requests: Array<{
        id: string;
        user_id: string;
        name: string;
        email: string;
        message: string;
        status: string;
        created_at: string;
        // Answers to the organisation's join form, labelled in its order.
        answers?: Array<{ label: string; value: string }>;
      }>;
    }>("/admin/access/join-requests"),
  decideJoinRequest: (id: string, accept: boolean) =>
    request<{ ok: boolean }>(`/admin/access/join-requests/${id}`, {
      method: "POST",
      body: JSON.stringify({ accept }),
    }),
  createRole: (data: { code: string; name: string; description: string }) =>
    request<{ id: string }>("/admin/access/roles", { method: "POST", body: JSON.stringify(data) }),
  updateRole: (id: string, data: { name: string; description: string; active: boolean }) =>
    request(`/admin/access/roles/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteRole: (id: string) => request<void>(`/admin/access/roles/${id}`, { method: "DELETE" }),
  setRolePermissions: (id: string, permissions: string[]) =>
    request(`/admin/access/roles/${id}/permissions`, { method: "PUT", body: JSON.stringify({ permissions }) }),
  setMembershipRoles: (id: string, roles: string[]) =>
    request(`/admin/access/memberships/${id}/roles`, { method: "PUT", body: JSON.stringify({ roles }) }),
  registerPushToken: (provider: "APNS" | "FCM", token: string, appId: string) =>
    request<void>("/push-tokens", { method: "POST", body: JSON.stringify({ provider, token, app_id: appId }) }),
  getOrganisation: () =>
    request<{
      tenant_id: string;
      slug: string;
      name: string;
      legal_name: string;
      registration_number: string;
      tax_number: string;
      country_code: string;
      province: string;
      district: string;
      khoroo: string;
      address_line: string;
      postal_code: string;
      phone: string;
      email: string;
      website: string;
      logo_url: string;
      timezone: string;
      locale: string;
      currency: string;
      // The organisation this one is a subsidiary of. A branch or an office is
      // a department; this is another legal entity, and so another tenant.
      parent_tenant_id?: string;
      parent_name?: string;
      // How somebody who is not a member gets in: "on_request", "open" or "closed" (nobody asks).
      // Migration 00104.
      join_policy?: string;
      // What the organisation's join door asks beside e-ID. Migration 00153.
      join_fields?: JoinField[];
    }>("/tenant/profile"),

  // The organisation's front page (the Organisation profile app's dashboard): counts and
  // six months of actions for any member, the organisation-wide audit trail for an administrator.
  getOrganisationDashboard: () =>
    request<{
      members: number;
      apps: number;
      actions_last_7_days: number;
      actions_by_month: number[]; // oldest first, this month last
      can_read_activity: boolean;
      activity: Array<{
        id: string;
        action: string;
        target_type: string;
        target_id: string;
        details: Record<string, unknown> | null;
        created_at: string;
        user: string;
      }>;
    }>("/tenant/profile/dashboard"),

  // Partial by design: a form that sends the fields it changed must not blank
  // the ones it did not mention.
  updateOrganisation: (patch: Record<string, string>) => request("/tenant/profile", { method: "PUT", body: JSON.stringify(patch) }),
  // The door on its own: how people get in, and the form — a list, which the
  // string patch above cannot carry.
  updateJoinForm: (fields: JoinField[], joinPolicy: string) =>
    request("/tenant/profile", { method: "PUT", body: JSON.stringify({ join_fields: fields, join_policy: joinPolicy }) }),
  // An organisation's door (/join/<slug>), readable before anybody signs in.
  getJoinDoor: (slug: string) => request<JoinDoor>(`/join/${encodeURIComponent(slug)}`),

  /**
   * Refresh the organisation's legal identity from the Gerege Core register.
   *
   * Returns the profile as it stands afterwards, so the screen redraws from
   * the server's answer rather than from what it hoped the register said.
   */
  syncOrganisationFromCore: () => request("/tenant/profile/sync-core", { method: "POST" }),

  getPreferences: () =>
    request<{
      name: string;
      email: string;
      phone: string;
      locale: string;
      timezone: string;
      organisation_locale: string;
      organisation_timezone: string;
    }>("/profile/preferences"),

  updatePreferences: (patch: { name?: string; phone?: string; locale?: string; timezone?: string }) =>
    request("/profile/preferences", { method: "PUT", body: JSON.stringify(patch) }),

  // Contacts App

  // Ask the service for a link. App modules call the Go service directly; this
  // is for the product's own screens.
  sendEmailVerification: (data: { email: string; redirect_url?: string; purpose?: string }) =>
    request<EmailVerification>("/verify/send", { method: "POST", body: JSON.stringify(data) }),

  // SSO clients — the OAuth2 / OIDC applications registered against this
  // platform's own provider.
  //
  // client_secret comes back only from create and rotate-secret; every other
  // read omits it, because the server keeps a digest and cannot reproduce it.
  getConsentPrompt: (query: string) => request<ConsentPrompt>(`/oauth2/consent?${query}`),
  decideConsent: (query: string, approved: boolean) => {
    const form = new URLSearchParams(query);
    form.set("approved", String(approved));
    return request<{ redirect_to: string }>("/oauth2/consent", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });
  },
};
