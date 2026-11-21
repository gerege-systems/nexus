import { NextResponse, type NextRequest } from "next/server";
import { consoleAddress, controlPlaneHostDecision, developerHostDecision, consoleAppHostDecision } from "@/shell/control-plane-host.mjs";
import { DEVICE_LINE_HEADER, deviceLineFromHost, deviceLineFromUserAgent, lineScreenPath } from "@/shell/device-line";
import { isEmbedHost } from "@/shared/miniapp-guest";

/**
 * Native бүрхүүлийн шугамыг User-Agent-ийн `GeregeShell/<шугам>` тэмдэгтээр салгана
 * (`src/shell/device-line.ts`) — бүх клиент нэг гарал дээр.
 *
 * (Next 16-д `middleware.ts` нь `proxy.ts` болж нэрлэгдсэн — функцийн нэр мөн
 * `proxy`. Үйлдэл нь өмнөхтэй ижил.)
 *
 * Хөтөч (тэмдэгтгүй UA) дээр энэ файл юу ч хийхгүй — толгой
 * нэмэхгүй, шилжүүлэхгүй. Хөтчийн горим ямар ч нөхцөлд өөрчлөгдөхгүй гэсэн
 * гэрээний нөхцөл эндээс эхэлнэ.
 *
 * Бүрхүүл дотор хийх зүйл гурав:
 *
 * 1. `/` нь тухайн шугамын өөрийн дэлгэц — хаяг `/` хэвээр, дотооддоо
 *    `app/edge/[line]` руу rewrite. Шугамыг хуудас `useParams()`-аас биш
 *    серверийн `params`-аас авна: rewrite үед client router динамик сегментийг
 *    хардаггүй. Дотоод `/edge/<шугам>` хаягийг шууд нээвэл `/` руу 308.
 *
 * 2. `/login` руу орохыг хаана (бүрхүүлд л). Тэдгээр шугам дээр нэвтрэлт бол native UI —
 *    web-ийн нэвтрэх дэлгэц бүрхүүлийн дотор гарч ирвэл хэрэглэгч нэг апп
 *    дотроос хоёр өөр нэвтрэлт хардаг болно. Session байхгүй үед бүрхүүл
 *    өөрөө `auth.reLogin`-оор нэвтрэлтээ эхлүүлнэ.
 *
 * 3. Тухайн шугамын нэрийг доош дамжуулна. Бүрхүүл, хөтөч хоёр нэг ижил зам дээр
 *    өөр агуулга авдаг ч хуудсууд `private, no-store` тул завсрын кэш тэднийг
 *    хольж чадахгүй; шилжүүлэлт дээр `Vary: User-Agent` тавина (хуудсан дээр Next
 *    өөрийн `Vary`-аар дарна).
 */
/**
 * Screens that changed address when two apps became one.
 *
 * Handled here rather than by a page that calls `redirect()`, because a page
 * cannot. The root layout is rendered per request and streams, so by the time a
 * nested page asks for a redirect the response has already begun and Next can
 * only finish it with a client-side navigation: a 200 carrying an instruction.
 * That is fine for a browser and no use to a crawler, a link checker, or
 * anything reading the status code — which is most of what a permanent move is
 * announced to. Middleware runs before any of that and can answer 308.
 *
 * The old page files stay as a backstop for anything that reaches rendering
 * anyway; this is what actually answers.
 */
const MOVED: Record<string, string> = {
  // The organisation's signing screens and the person's «Баримтын сан» are gone (2026-11-12): an old link
  // lands on signing a PDF. The API kept its /api/v1/esign prefix — the signing rail apps use.
  "/esign": "/account/sign",
  "/signing": "/account/sign",
  "/account/library": "/account/sign",
  // «Түншлэлийн хүсэлт» became a base service of «Үйлчилгээний хүртээл» (2026-11-12).
  "/org/settings/partners": "/org/settings/services",
};

