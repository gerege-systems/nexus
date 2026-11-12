/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// An ended session after the shell has mounted: request() reports each 401 to
// the shell's handler, once per burst, and leaves the sign-in calls alone.

import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { request, setUnauthorizedHandler } from "@/shared/api/request";

const unauthorized = () => new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => unauthorized()),
  );
});

afterEach(() => setUnauthorizedHandler(null));

test("without a handler a 401 is thrown as before", async () => {
  await expect(request("/me/things")).rejects.toMatchObject({ status: 401, name: "Unauthorized" });
});

test("a burst of 401s calls the handler once, and each call still throws", async () => {
  const handler = vi.fn();
  setUnauthorizedHandler(handler);
  const results = await Promise.allSettled([request("/a"), request("/b"), request("/c")]);
  expect(results.every((r) => r.status === "rejected")).toBe(true);
  expect(handler).toHaveBeenCalledTimes(1);
});

test("registering a handler again re-arms it", async () => {
  const handler = vi.fn();
  setUnauthorizedHandler(handler);
  await request("/a").catch(() => {});
  setUnauthorizedHandler(handler);
  await request("/a").catch(() => {});
  expect(handler).toHaveBeenCalledTimes(2);
});

test("a sign-in endpoint's 401 does not call the handler", async () => {
  const handler = vi.fn();
  setUnauthorizedHandler(handler);
  await expect(request("/auth/login", { method: "POST", body: "{}" })).rejects.toMatchObject({ status: 401 });
  expect(handler).not.toHaveBeenCalled();
});

test("a call to another origin does not call the handler", async () => {
  const handler = vi.fn();
  setUnauthorizedHandler(handler);
  await request("/x", { base: "https://other.example" }).catch(() => {});
  expect(handler).not.toHaveBeenCalled();
});

test("other refusals do not call the handler", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}", { status: 500 })),
  );
  const handler = vi.fn();
  setUnauthorizedHandler(handler);
  await request("/a").catch(() => {});
  expect(handler).not.toHaveBeenCalled();
});
