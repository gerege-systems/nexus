/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// request() is the one function every API call goes through, so what it adds
// to fetch (and what it must not touch) is pinned here.

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { describeError } from "@/shared/api/error";
import {
  ApiError,
  FRESH_SIGN_IN_REQUIRED,
  REQUEST_TIMEOUT_MS,
  Unauthorized,
  refusal,
  request,
  setFreshSignInHandler,
} from "@/shared/api/request";

type Call = [string, RequestInit & { next?: unknown }];
let calls: Call[];
let answers: Response[];

function answer(body: BodyInit | null, status = 200) {
  answers.push(new Response(body, { status }));
}
const fail = (p: Promise<unknown>) =>
  p.then(
    () => Promise.reject(new Error("did not throw")),
    (e: ApiError) => e,
  );
const lastInit = () => calls[calls.length - 1][1];
const header = (name: string) => new Headers(lastInit().headers).get(name);

beforeEach(() => {
  calls = [];
  answers = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push([url, init]);
      return answers.shift() ?? new Response("{}");
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  setFreshSignInHandler(null);
  localStorage.clear();
});

/** A fetch nothing answers: it rejects only when its signal aborts, with the signal's reason, as a browser's does. */
function hang() {
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init: RequestInit) => {
      calls.push([url, init]);
      return new Promise<Response>((_, reject) => {
        const signal = init.signal;
        const stop = () => reject(signal?.reason ?? new DOMException("The operation was aborted.", "AbortError"));
        if (signal?.aborted) stop();
        else signal?.addEventListener("abort", stop);
      });
    }),
  );
}

test("a JSON body gets a JSON content type and the session cookie", async () => {
  await request("/x", { method: "POST", body: JSON.stringify({ a: 1 }) });
  expect(header("Content-Type")).toBe("application/json");
  expect(lastInit().credentials).toBe("include");
});

test("a FormData body gets no content type", async () => {
  // fetch must set the multipart boundary itself.
  await request("/x", { method: "POST", body: new FormData() });
  expect(header("Content-Type")).toBeNull();
});

test("caller headers win: Accept and Content-Type are not overwritten", async () => {
  await request("/x", {
    method: "POST",
    body: "a=1",
    headers: { Accept: "text/csv", "Content-Type": "text/plain" },
  });
  expect(header("Accept")).toBe("text/csv");
  expect(header("Content-Type")).toBe("text/plain");
  await request("/x", { headers: { "Accept-Language": "en" } });
  expect(header("Accept-Language")).toBe("en");
});

test("Accept-Language comes from the stored locale, mn without one, and works with no window", async () => {
  await request("/x");
  expect(header("Accept-Language")).toBe("mn");
  localStorage.setItem("locale", "en");
  await request("/x");
  expect(header("Accept-Language")).toBe("en");
  const fetchStub = globalThis.fetch;
  vi.stubGlobal("window", undefined);
  try {
    await request("/x");
    expect(header("Accept-Language")).toBe("mn");
  } finally {
    // The suite's own teardown needs the window back.
    vi.unstubAllGlobals();
    vi.stubGlobal("fetch", fetchStub);
  }
});

test("next and cache options reach fetch", async () => {
  await request("/x", { next: { revalidate: 60 }, cache: "force-cache" } as RequestInit);
  expect(lastInit().next).toEqual({ revalidate: 60 });
  expect(lastInit().cache).toBe("force-cache");
});

test("credentials: omit is kept", async () => {
  await request("/x", { credentials: "omit" });
  expect(lastInit().credentials).toBe("omit");
});

test("base replaces the API address", async () => {
  await request("/x", { base: "https://other.test" });
  expect(calls[0][0]).toBe("https://other.test/x");
});

test("204 and an empty body are undefined; blob and text are returned as asked", async () => {
  answer(null, 204);
  expect(await request("/x")).toBeUndefined();
  answer("");
  expect(await request("/x")).toBeUndefined();
  answer("hello");
  expect(await request("/x", { as: "text" })).toBe("hello");
  answer("bytes");
  const blob = await request<Blob>("/x", { as: "blob" });
  // The tag, not instanceof: under jsdom the global Blob and the one Node's Response returns are two
  // realms' classes, and on Node 22 (CI) instanceof fails although both are Blobs.
  expect(Object.prototype.toString.call(blob)).toBe("[object Blob]");
  expect(await blob.text()).toBe("bytes");
  answer('{"a":1}');
  expect(await request("/x")).toEqual({ a: 1 });
});

test("a 401 is an Unauthorized, an ApiError, and has status 401", async () => {
  answer('{"error":"unauthorized"}', 401);
  const err = await fail(request("/x"));
  expect(err).toBeInstanceOf(Unauthorized);
  expect(err).toBeInstanceOf(ApiError);
  expect(err.status).toBe(401);
});

