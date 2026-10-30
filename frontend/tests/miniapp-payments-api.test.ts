/**
 * The money screens' client (src/features/miniapp/api/miniapp-payments.ts) against a stubbed
 * fetch: each call reaches the route the module mounts (modules/miniapp
 * dashboard_routes.go) with the query its handler reads, every action carries
 * the Idempotency-Key the screen chose, a refund refused for an old session is
 * sent again with the same key once the person has signed in, and a CSV
 * arrives as a file named the way the server named it.
 */
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { setFreshSignInHandler } from "@/shared/api/client";
import { filenameOf, miniappPaymentsApi, newIdempotencyKey } from "@/features/miniapp/api/miniapp-payments";

const BASE = "/api/v1";
let fetchMock: ReturnType<typeof vi.fn>;

function answer(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  fetchMock = vi.fn(async () => answer(200, { data: [], next_cursor: null }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => setFreshSignInHandler(null));

function call(n = -1): { url: string; method: string; headers: Record<string, string>; body: unknown } {
  const [url, init] = fetchMock.mock.calls.at(n) as [string, RequestInit];
  return {
    url,
    method: init.method ?? "GET",
    headers: (init.headers ?? {}) as Record<string, string>,
    body: init.body ? JSON.parse(String(init.body)) : undefined,
  };
}

test("the payments list sends the handler's own filter, statuses comma-joined", async () => {
  await miniappPaymentsApi.payments({
    environment: "live",
    app_id: "a1",
    status: ["succeeded", "partially_refunded"],
    presentment: "terminal",
    created_gte: "2026-10-01T00:00:00+08:00",
    created_lt: "2026-10-28T00:00:00+08:00",
    amount_gte: 100,
    q: "pi_x",
    cursor: "pi_y",
    limit: 25,
  });
  const { url, method } = call();
  expect(method).toBe("GET");
  const parsed = new URL(url, "http://x");
  expect(parsed.pathname).toBe(`${BASE}/miniapp/dev/payments`);
  expect(Object.fromEntries(parsed.searchParams)).toEqual({
    environment: "live",
    app_id: "a1",
    status: "succeeded,partially_refunded",
    presentment: "terminal",
    created_gte: "2026-10-01T00:00:00+08:00",
    created_lt: "2026-10-28T00:00:00+08:00",
    amount_gte: "100",
    q: "pi_x",
    cursor: "pi_y",
    limit: "25",
  });
});

test("each action is a POST to its route with the screen's Idempotency-Key", async () => {
  fetchMock.mockImplementation(async () => answer(200, { id: "pi_1" }));
  await miniappPaymentsApi.capture("pi_1", "k-capture");
  expect(call()).toMatchObject({
    url: `${BASE}/miniapp/dev/payments/pi_1/capture`,
    method: "POST",
    headers: { "Idempotency-Key": "k-capture" },
  });
  await miniappPaymentsApi.cancel("pi_1", "k-cancel");
  expect(call()).toMatchObject({
    url: `${BASE}/miniapp/dev/payments/pi_1/cancel`,
    method: "POST",
    headers: { "Idempotency-Key": "k-cancel" },
  });
  await miniappPaymentsApi.unclaim("pi_1", "k-unclaim");
  expect(call()).toMatchObject({
    url: `${BASE}/miniapp/dev/payments/pi_1/unclaim`,
    method: "POST",
    headers: { "Idempotency-Key": "k-unclaim" },
  });
  await miniappPaymentsApi.refund("pi_1", { amount: 5_000, reason: "Бараа дутуу" }, "k-refund");
  expect(call()).toMatchObject({
    url: `${BASE}/miniapp/dev/payments/pi_1/refunds`,
    method: "POST",
    headers: { "Idempotency-Key": "k-refund" },
    body: { amount: 5_000, reason: "Бараа дутуу" },
  });
});

test("a large refund refused for an old session goes again, same key, after the sign-in", async () => {
  fetchMock
    .mockResolvedValueOnce(answer(403, { error: "дахин нэвтэрнэ үү", code: "fresh_sign_in_required", within_seconds: 600 }))
    .mockResolvedValueOnce(answer(201, { id: "re_1", status: "succeeded", amount: 2_000_000 }));
  const signIn = vi.fn(async () => true);
  setFreshSignInHandler(signIn);
  const refund = await miniappPaymentsApi.refund("pi_1", { reason: "Гомдол" }, "k-big");
  expect(refund).toMatchObject({ id: "re_1" });
  expect(signIn).toHaveBeenCalledTimes(1);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(call(0).headers["Idempotency-Key"]).toBe("k-big");
  expect(call(1).headers["Idempotency-Key"]).toBe("k-big");
  expect(call(1).body).toEqual({ reason: "Гомдол" });
});

test("refunds, statements and the breakdown read the handlers' parameters", async () => {
  await miniappPaymentsApi.refunds({ environment: "test", app_id: "a1", status: "failed", cursor: "re_x" });
  expect(call().url).toBe(`${BASE}/miniapp/dev/refunds?environment=test&app_id=a1&status=failed&cursor=re_x`);

  // An empty sub_merchant_id is the app's own stream, so it is sent, not dropped.
  await miniappPaymentsApi.statement({ app_id: "a1", from: "2026-10-01", to: "2026-10-27", environment: "live", sub_merchant_id: "" });
  expect(call().url).toBe(`${BASE}/miniapp/dev/statements?app_id=a1&from=2026-10-01&to=2026-10-27&environment=live&sub_merchant_id=`);
  await miniappPaymentsApi.statement({ app_id: "a1" });
  expect(call().url).toBe(`${BASE}/miniapp/dev/statements?app_id=a1`);

  await miniappPaymentsApi.breakdown("a 1", { from: "2026-10-01", to: "2026-10-27", environment: "test" });
  expect(call().url).toBe(`${BASE}/miniapp/dev/apps/a%201/analytics?from=2026-10-01&to=2026-10-27&environment=test`);
});

test("a CSV is a file under the server's name; a refusal is thrown with its code", async () => {
  fetchMock.mockResolvedValueOnce(
    new Response("﻿created_at,id\n", {
      status: 200,
      headers: { "Content-Type": "text/csv", "Content-Disposition": 'attachment; filename="payments-live-20261027.csv"' },
    }),
  );
  const file = await miniappPaymentsApi.paymentsCsv({ environment: "live", status: ["succeeded"], cursor: "pi_z", limit: 25 });
  expect(file.filename).toBe("payments-live-20261027.csv");
  expect(await file.blob.text()).toContain("created_at,id");
  // The export is the whole filter, never one page of it.
  const parsed = new URL(call().url, "http://x");
  expect(parsed.searchParams.get("format")).toBe("csv");
  expect(parsed.searchParams.get("cursor")).toBeNull();
  expect(parsed.searchParams.get("limit")).toBeNull();

  fetchMock.mockResolvedValueOnce(answer(403, { error: "эрх алга", code: "permission_required", permission: "miniapp.finance" }));
  await expect(miniappPaymentsApi.statementCsv({ app_id: "a1" })).rejects.toMatchObject({
    status: 403,
    code: "permission_required",
    body: { permission: "miniapp.finance" },
  });
  expect(call().url).toBe(`${BASE}/miniapp/dev/statements?app_id=a1&format=csv`);
});

test("keys are fresh each time and filenames fall back", () => {
  const a = newIdempotencyKey();
  const b = newIdempotencyKey();
  expect(a).not.toBe(b);
  expect(a.length).toBeGreaterThanOrEqual(16);
  expect(a.length).toBeLessThanOrEqual(100);
  expect(filenameOf(null, "x.csv")).toBe("x.csv");
  expect(filenameOf('attachment; filename="s.csv"', "x.csv")).toBe("s.csv");
});