/**
 * The Content-Security-Policy every HTML response carries.
 *
 * A nonce per request rather than a hash list: Next inlines a script per RSC
 * flight chunk, and their contents are not knowable at build time. Next reads
 * the nonce from the `Content-Security-Policy` *request* header this function
 * sets and puts it on every script it emits; the one script the layout writes
 * by hand (`/theme-init.js`) reads it from `x-nonce` (app/layout.tsx).
 *
 * `'strict-dynamic'` is what lets a nonced script load the chunks it imports —
 * lazily loaded locales, the Sentry SDK, the QR renderer — without listing
 * every chunk. Under it, browsers that understand nonces ignore `'self'` for
 * scripts, which is the point: a script only runs if a nonced one loaded it.
 *
 * `'unsafe-inline'` on styles is the honest state of things: React writes
 * `style=` attributes, so do Recharts and next/font's fallback metrics, and
 * attributes cannot be nonced. Inline styles are not the injection vector
 * scripts are.
 *
 * `frame-ancestors 'none'` matches the `X-Frame-Options: DENY` nginx already
 * sends; no screen of the shell is meant to be framed. (A module's own pages
 * are, by the shell itself — but they are served by the API under /r/, which
 * sets its own `frame-ancestors 'self'`, and never reach this function.)
 *
 * `frame-src 'self'` is for those pages (src/shell/module-frame).
 *
 * `frame-src https:` is for mini apps (app/module/ext): an installed external
 * app whose manifest says `embed: "iframe"` is drawn in a frame. It is the
 * whole policy rather than a list because the list is the catalogue, which a
 * registry sync changes while documents stay open — and a document's policy is
 * fixed at its first load, so a path-scoped or per-install one would miss every
 * client-side navigation. What it does not open: scripts stay nonce-locked, so
 * an injected iframe still needs an injected script to put it there, and the
 * frame only ever points at a launch_url the server validated (https).
 *
 * Not tightened here: `connect-src` and `img-src` include the API origin when
 * it is configured elsewhere (NEXT_PUBLIC_API_URL, NEXT_PUBLIC_CONTROL_PLANE_
 * API_URL) and the Sentry ingest host when a DSN is set. Tenant logos, an
 * OAuth client's logo, app icons and kiosk media are addresses the deployment
 * or an organisation enters, so images stay `https:`.
 *
 * `form-action 'self'`: no form in src/ names an action, a method or a
 * target of its own — every one is answered in script and sent by request() —
 * so nothing is ever posted anywhere but here. It used to list the API
 * origins and the Sentry ingest host as well, because it shared a list with
 * `connect-src`; a form has no business posting to an error tracker.
 * tests/error-report-and-csp.test.ts holds it to that, and holds the forms
 * to having no action.
 */
export function contentSecurityPolicy(nonce: string, frameAncestors = "'none'"): string {
  const external = [
    process.env.NEXT_PUBLIC_API_URL,
    process.env.NEXT_PUBLIC_CONTROL_PLANE_API_URL,
    process.env.NEXT_PUBLIC_SENTRY_DSN,
    // The console's apps on hosts of their own (monitoring.*, reports.*, backups.*) call the
    // console's API on its host.
    (process.env.MONITOR_HOST || process.env.REPORTS_HOST || process.env.BACKUPS_HOST) && process.env.CONTROL_PLANE_HOST
      ? `https://${process.env.CONTROL_PLANE_HOST}`
      : undefined,
  ]
    .filter((value): value is string => !!value)
    .map(originOf)
    .filter((origin): origin is string => !!origin);
  const connect = ["'self'", ...new Set(external)].join(" ");
  // Next's dev server evaluates code it hot-reloads; production does not.
  const dev = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src ${connect}`,
    "frame-src 'self' https:",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors}`,
  ].join("; ");
}

/**
 * EMBED_FRAME_ANCESTORS as a CSP source list: https origins only, anything else
 * dropped — a typo must not become `frame-ancestors *`.
 */
export function embedFrameAncestors(raw: string | undefined): string {
  const origins = (raw ?? "")
    .split(/[\s,]+/)
    .map((value) => (value.startsWith("https://") ? originOf(value) : null))
    .filter((origin): origin is string => !!origin);
  return origins.length ? [...new Set(origins)].join(" ") : "'none'";
}

