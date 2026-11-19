/**
 * What leaves the browser beside the request itself.
 *
 * An error report carries where the person was, never what the address
 * carried: the query (single-use references) and the fragment (an embedded
 * launch's token) are both cut. An id in an API path is one segment. And the
 * policy lets a form post only to this origin — which holds only while no form
 * names an action of its own, so that is checked beside it.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { afterEach, expect, test, vi } from "vitest";

const init = vi.hoisted(() => vi.fn());
vi.mock("@sentry/nextjs", () => ({ init, captureRouterTransitionStart: vi.fn() }));

import { contentSecurityPolicy } from "@/proxy";
import { coreApi } from "@/shared/api/client";
import { bareUrl } from "@/shared/bare-url";

const SRC = path.join(__dirname, "..", "src");

afterEach(() => {
  vi.unstubAllEnvs();
});

test("an address loses its query and its fragment", () => {
  expect(bareUrl("https://nexus.example/apps/docs")).toBe("https://nexus.example/apps/docs");
  expect(bareUrl("https://nexus.example/setup?token=once")).toBe("https://nexus.example/setup");
  expect(bareUrl("https://embed.nexus.example/embed#nexus_launch=a.b.c")).toBe("https://embed.nexus.example/embed");
  expect(bareUrl("/embed?host=gerege#nexus_launch=a.b.c")).toBe("/embed");
  expect(bareUrl("/embed#tgWebAppData=query_id%3DA?x")).toBe("/embed");
});

test("an error report and its breadcrumbs carry neither", async () => {
  vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://key@o1.ingest.example/1");
  await import("@/instrumentation-client");
  await vi.waitFor(() => expect(init).toHaveBeenCalled());
  const options = init.mock.calls[0][0];

  const sent = options.beforeSend({
    request: {
      url: "https://embed.nexus.example/embed#nexus_launch=a.b.c&nexus_host=https%3A%2F%2Fnexus.example",
      query_string: "host=gerege",
      headers: { Referer: "https://nexus.example/login?next=%2Fapps", "User-Agent": "x" },
    },
  });
  expect(sent.request).toEqual({
    url: "https://embed.nexus.example/embed",
    headers: { Referer: "https://nexus.example/login", "User-Agent": "x" },
  });

  const crumb = options.beforeBreadcrumb({ data: { from: "/embed#nexus_launch=a.b.c", to: "/apps/docs?c=1#top" } });
  expect(crumb.data).toEqual({ from: "/embed", to: "/apps/docs" });
});

test("an id in an API path is one segment", async () => {
  const asked: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      asked.push(url);
      return new Response("{}");
    }),
  );
  await coreApi.deleteRole("r-1/../../memberships?x=1#y");
  expect(asked).toHaveLength(1);
  expect(asked[0].endsWith("/admin/access/roles/r-1%2F..%2F..%2Fmemberships%3Fx%3D1%23y")).toBe(true);
});

test("the policy lets a form post only to this origin", () => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.nexus.example/api/v1");
  vi.stubEnv("NEXT_PUBLIC_CONTROL_PLANE_API_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://key@o1.ingest.example/1");
  vi.stubEnv("CONTROL_PLANE_HOST", "");
  const policy = contentSecurityPolicy("n0nce").split("; ");
  expect(policy).toContain("form-action 'self'");
  // What the page itself calls is still allowed, by fetch.
  expect(policy).toContain("connect-src 'self' https://api.nexus.example https://o1.ingest.example");
});

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

/** The attributes of the tag opening at `start`, without what is inside their braces. */
function attributeNames(source: string, start: number): string {
  let depth = 0;
  let names = "";
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (ch === "{") depth += 1;
    else if (ch === "}") depth -= 1;
    else if (depth === 0) {
      if (ch === ">") break;
      names += ch;
    }
  }
  return names;
}

test("no form names an action of its own", () => {
  // `form-action 'self'` above is right only while this holds: every form is
  // answered in script and sent by request(). A form that posts somewhere
  // itself needs that origin in the policy, deliberately.
  const offenders = walk(SRC)
    .filter((file) => /\.(tsx|ts)$/.test(file))
    .flatMap((file) => {
      const source = readFileSync(file, "utf8");
      const found: string[] = [];
      for (const match of source.matchAll(/<form\b/g)) {
        if (/\b(action|method|target)\s*=/.test(attributeNames(source, match.index ?? 0))) found.push(path.relative(SRC, file));
      }
      if (/\bformAction\s*=|\.submit\(\)|createElement\(["']form["']\)/.test(source)) found.push(path.relative(SRC, file));
      return found;
    });
  expect(offenders).toEqual([]);
});
