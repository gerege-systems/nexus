/**
 * Where `/apps/miniapp` leads (app/module/miniapp/page.tsx), and whether the
 * developer site may offer the module at all (miniappConsoleApi.served).
 *
 * The address was a next.config redirect to the person's launcher for
 * everybody, which sent an organisation's administrator out of their console.
 */
import { afterEach, expect, test, vi } from "vitest";
import { CONSOLE_MINIAPPS, PERSON_MINIAPPS, miniappLandingPath } from "@/features/miniapp/miniapp-landing";
import { miniappConsoleApi } from "@/features/miniapp/api/miniapp-console";

afterEach(() => vi.unstubAllGlobals());

test("a home opens the person's launcher, with the query that names a mini app", () => {
  expect(miniappLandingPath("personal")).toBe(PERSON_MINIAPPS);
  expect(miniappLandingPath("none", "?app=gerege-test")).toBe(`${PERSON_MINIAPPS}?app=gerege-test`);
  expect(miniappLandingPath("personal", "?")).toBe(PERSON_MINIAPPS);
});

test("an organisation opens its console", () => {
  expect(miniappLandingPath("organisation", "?app=gerege-test")).toBe(CONSOLE_MINIAPPS);
});

test("the module is served unless its route was never mounted", async () => {
  for (const [status, served] of [
    [200, true],
    [401, true],
    [403, true],
    [404, false],
  ] as const) {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(status === 200 ? "{}" : JSON.stringify({ error: "x" }), { status })),
    );
    expect(await miniappConsoleApi.served(), String(status)).toBe(served);
  }
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new TypeError("offline");
    }),
  );
  expect(await miniappConsoleApi.served()).toBe(false);
});