function originOf(value: string): string | null {
  try {
    return new URL(value).origin;
  } catch {
    // A relative API base ("/api/v1") is 'self' already.
    return null;
  }
}

function newNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

/**
 * NextResponse.next() with the policy on both sides: the request headers Next
 * reads the nonce from, and the response the browser enforces.
 */
function nextWithPolicy(request: NextRequest, requestHeaders?: Headers, frameAncestors?: string, rewrite?: URL): NextResponse {
  const nonce = newNonce();
  const policy = contentSecurityPolicy(nonce, frameAncestors);
  const headers = requestHeaders ?? new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);
  const response = rewrite ? NextResponse.rewrite(rewrite, { request: { headers } }) : NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export function proxy(request: NextRequest) {
  const controlPlane = controlPlaneHostDecision(request.headers.get("host"), process.env.CONTROL_PLANE_HOST, request.nextUrl.pathname);

  // The console at "/", the address unchanged; a bare /cp back to "/", its query kept (`?next=`).
  if (controlPlane === "rewrite") {
    const target = request.nextUrl.clone();
    target.pathname = "/cp";
    const response = nextWithPolicy(request, undefined, undefined, target);
    response.headers.set("Vary", "Host");
    return response;
  }
  if (controlPlane === "redirect") {
    const target = request.nextUrl.clone();
    target.pathname = "/";
    const response = NextResponse.redirect(target, 308);
    response.headers.set("Vary", "Host");
    return response;
  }

  if (controlPlane === "elsewhere") {
    const response = NextResponse.redirect(consoleAddress(request.nextUrl.href, process.env.CONTROL_PLANE_HOST), 308);
    response.headers.set("Vary", "Host");
    return response;
  }

  if (controlPlane === "not-found") {
    return new NextResponse(null, {
      status: 404,
      headers: { "Cache-Control": "no-store", Vary: "Host" },
    });
  }

  if (controlPlane === "allow") {
    const response = nextWithPolicy(request);
    response.headers.set("Vary", "Host");
    return response;
  }

  const developer = developerHostDecision(request.headers.get("host"), process.env.DEVELOPER_HOST, request.nextUrl.pathname);
  if (developer === "rewrite") {
    const target = request.nextUrl.clone();
    target.pathname = "/dev";
    const response = nextWithPolicy(request, undefined, undefined, target);
    response.headers.set("Vary", "Host");
    return response;
  }
  if (developer === "redirect") {
    const target = request.nextUrl.clone();
    target.pathname = "/";
    const response = NextResponse.redirect(target, 308);
    response.headers.set("Vary", "Host");
    return response;
  }
  if (developer === "not-found" || developer === "foreign") {
    return new NextResponse(null, {
      status: 404,
      headers: { "Cache-Control": "no-store", Vary: "Host" },
    });
  }
  if (developer === "allow") {
    const response = nextWithPolicy(request);
    response.headers.set("Vary", "Host");
    return response;
  }

  // The console's apps on hosts of their own: the monitoring app and the data
  // warehouse (app/dwh, on reports.* — /org/reports is the workspace's own screen).
  for (const [configured, prefix] of [
    [process.env.MONITOR_HOST, "/monitoring"],
    [process.env.REPORTS_HOST, "/dwh"],
    [process.env.BACKUPS_HOST, "/backups"],
    [process.env.DOCS_HOST, "/docs"],
    // The AI assistants' MCP host: its proxy sends /mcp and the metadata to the API, "/" here.
    [process.env.MCP_HOST, "/assistants"],
  ] as const) {
    const decision = consoleAppHostDecision(request.headers.get("host"), configured, request.nextUrl.pathname, prefix);
    // The front page at "/", the address unchanged; the bare prefix back to "/".
    if (decision === "rewrite") {
      const target = request.nextUrl.clone();
      target.pathname = prefix;
      const response = nextWithPolicy(request, undefined, undefined, target);
      response.headers.set("Vary", "Host");
      return response;
    }
    if (decision === "redirect") {
      const target = request.nextUrl.clone();
      target.pathname = "/";
      const response = NextResponse.redirect(target, 308);
      response.headers.set("Vary", "Host");
      return response;
    }
    if (decision === "not-found" || decision === "foreign") {
      return new NextResponse(null, {
        status: 404,
        headers: { "Cache-Control": "no-store", Vary: "Host" },
      });
    }
    if (decision === "allow") {
      const response = nextWithPolicy(request);
      response.headers.set("Vary", "Host");
      return response;
    }
  }

  // A moved section takes its sub-pages with it: /signing/logs lands where /signing does.
  const path = request.nextUrl.pathname;
  const moved = MOVED[path] ?? MOVED[Object.keys(MOVED).find((from) => path.startsWith(`${from}/`)) ?? ""];
  if (moved) {
    const target = request.nextUrl.clone();
    target.pathname = moved;
    return NextResponse.redirect(target, 308);
  }

  // The embed line: this platform as somebody else's mini app. The only host
  // that may be framed, and only by the origins the deployment names in
  // EMBED_FRAME_ANCESTORS (e.g. "https://web.telegram.org"); with none named it
  // still works as a top-level webview, which is how Telegram's and most
  // super-apps' phone clients open it. `/` and `/login` lead to the screen that
  // signs in with the host's launch (app/embed). docs/MINI_APPS.md.
  if (isEmbedHost(request.headers.get("host"))) {
    if (request.nextUrl.pathname === "/" || request.nextUrl.pathname === "/login") {
      const target = request.nextUrl.clone();
      target.pathname = "/embed";
      const redirect = NextResponse.redirect(target);
      redirect.headers.set("Vary", "Host");
      return redirect;
    }
    const response = nextWithPolicy(request, undefined, embedFrameAncestors(process.env.EMBED_FRAME_ANCESTORS));
    response.headers.set("Vary", "Host");
    return response;
  }

  // Бүрхүүл UA-гаар, хөтөч дэд домэйноор (src/shell/device-line.ts). `/login`-ыг
  // зөвхөн бүрхүүлд хаана — дэд домэйн дээр хөтөч өөрөө нэвтэрнэ.
  const shellLine = deviceLineFromUserAgent(request.headers.get("user-agent"));
  const line = shellLine ?? deviceLineFromHost(request.headers.get("host"));
  if (!line) return nextWithPolicy(request);

  const { pathname } = request.nextUrl;

  if (pathname === lineScreenPath(line) || (shellLine && pathname === "/login")) {
    const target = request.nextUrl.clone();
    target.pathname = "/";
    target.search = "";
    const redirect = NextResponse.redirect(target, pathname === "/login" ? 307 : 308);
    redirect.headers.set("Vary", "User-Agent, Host");
    return redirect;
  }

  const headers = new Headers(request.headers);
  headers.set(DEVICE_LINE_HEADER, line.line);
  const screen = pathname === "/" ? new URL(lineScreenPath(line), request.url) : undefined;
  const response = nextWithPolicy(request, headers, undefined, screen);
  if (screen) response.headers.set("Vary", "User-Agent, Host");
  response.headers.set(DEVICE_LINE_HEADER, line.line);
  return response;
}

export const config = {
  // Статик хөрөнгө, зураг, manifest дээр ажиллуулах шаардлагагүй — тэдгээр нь
  // шугамаас үл хамааран ижил.
  // Every file in public/ is listed: on the console host the decision below
  // answers 404 to anything that is not /cp or its API, and theme-init.js
  // (the pre-paint theme script) and sw.js were being refused there — a
  // MIME error in the console and a light flash before every dark page.
  // r/ is the API's (module pages): in development next.config.ts proxies it,
  // and a policy added here would forbid the frame the API allows.
  // brand/ is the deployment's mounted pictures (app/brand/[...path]) — pictures and fonts
  // only, the same on every line and every host, so a logo named
  // BRAND_LOGO_URL=/brand/… draws on the console host too.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icons|brand.webp|brand/|manifest.webmanifest|theme-init.js|sw.js|offline.html|miniapp-sdk.js|eid-login.js|eid-mongolia.png|eid-wordmark.svg|admin-units.json|r/).*)",
  ],
};
