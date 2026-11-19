/**
 * Decide what the frontend may serve on the control-plane hostname.
 *
 * Kept as a small, dependency-free module so the request boundary can be
 * exercised by Node without booting Next. The API path is admitted for local
 * development; production nginx sends it to the backend before Next sees it.
 *
 * @param {string | null | undefined} requestHost
 * @param {string | null | undefined} configuredHost
 * @param {string} pathname
 * @returns {"other-host" | "elsewhere" | "rewrite" | "redirect" | "allow" | "not-found"}
 */
export function controlPlaneHostDecision(requestHost, configuredHost, pathname) {
  const expected = normaliseHost(configuredHost);
  if (!expected) return "other-host";
  if (normaliseHost(requestHost) !== expected) {
    // The console moved to its own host; an old /cp link or bookmark on any
    // other host is sent there instead of meeting the layout's 404. Only the
    // pages move: the console API stays refused off its host (HostGate).
    return isConsolePage(pathname) ? "elsewhere" : "other-host";
  }

  // A clean address: "/" is the console, served from /cp; a bare /cp goes back to "/".
  if (pathname === "/") return "rewrite";
  if (pathname === "/cp") return "redirect";
  if (ownsControlPlanePath(pathname)) return "allow";
  return "not-found";
}

/**
 * The same address on the console's own host, for an "elsewhere" decision:
 * path and query kept, https and no port — except on a development host
 * (localhost, *.localhost), which keeps the request's scheme and port.
 *
 * @param {string} requestUrl
 * @param {string | null | undefined} configuredHost
 * @returns {URL}
 */
export function consoleAddress(requestUrl, configuredHost) {
  const target = new URL(requestUrl);
  const host = normaliseHost(configuredHost);
  target.hostname = host;
  if (host !== "localhost" && !host.endsWith(".localhost")) {
    target.protocol = "https:";
    target.port = "";
  }
  return target;
}

/** @param {string} pathname */
function isConsolePage(pathname) {
  return pathname === "/cp" || pathname.startsWith("/cp/");
}

/** @param {string} pathname */
function ownsControlPlanePath(pathname) {
  return isConsolePage(pathname) || pathname === "/api/platform/v1" || pathname.startsWith("/api/platform/v1/");
}

/**
 * A host without its port ("nexus.localhost:3000" → "nexus.localhost"); the
 * colons inside an IPv6 literal are not a port.
 *
 * @param {string} host
 * @returns {string}
 */
export function stripPort(host) {
  const colon = host.lastIndexOf(":");
  return colon > -1 && !host.slice(colon).includes("]") ? host.slice(0, colon) : host;
}

/** @param {string | null | undefined} raw */
function normaliseHost(raw) {
  let host = String(raw || "")
    .trim()
    .toLowerCase();
  const colon = host.lastIndexOf(":");
  if (colon > -1 && !host.slice(colon).includes("]")) host = host.slice(0, colon);
  return host.replace(/\.$/, "");
}

/**
 * The developer site's host, decided the same way. developer.gerege.mn owns
 * /dev and, because its session is the platform's own (an e-ID sign-in whose
 * cookie is host-only), the login page, the API, the authorization server's
 * endpoints and the brand assets. Everything else on that host is a 404.
 */
export function developerHostDecision(requestHost, configuredHost, pathname) {
  const expected = normaliseHost(configuredHost);
  if (!expected) return "other-host";
  if (normaliseHost(requestHost) !== expected) {
    // /dev exists on one host only. The layout says the same with notFound(),
    // but a layout's 404 can leave after the response has begun streaming and
    // arrive as a 200 carrying a not-found page; middleware answers first.
    return pathname === "/dev" || pathname.startsWith("/dev/") ? "foreign" : "other-host";
  }

  // A clean address, as the console's: "/" served from /dev, a bare /dev back to "/".
  if (pathname === "/") return "rewrite";
  if (pathname === "/dev") return "redirect";
  if (ownsDeveloperPath(pathname)) return "allow";
  return "not-found";
}

// /auth/eid/callback: the e-ID return, sent on here from the registered page.
const DEVELOPER_PREFIXES = ["/dev", "/login", "/auth/eid/callback", "/api", "/oauth2", "/.well-known", "/brand"];

function ownsDeveloperPath(pathname) {
  return DEVELOPER_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"));
}

/**
 * The host of an app drawn in the console's frame with the console's session —
 * the monitoring app (MONITOR_HOST, monitoring.*, /monitoring) and the data warehouse
 * (REPORTS_HOST, reports.*, /dwh) and the backups app (BACKUPS_HOST, backups.*,
 * /backups). It owns its page prefix and the brand
 * assets; its data and its sign-in are the console's own API on the console's
 * host (see monitorAPIBase), so it serves no API of its own. The prefix
 * elsewhere, and anything else here, is a 404.
 *
 * Its address stays clean: "/" is the app's front page, served from the
 * prefix without changing the address ("rewrite"), and the bare prefix is
 * sent back to "/" ("redirect") so the page has one address.
 *
 * @param {string | null | undefined} requestHost
 * @param {string | null | undefined} configuredHost
 * @param {string} pathname
 * @param {string} prefix
 * @returns {"other-host" | "foreign" | "rewrite" | "redirect" | "allow" | "not-found"}
 */
export function consoleAppHostDecision(requestHost, configuredHost, pathname, prefix) {
  const expected = normaliseHost(configuredHost);
  const page = pathname === prefix || pathname.startsWith(prefix + "/");
  if (!expected) return "other-host";
  if (normaliseHost(requestHost) !== expected) return page ? "foreign" : "other-host";
  if (pathname === "/") return "rewrite";
  if (pathname === prefix) return "redirect";
  if (page || pathname === "/brand" || pathname.startsWith("/brand/")) return "allow";
  return "not-found";
}

/**
 * @param {string | null | undefined} requestHost
 * @param {string | null | undefined} configuredHost
 * @param {string} pathname
 */
export function monitorHostDecision(requestHost, configuredHost, pathname) {
  return consoleAppHostDecision(requestHost, configuredHost, pathname, "/monitoring");
}

/**
 * Where a console app's browser (monitoring.*, reports.*) reaches the console's API: the console's
 * own host, because the operator session (cp_session) is a host-only cookie
 * there and the API answers nowhere else. A configured absolute
 * NEXT_PUBLIC_CONTROL_PLANE_API_URL (development's admin.localhost:8080) wins.
 *
 * @param {string} requestUrl the monitoring page's own address
 * @param {string | null | undefined} consoleHost CONTROL_PLANE_HOST
 * @param {string | null | undefined} configured NEXT_PUBLIC_CONTROL_PLANE_API_URL
 * @returns {string}
 */
export function monitorAPIBase(requestUrl, consoleHost, configured) {
  if (configured && /^https?:\/\//.test(configured)) return configured.replace(/\/$/, "");
  if (!normaliseHost(consoleHost)) return "/api/platform/v1";
  const target = consoleAddress(requestUrl, consoleHost);
  return `${target.origin}/api/platform/v1`;
}
