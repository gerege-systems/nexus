// A dangerous action refused for an old session is retried once after the
// person signs in again (src/shared/api/client.ts, src/features/auth/FreshSignInSheet).

import { afterEach, describe, expect, test, vi } from "vitest";

import { request, setFreshSignInHandler } from "@/shared/api/client";
import { afterFreshSignIn } from "@/features/auth/fresh-sign-in-sheet";

const stale = () =>
  new Response(JSON.stringify({ error: "this needs a fresh sign-in", code: "fresh_sign_in_required", within_seconds: 600 }), {
    status: 403,
    headers: { "content-type": "application/json" },
  });
const ok = () => new Response(JSON.stringify({ done: true }), { status: 200, headers: { "content-type": "application/json" } });

afterEach(() => setFreshSignInHandler(null));

describe("request() and a fresh sign-in", () => {
  test("without a handler the refusal is thrown as before", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => stale()),
    );
    await expect(request("/x", { method: "POST" })).rejects.toMatchObject({ status: 403, code: "fresh_sign_in_required" });
  });

  test("a signed-in-again person's request is sent once more", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(stale()).mockResolvedValueOnce(ok());
    vi.stubGlobal("fetch", fetch);
    const handler = vi.fn(async () => true);
    setFreshSignInHandler(handler);
    await expect(request<{ done: boolean }>("/x", { method: "POST", body: "{}" })).resolves.toEqual({ done: true });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  test("a cancelled sheet throws the original refusal", async () => {
    const fetch = vi.fn(async () => stale());
    vi.stubGlobal("fetch", fetch);
    setFreshSignInHandler(async () => false);
    await expect(request("/x", { method: "POST" })).rejects.toMatchObject({ code: "fresh_sign_in_required" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test("retried once, never in a loop", async () => {
    const fetch = vi.fn(async () => stale());
    vi.stubGlobal("fetch", fetch);
    const handler = vi.fn(async () => true);
    setFreshSignInHandler(handler);
    await expect(request("/x", { method: "POST" })).rejects.toMatchObject({ code: "fresh_sign_in_required" });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  test("requests refused together share one sheet", async () => {
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => (++calls <= 2 ? stale() : ok())),
    );
    let open!: (value: boolean) => void;
    const handler = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          open = resolve;
        }),
    );
    setFreshSignInHandler(handler);
    const both = Promise.all([request("/a"), request("/b")]);
    await vi.waitFor(() => expect(handler).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 0));
    open(true);
    await expect(both).resolves.toHaveLength(2);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  test("another code on a 403 is not a step-up", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: "no", code: "forbidden" }), { status: 403 })),
    );
    const handler = vi.fn(async () => true);
    setFreshSignInHandler(handler);
    await expect(request("/x")).rejects.toMatchObject({ status: 403 });
    expect(handler).not.toHaveBeenCalled();
  });
});

describe("after the sign-in", () => {
  const before = { id: "u1", tenant_id: "org-a" };

  test("the same person, moved back to the workspace the action was for", async () => {
    const switchTenant = vi.fn(async () => ({}));
    const reload = vi.fn();
    const retry = await afterFreshSignIn(before, { getMe: async () => ({ id: "u1", tenant_id: "home" }), switchTenant, reload });
    expect(retry).toBe(true);
    expect(switchTenant).toHaveBeenCalledWith("org-a");
    expect(reload).not.toHaveBeenCalled();
  });

  test("already there: nothing to switch", async () => {
    const switchTenant = vi.fn(async () => ({}));
    expect(await afterFreshSignIn(before, { getMe: async () => before, switchTenant, reload: vi.fn() })).toBe(true);
    expect(switchTenant).not.toHaveBeenCalled();
  });

  test("somebody else signed in: no retry, the page reloads as them", async () => {
    const reload = vi.fn();
    const switchTenant = vi.fn(async () => ({}));
    const retry = await afterFreshSignIn(before, { getMe: async () => ({ id: "u2", tenant_id: "org-a" }), switchTenant, reload });
    expect(retry).toBe(false);
    expect(reload).toHaveBeenCalled();
    expect(switchTenant).not.toHaveBeenCalled();
  });
});
