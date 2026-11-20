/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The console's request() keeps its two promises to every screen: an empty
// answer reads as {}, and a 401 is an Unauthorized.

import { afterEach, expect, test, vi } from "vitest";
import { Unauthorized, request } from "@/portals/admin/console/api";

afterEach(() => vi.unstubAllGlobals());

test("the console's request answers {} for an empty body and throws Unauthorized on 401", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 204 })),
  );
  expect(await request("/x")).toEqual({});

  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response('{"error":"unauthorized"}', { status: 401 })),
  );
  await expect(request("/x")).rejects.toBeInstanceOf(Unauthorized);
});
