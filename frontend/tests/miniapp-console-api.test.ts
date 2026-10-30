/**
 * The 1.2.0 console client (src/features/miniapp/api/miniapp-console.ts) against a stubbed
 * fetch: each call reaches the module's route (modules/miniapp/miniapp.go)
 * with the method and body the handler decodes, filters travel as the query
 * the handler reads, and a refusal arrives with its `details` so a screen can
 * put each issue at its path.
 */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { miniappConsoleApi, queryString } from "@/features/miniapp/api/miniapp-console";

const BASE = "/api/v1";
let fetchMock: ReturnType<typeof vi.fn>;

function answer(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  fetchMock = vi.fn(async () => answer(200, {}));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

function lastCall(): { url: string; method: string; body: unknown } {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
  return { url, method: init.method ?? "GET", body: init.body ? JSON.parse(String(init.body)) : undefined };
}

test("the query keeps only what was given, in order", () => {
  expect(queryString({ status: "failed", environment: undefined, limit: 20, cursor: "" })).toBe("?status=failed&limit=20");
  expect(queryString({ a: null })).toBe("");
});

test("deliveries are paged with the handler's own parameters", async () => {
  fetchMock.mockResolvedValueOnce(answer(200, { items: [], next_cursor: "evt_2" }));
  const page = await miniappConsoleApi.deliveries("app 1", { status: "failed", environment: "test", limit: 20, cursor: "evt_1" });
  expect(page.next_cursor).toBe("evt_2");
  expect(lastCall()).toEqual({
    url: `${BASE}/miniapp/dev/apps/app%201/webhook/deliveries?status=failed&environment=test&limit=20&cursor=evt_1`,
    method: "GET",
    body: undefined,
  });
});

test("retry, test event, testers and test payments go where devtools.go listens", async () => {
  await miniappConsoleApi.redeliver("a1", "evt_9");
  expect(lastCall()).toMatchObject({ url: `${BASE}/miniapp/dev/apps/a1/webhook/deliveries/evt_9/retry`, method: "POST" });

  await miniappConsoleApi.webhookTest("a1");
  expect(lastCall()).toMatchObject({ url: `${BASE}/miniapp/dev/apps/a1/webhook/test`, method: "POST" });

  await miniappConsoleApi.addTestUser("a1", { email: "dev@shop.mn", note: "QA" });
  expect(lastCall()).toEqual({ url: `${BASE}/miniapp/dev/apps/a1/test-users`, method: "POST", body: { email: "dev@shop.mn", note: "QA" } });

  fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
  await expect(miniappConsoleApi.removeTestUser("a1", "u-1")).resolves.toBeUndefined();
  expect(lastCall()).toMatchObject({ url: `${BASE}/miniapp/dev/apps/a1/test-users/u-1`, method: "DELETE" });

  await miniappConsoleApi.createTestIntent("a1", { amount: 10_001, description: "Тест", capture_method: "automatic" });
  expect(lastCall()).toEqual({
    url: `${BASE}/miniapp/dev/apps/a1/test-intents`,
    method: "POST",
    body: { amount: 10_001, description: "Тест", capture_method: "automatic" },
  });

  await miniappConsoleApi.testIntents("a1", "pi_x");
  expect(lastCall().url).toBe(`${BASE}/miniapp/dev/apps/a1/test-intents?cursor=pi_x`);

  await miniappConsoleApi.confirmTestIntent("a1", "pi_x");
  expect(lastCall()).toMatchObject({ url: `${BASE}/miniapp/dev/apps/a1/test-intents/pi_x/confirm`, method: "POST" });
});

test("analytics ask for Ulaanbaatar dates and an environment", async () => {
  await miniappConsoleApi.appAnalytics("a1", { from: "2026-10-01", to: "2026-10-22", environment: "test" });
  expect(lastCall().url).toBe(`${BASE}/miniapp/dev/apps/a1/analytics?from=2026-10-01&to=2026-10-22&environment=test`);
  await miniappConsoleApi.analytics();
  expect(lastCall().url).toBe(`${BASE}/miniapp/dev/analytics`);
});

test("a limit is PUT, and null clears it", async () => {
  await miniappConsoleApi.setLimits("a1", 500_000);
  expect(lastCall()).toEqual({ url: `${BASE}/miniapp/review/apps/a1/limits`, method: "PUT", body: { max_amount: 500_000 } });
  await miniappConsoleApi.setLimits("a1", null);
  expect(lastCall().body).toEqual({ max_amount: null });
});

test("layouts: create, edit, publish, roll back, preview, and the person's home", async () => {
  await miniappConsoleApi.createLayout({ sections: [], note: "" });
  expect(lastCall()).toEqual({ url: `${BASE}/miniapp/review/layouts`, method: "POST", body: { sections: [], note: "" } });
  await miniappConsoleApi.updateLayout("l1", { sections: [{ id: "f", type: "featured", items: ["shop"] }] });
  expect(lastCall()).toMatchObject({ url: `${BASE}/miniapp/review/layouts/l1`, method: "PATCH" });
  await miniappConsoleApi.publishLayout("l1");
  expect(lastCall()).toMatchObject({ url: `${BASE}/miniapp/review/layouts/l1/publish`, method: "POST" });
  await miniappConsoleApi.rollbackLayout("l0");
  expect(lastCall()).toMatchObject({ url: `${BASE}/miniapp/review/layouts/l0/rollback`, method: "POST" });
  await miniappConsoleApi.previewLayout("l1", "ios");
  expect(lastCall().url).toBe(`${BASE}/miniapp/review/layouts/l1/preview?channel=ios`);
  await miniappConsoleApi.personLayout();
  expect(lastCall().url).toBe(`${BASE}/miniapp/layout?channel=web`);
});

test("a refused publish carries every issue at its path", async () => {
  fetchMock.mockResolvedValueOnce(
    answer(400, {
      error: "«gone» нийтлэгдсэн mini app биш",
      code: "validation_error",
      details: [{ path: "sections[0].items[1]", message: "«gone» нийтлэгдсэн mini app биш" }],
    }),
  );
  const refusal = await miniappConsoleApi.publishLayout("l1").catch((err: unknown) => err);
  expect(refusal).toMatchObject({ status: 400, code: "validation_error", body: { details: [{ path: "sections[0].items[1]" }] } });
});
