import type { NextConfig } from "next";

/**
 * What the build is told beyond its defaults.
 *
 * There was no config file for a long time, and two of the defaults were
 * wrong for a platform that signs documents: `X-Powered-By: Next.js` on every
 * response, and a runner image that carried the whole node_modules tree
 * because nothing told the build to trace what the server actually needs.
 *
 * The Content-Security-Policy is not here. It needs a nonce that changes per
 * request, and `headers()` in this file is evaluated once at build time; the
 * policy lives in proxy.ts, which runs per request and hands the nonce to the
 * layout for the one inline script it owns.
 */
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Development only. Bottom-left, its default, sat on the sidebar's collapse
  // button (Хураах) in every console frame.
  // Top-right: Work keeps the bottom corners (the way back to the dashboard, the person's menu).
  devIndicators: { position: "bottom-right" },
  // `.next/standalone` — the server plus the traced subset of node_modules it
  // imports. The Dockerfile copies that instead of running a second `npm ci`.
  output: "standalone",
  // The docs app reads the pages scripts/generate-docs.mjs staged; a path
  // built at run time is not something the tracer can follow, so it is named.
  outputFileTracingIncludes: { "/docs/**": ["./content/docs/**"] },
  // A module's own pages (/r/, docs/SHELL_CONTRACT.md) are framed same-origin.
  // In production nginx sends /r/ and /api/ to the API on the shell's own
  // origin; in development the API is another port (NEXT_PUBLIC_API_URL), so
  // the dev server forwards both — /api/ for the calls a framed page makes —
  // after its own routes, to keep the frame on this origin.
  // The person's home moved from /me to /my (1.45.0) and on to /account (1.80.0), and the distributions'
  // person pages with it. Every old /me address is redirected here, before
  // anything renders, so a bookmark or an app link is a plain HTTP redirect
  // (query kept) and a signed-out reader lands on the sign-in page.
  async redirects() {
    return [
      // The docs site's decks moved from /docs/slides to /docs/presentations (2026-11-19).
      { source: "/docs/slides", destination: "/docs/presentations", permanent: true },
      { source: "/docs/slides/:path*", destination: "/docs/presentations/:path*", permanent: true },
      // developer.*'s sections became three goals in three panels (2026-12-01, docs/FRONTEND_MODERN.md row 7): the
      // OAuth2 client screens are «{brand}-аар нэвтрүүлэх», the CA application «e-ID-г шууд ашиглах», the inbox,
      // workspace and account the bar's bell and popup.
      { source: "/dev/start", destination: "/dev/build", permanent: false },
      { source: "/dev/oidc", destination: "/dev/docs", permanent: false },
      { source: "/dev/apps/keys", destination: "/dev/login?platform=server", permanent: false },
      { source: "/dev/apps", destination: "/dev/login", permanent: false },
      { source: "/dev/apps/:path*", destination: "/dev/login", permanent: false },
      { source: "/dev/ca", destination: "/dev/eid", permanent: false },
      { source: "/dev/:page(inbox|workspace|account)", destination: "/dev", permanent: false },
      // A person has no App Store (an organisation's is /apps): its old address goes home.
      { source: "/:portal(account|me)/apps", destination: "/account/dashboard", permanent: false },
      // «Аюулгүй байдал» (sign-in methods, passkeys, mail, leaving) and its phone and e-mail pages are gone (2026-11-12).
      { source: "/:portal(account|me)/settings", destination: "/account/profile", permanent: false },
      { source: "/:portal(account|me)/settings/:part(phone|email)", destination: "/account/profile", permanent: false },
      // «Баталгаажуулалт» is «Миний мэдээлэл»'s now: the phone and e-mail rows are proven there (2026-11-22).
      { source: "/:portal(account|me)/settings/verify", destination: "/account/profile?edit=person.phone", permanent: false },
      // «AI-аас ирсэн» is a tab of «Мессеж» now; one item still opens at /me/received/<id>.
      { source: "/:portal(account|me)/received", destination: "/account/messages/received", permanent: false },
      // «Үйл явдал» became «Мессеж»'s tabs; its «Ирсэн», «Илгээсэн» tabs are «Мессеж» › «Хүсэлт» now (2026-11-14).
      { source: "/:portal(account|me)/requests", destination: "/account/messages?f=requests", permanent: false },
      { source: "/:portal(account|me)/requests/outbox", destination: "/account/messages?f=requests", permanent: false },
      { source: "/:portal(account|me)/requests/:tab(notifications|received)", destination: "/account/messages/:tab", permanent: false },
      { source: "/:portal(account|me)/messages/:box(inbox|outbox)", destination: "/account/messages?f=requests", permanent: false },
      // A person's «API ба Webhook» is gone (2026-11-14); an organisation's stays (/settings/api).
      { source: "/:portal(account|me)/settings/api", destination: "/account/settings/integrations", permanent: false },
      // The organisation's side of the board is gone: its screens are the shell's (docs/PORTALS.md, step 3, 2026-11-20).
      // «Миний тайлан» opens in «Тайлан ба мониторинг»'s popup (portals/me/home/reports-me).
      { source: "/account/report", destination: "/account/overview?r=mine", permanent: false },
      // «Файлын сан» is the lower half of «Холболт ба файл» (features/integrations/connections).
      { source: "/account/settings/storage", destination: "/account/settings/integrations", permanent: false },
      { source: "/org/:org/settings/storage", destination: "/org/:org/settings/integrations", permanent: false },
      { source: "/board/org", destination: "/org/dashboard", permanent: false },
      { source: "/board/org/settings/:part(profile|details)?", destination: "/org/settings/general", permanent: false },
      { source: "/board/org/settings/door", destination: "/org/settings/join", permanent: false },
      { source: "/board/org/settings/access", destination: "/org/settings/access", permanent: false },
      { source: "/board/org/settings/billing", destination: "/org/settings/plan", permanent: false },
      { source: "/board/org/settings/:part(storage|integrations)", destination: "/org/settings/storage", permanent: false },
      { source: "/board/org/settings/api", destination: "/org/settings/api", permanent: false },
      { source: "/board/org/:path*", destination: "/org/dashboard", permanent: false },
      // «Харилцагчид» is a filter of «Мессеж» (2026-11-14); a notification's ?w= goes along.
      { source: "/:portal(account|me)/partners", destination: "/account/messages?f=partners", permanent: false },
      // The board's own screens were the person's twice over: each is one screen under /me now (2026-11-21).
      { source: "/board/services", destination: "/account/services", permanent: false },
      { source: "/board/services/sign", destination: "/account/services/sign", permanent: false },
      { source: "/board/report", destination: "/account/report", permanent: false },
      { source: "/board/notifications", destination: "/account/messages/notifications", permanent: false },
      {
        source: "/board/settings/:part(storage|verify|install|security|appearance|organisations)",
        destination: "/account/settings/:part",
        permanent: false,
      },
      { source: "/board/settings/integrations", destination: "/account/settings/integrations", permanent: false },
      { source: "/board/settings/:path*", destination: "/account/profile", permanent: false },
      // The person's home is one screen (/me/dashboard) in the board's frame; the board had a home of its own (2026-11-20).
      { source: "/board", destination: "/account/dashboard", permanent: false },
      { source: "/board/:path*", destination: "/account/dashboard", permanent: false },
      { source: "/my", destination: "/account", permanent: false },
      { source: "/my/:path*", destination: "/account/:path*", permanent: false },
      // The old landing's pages, and the three public pages that became sections of
      // /about (2026-11): each lands on its section in one step, not through another.
      { source: "/platform", destination: "/about#subsystems", permanent: false },
      { source: "/trust", destination: "/about#security", permanent: false },
      { source: "/subsystems", destination: "/about#subsystems", permanent: false },
      { source: "/identity", destination: "/about#identity", permanent: false },
      { source: "/security", destination: "/about#security", permanent: false },
      // Ирсэн and Илгээсэн are «Хүсэлт»'s tabs (app/(account)/account/requests).
      { source: "/:portal(account|me)/inbox", destination: "/account/requests", permanent: false },
      { source: "/:portal(account|me)/outbox", destination: "/account/requests/outbox", permanent: false },
      // Everything the person owns is under /account (/my from 1.55.0, /account from 1.60, /me in
      // 1.176, /account again since — docs/PORTALS.md): their look, e-ID and module pages. The old addresses keep working.
      { source: "/settings/appearance", destination: "/account/settings/appearance", permanent: false },
      // The organisation's «Тохиргоо» is its two tabs; the menu names the screen, the first tab answers.
      { source: "/settings", destination: "/org/settings/general", permanent: false },
      { source: "/org/settings", destination: "/org/settings/general", permanent: false },
      // The console's Платформ is one page of sections now; each old screen lands on its own.
      { source: "/cp/config/signin", destination: "/cp/config#signin", permanent: false },
      { source: "/cp/config/ai", destination: "/cp/config#ai", permanent: false },
      { source: "/cp/config/monitoring", destination: "/cp/config#monitoring", permanent: false },
      { source: "/cp/config/integrations", destination: "/cp/config#integrations", permanent: false },
      { source: "/cp/assistant", destination: "/cp/config#assistant", permanent: false },
      // The console is three places (portals/admin/console/places, 2026-12-01): what waits and what is wrong is
      // «Анхаарах» (/cp, a row each), usage is a sentence of the organisation, the account the face's popup.
      { source: "/cp/inbox", destination: "/cp", permanent: false },
      { source: "/cp/start", destination: "/cp?at=start", permanent: false },
      { source: "/cp/ops", destination: "/cp?at=api", permanent: false },
      { source: "/cp/ops/alerts", destination: "/cp", permanent: false },
      { source: "/cp/ops/:part(jobs|schedules)", destination: "/cp?at=jobs", permanent: false },
      { source: "/cp/ops/backups", destination: "/cp?at=backups", permanent: false },
      { source: "/cp/ops/usage", destination: "/cp/tenants", permanent: false },
      { source: "/cp/tenants/:id/usage", destination: "/cp/tenants/:id", permanent: false },
      { source: "/cp/profile/:path*", destination: "/cp?me=1", permanent: false },
      { source: "/cp/config/account", destination: "/cp?me=1", permanent: false },
      { source: "/cp/operators", has: [{ type: "query", key: "tab", value: "audit" }], destination: "/cp/audit", permanent: false },
      { source: "/module/eid", destination: "/account/eid", permanent: false },
      { source: "/module/eid/:path*", destination: "/account/eid/:path*", permanent: false },
      { source: "/module/frame/me/:path*", destination: "/account/frame/:path*", permanent: false },
      // A package's screens are /app/<slug>/… (1.57.1); the query comes along.
      { source: "/module/app/:path*", destination: "/apps/:path*", permanent: false },
      // App screens are /apps/<app>/… (1.81.0): compiled modules' /module/…
      // and packages' /app/<slug>/… share one prefix, beside the App Store at
      // /apps. These come after the /module/… entries above, which go elsewhere.
      { source: "/module", destination: "/apps", permanent: false },
      { source: "/module/:path*", destination: "/apps/:path*", permanent: false },
      { source: "/app/:path*", destination: "/apps/:path*", permanent: false },
      // Three apps' landing pages stood at the root; they are their apps' /apps/<app> now.
      { source: "/kiosk-admin", destination: "/apps/kiosk", permanent: false },
      { source: "/kiosk-directory", destination: "/apps/kiosk-directory", permanent: false },
      { source: "/sso-clients", destination: "/apps/sso-clients", permanent: false },
      // Pages that were only a redirect, gathered here (2026-10-29) so app/ holds
      // screens: the old account page and the platform's own "after signing
      // in" fallback, the organisation's profile, e-signing.
      { source: "/profile", destination: "/account/dashboard", permanent: false },
      { source: "/profile/eid", destination: "/account/eid", permanent: false },
      { source: "/organisation", destination: "/org/dashboard", permanent: false },
      { source: "/org", destination: "/org/dashboard", permanent: false },
      { source: "/esign", destination: "/signing", permanent: false },
      // The three portals' addresses (docs/PORTALS.md, step 5, 2026-11-20): a person's screens under /account
      // (/me from 1.176 until 2026-11-21), an organisation's under /org. Last, so each older move above lands in one step; a mail, a notification or
      // an installed app's older build that names the old address still arrives.
      { source: "/me", destination: "/account", permanent: false },
      { source: "/me/:path*", destination: "/account/:path*", permanent: false },
      { source: "/organisation/:path*", destination: "/org/:path*", permanent: false },
      { source: "/settings/:path*", destination: "/org/settings/:path*", permanent: false },
      { source: "/reports", destination: "/org/reports", permanent: false },
      { source: "/reports/:path*", destination: "/org/reports/:path*", permanent: false },
    ];
  },
  async rewrites() {
    // An organisation's screen named without its id (/org/settings/access: an older link, a redirect above)
    // is the session's organisation's: drawn under ANY_ORG ("_"), whose layout puts the id in the address
    // (src/shared/org-path.ts — ORG_SECTIONS there are the three words here).
    const orgWithoutId = [
      { source: "/org/:section(dashboard|settings|reports|messages|services)", destination: "/org/_/:section" },
      { source: "/org/:section(dashboard|settings|reports|messages|services)/:rest*", destination: "/org/_/:section/:rest*" },
    ];
    // API_INTERNAL_URL too, so a line subdomain (kiosk.localhost) can call /api
    // same-origin in development, as nginx gives it in production.
    const api = process.env.NODE_ENV === "development" ? apiOrigin(process.env.NEXT_PUBLIC_API_URL || process.env.API_INTERNAL_URL) : null;
    return {
      beforeFiles: orgWithoutId,
      afterFiles: [],
      fallback: api
        ? [
            { source: "/r/:path*", destination: `${api}/r/:path*` },
            { source: "/api/:path*", destination: `${api}/api/:path*` },
          ]
        : [],
    };
  },
};

function apiOrigin(value: string | undefined): string | null {
  try {
    return value ? new URL(value).origin : null;
  } catch {
    return null;
  }
}

export default nextConfig;