test("an error body's error, then message, becomes the message; code and body are attached", async () => {
  answer('{"error":"nope","message":"ignored","code":"c1"}', 409);
  const a = await fail(request("/x"));
  expect(a).toBeInstanceOf(ApiError);
  expect(a).not.toBeInstanceOf(Unauthorized);
  expect([a.message, a.status, a.code]).toEqual(["nope", 409, "c1"]);
  expect(a.body).toEqual({ error: "nope", message: "ignored", code: "c1" });
  answer('{"message":"kiosk says"}', 400);
  expect((await fail(request("/x"))).message).toBe("kiosk says");
});

test("an HTML error page (502 from a proxy) still throws ApiError with the status", async () => {
  answer("<html>Bad Gateway</html>", 502);
  const err = await fail(request("/x"));
  expect(err).toBeInstanceOf(ApiError);
  expect(err.status).toBe(502);
  expect(err.message).toBe("request failed with 502");
  expect(err.code).toBeUndefined();
  expect(err.body).toBeUndefined();
});

test("as: response returns the Response even for a 404", async () => {
  answer("gone", 404);
  const res = await request<Response>("/x", { as: "response" });
  expect(res).toBeInstanceOf(Response);
  expect(res.status).toBe(404);
});

test("fresh sign-in: a 403 fresh_sign_in_required asks once and retries once; a refusal throws", async () => {
  const refused = () => answer(JSON.stringify({ code: FRESH_SIGN_IN_REQUIRED, error: "sign in again" }), 403);
  const handler = vi.fn(async () => true);
  setFreshSignInHandler(handler);
  refused();
  answer('{"ok":true}');
  expect(await request("/x")).toEqual({ ok: true });
  expect(handler).toHaveBeenCalledTimes(1);
  expect(calls).toHaveLength(2);

  // A second refusal after a "successful" sign-in is an answer, not a loop.
  calls.length = 0;
  refused();
  refused();
  await expect(request("/x")).rejects.toMatchObject({ status: 403, code: FRESH_SIGN_IN_REQUIRED });
  expect(handler).toHaveBeenCalledTimes(2);
  expect(calls).toHaveLength(2);

  // The person declines: no retry.
  calls.length = 0;
  setFreshSignInHandler(async () => false);
  refused();
  await expect(request("/x")).rejects.toBeInstanceOf(ApiError);
  expect(calls).toHaveLength(1);
});

test("refusal() gives Unauthorized for a 401 and reads message as well as error", async () => {
  const err = await refusal(new Response(JSON.stringify({ message: "sign in" }), { status: 401 }));
  expect(err).toBeInstanceOf(Unauthorized);
  expect(err.message).toBe("sign in");
  expect((await refusal(new Response(JSON.stringify({ error: "no" }), { status: 400 }))).message).toBe("no");
});

test("a call nothing answers is given up after the default wait, and reads as the network line", async () => {
  // The API's own write deadline is 40 s (backend internal/server writeTimeout): the client must outwait it.
  expect(REQUEST_TIMEOUT_MS).toBeGreaterThan(40_000);
  vi.useFakeTimers();
  hang();
  let settled = false;
  const failed = fail(request("/slow")).finally(() => {
    settled = true;
  });

  await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 1);
  expect(settled).toBe(false);
  await vi.advanceTimersByTimeAsync(1);

  const err = await failed;
  // Not the AbortError of a caller's own cancel, which a screen ignores.
  expect(err.name).toBe("TimeoutError");
  expect(describeError(err, (key) => key, "fb")).toBe("base.error.network");
});

test("a call's own timeout replaces the default", async () => {
  vi.useFakeTimers();
  hang();
  const failed = fail(request("/slow", { timeout: 5_000 }));
  await vi.advanceTimersByTimeAsync(5_000);
  expect((await failed).name).toBe("TimeoutError");
});

test("timeout: false never gives up, and the call is fetch's own: no signal is added", async () => {
  vi.useFakeTimers();
  hang();
  let settled = false;
  const settle = () => {
    settled = true;
  };
  void request("/upload", { method: "POST", body: new FormData(), timeout: false }).then(settle, settle);

  await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS * 10);
  expect(settled).toBe(false);
  expect(lastInit().signal).toBeUndefined();
  expect(vi.getTimerCount()).toBe(0);
});

test("an answer that started stops the clock", async () => {
  vi.useFakeTimers();
  // The answer's shape only: a real Response may read its body on a timer, and the timers here are fake.
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, status: 200, text: async () => '{"ok":true}' })),
  );
  expect(await request("/x")).toEqual({ ok: true });
  // Nothing is left to fire once the headers are in: a long body is read without a clock.
  expect(vi.getTimerCount()).toBe(0);
});

test("the caller's own cancel stays the caller's: an AbortError, not a timeout", async () => {
  hang();
  const control = new AbortController();
  const failed = fail(request("/poll", { signal: control.signal }));
  control.abort();
  const err = await failed;
  expect(err.name).toBe("AbortError");
  expect(describeError(err, (key) => key, "fb")).toBe("fb");

  // Cancelled before the call was made: it never waits.
  expect((await fail(request("/poll", { signal: control.signal }))).name).toBe("AbortError");
});
