/**
 * Which addresses the workspace shell may draw without a session.
 *
 * The shell asks `/api/v1/me` on mount for everything else, and sends whoever
 * gets a 401 to `/login`. That is right for a screen behind the door and wrong
 * for the door itself — and the difference is decided here, by address, before
 * any request is made.
 *
 * It lives in its own module rather than inside src/shell/layout.tsx because
 * the rule is a fact about this deployment's addresses, not about how the shell
 * is drawn: a test can ask it what it thinks without rendering a page, which is
 * the check that was missing when /login/bind was added.
 */

/**
 * Routes that render without the ERP chrome. /oauth/consent is signed-in but
 * belongs here too: it is an identity handoff to another product, and framing
 * it in this one's navigation invites the user to wander off mid-flow.
 *
 * /opening is the site the console has not launched yet — set up or not —
 * where nobody can sign in. (The first-run wizard is the console's.)
 *
 * /impersonate is where an operator's handover becomes a session. The person
 * arriving has none yet — spending the token is what gives them one — so the
 * shell must not send them to /login while the page is still spending it.
 */
/** The public site's pages besides "/" (src/features/site). */
export const SITE_PATHS = [
  "/about",
  "/subsystems",
  "/identity",
  "/security",
  "/applications",
  "/console",
  "/architecture",
  "/developers",
  "/privacy",
  "/terms",
  "/data-deletion",
];

// /assistants: the AI assistants' MCP page (MCP_HOST "/", features/received/mcp-landing), open to all.
export const PUBLIC_ROUTES = [
  "/",
  "/login",
  "/opening",
  "/auth/eid/callback",
  "/oauth/consent",
  "/kiosk",
  "/impersonate",
  "/embed",
  "/assistants",
];

/**
 * isPublicPath decides whether the shell may render a route without asking who
 * is looking at it.
 *
 * The sign-in area is matched by prefix, not by name. `/login` is not one
 * screen: a first sign-in from Google lands on `/login/bind` to be verified
 * once with e-ID, and an invitation or a password reset lands on
 * `/login/set-password`. Both are, by definition, for somebody who is not
 * signed in — and both were private under an exact-match rule, so the shell
 * asked /me, took the 401 and pushed them back to `/login`. From the outside
 * that is a Google button that does nothing and an invitation link that leads
 * to a sign-in screen; the reason was never on the screen, because nothing had
 * failed. Every screen under /login is the door, so the door is the prefix.
 *
 * Шугамын нүүр дэлгэц нэвтрэлт шаардахгүй. Тэр нь ажлын мужид web-ийн нэвтрэх
 * дэлгэц гарч ирэхийг ОРЛОХЫН тулд байгаа тул session байхгүй үед ч зогсох
 * ёстой — эс бөгөөс дахин /login руу түлхэж, шийдэх гэсэн асуудлаа өөрөө
 * үүсгэнэ.
 *
 * `/cp` is chromeless for a different reason from the rest: it is not public at
 * all, it is the operator console, and it authenticates with its own session
 * against its own API. Left out of this list it would have been given the
 * tenant shell — which asks /api/v1/me on mount, gets a 401 because an operator
 * holds no tenant session, and redirects the console to the platform's login
 * screen before it can draw its own.
 *
 * `/dev` is chromeless for the same reason as `/cp`: the developer site draws
 * its own frame (src/features/dev/DeveloperConsole) and reads its own session
 * inside it. Left out, the tenant shell wrapped that frame in a second rail,
 * panel and header — two shells nested on one screen, each with its own
 * search box and avatar menu — because the shell only knew to stand aside for
 * the operator console.
 *
 * The public site's pages (SITE_PATHS) are as public as its front page. Left out, the shell asked
 * /api/v1/me for a visitor who has no session, took the 401 and redirected the
 * front door's own menu to a sign-in screen.
 */
export function isPublicPath(path: string): boolean {
  return (
    PUBLIC_ROUTES.includes(path) ||
    path.startsWith("/login/") ||
    SITE_PATHS.includes(path) ||
    path.startsWith("/edge/") ||
    // An organisation's door (its QR): who it is and what it asks, before
    // the person signs in to answer (app/join/[slug]).
    path.startsWith("/join/") ||
    // A «Work» page its person shared by link (app/(public)/p/[token]).
    path.startsWith("/p/") ||
    path === "/cp" ||
    path.startsWith("/cp/") ||
    path === "/dev" ||
    path.startsWith("/dev/") ||
    // The monitoring app (app/monitoring) is the console's frame with the
    // console's session, on a host of its own — chromeless for the same reason.
    path === "/monitoring" ||
    path.startsWith("/monitoring/") ||
    // The data warehouse (app/dwh, reports.*), likewise.
    path === "/dwh" ||
    path.startsWith("/dwh/") ||
    // The backups app (app/backups, backups.*), likewise.
    path === "/backups" ||
    path.startsWith("/backups/") ||
    // The docs app (app/docs, docs.*) draws its own frame and is open to all.
    path === "/docs" ||
    path.startsWith("/docs/")
  );
}
