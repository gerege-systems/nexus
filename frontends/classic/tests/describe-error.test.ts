// @vitest-environment node

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "vitest";

import { describeCode, describeError, errorStatus, isUnauthorized } from "@/shared/api/error";
import { ApiError, Unauthorized, refusal } from "@/shared/api/request";
import { coreDictionary } from "@/shared/i18n/core";

const t = (key: string) => key;

// The 503 a write gets while Maintenance is on, as the backend's own test pins it
// (backend/internal/workspace/auth/me_contract_test.go): one file, read by both sides.
const fixtures = join(import.meta.dirname, "..", "..", "..", "backend", "internal", "workspace", "auth", "testdata");
const maintenanceRefusal = readFileSync(join(fixtures, "maintenance_refusal.json"), "utf8");

test("a write refused during Maintenance shows the server's message, not the server-fault line", async () => {
  const refused = await refusal(new Response(maintenanceRefusal, { status: 503 }));
  const message: unknown = JSON.parse(maintenanceRefusal).error;
  expect(message).toBeTruthy();
  expect(describeError(refused, t, "fb")).toBe(message);
});

test("every other 5xx is the server-fault line, whatever it says", () => {
  const shed = new ApiError("too many requests", 503, undefined, { error: "too many requests" });
  const lifted = new ApiError("lifted", 503, undefined, { error: "lifted", maintenance: { active: false, message: "" } });
  const fault = new ApiError("deadlock detected", 500, undefined, { error: "deadlock detected", maintenance: { active: true } });
  for (const failure of [shed, lifted, fault]) {
    expect(describeError(failure, t, "fb")).toBe("base.error.server");
  }
});

test("a refusal with no server message shows the screen's fallback", () => {
  expect(describeError(new ApiError("request failed with 413", 413), t, "fb")).toBe("fb");
});

test("a message the server sent still shows", () => {
  expect(describeError(new ApiError("the code was not right", 400, undefined, { error: "the code was not right" }), t, "fb")).toBe(
    "the code was not right",
  );
});

test("a status the platform can explain reads as its own line, never as the API's text", () => {
  const lines: [number, string][] = [
    [401, "base.error.unauthorized"],
    [403, "base.error.forbidden"],
    [404, "base.error.not_found"],
    [409, "base.error.conflict"],
    [429, "base.error.rate_limited"],
  ];
  for (const [status, line] of lines) {
    // The API writes for a log ("unauthorized", "your role may not use this app"); the screen's own fallback loses too.
    expect(describeError(new ApiError("written for a log", status, undefined, { error: "written for a log" }), t, "fb")).toBe(line);
  }
});

test("an ended session is told apart from every other failure", () => {
  expect(isUnauthorized(new Unauthorized("unauthorized"))).toBe(true);
  expect(isUnauthorized(new ApiError("forbidden", 403))).toBe(false);
  // The network failing is not the session ending: the shell offers a retry for this one, not the sign-in screen.
  expect(isUnauthorized(new TypeError("Failed to fetch"))).toBe(false);
  expect(isUnauthorized(null)).toBe(false);
  expect(errorStatus(new ApiError("gone", 404))).toBe(404);
  expect(errorStatus({ status: "404" })).toBeUndefined();
  expect(errorStatus(undefined)).toBeUndefined();
});

test("a code the platform sends is more specific than the status it rides on", () => {
  const closed = new ApiError("forbidden", 403, "sign_in_method_disabled");
  expect(describeCode(closed, t)).toBe("auth.message.sign_in_method_disabled");
  expect(describeError(closed, t, "fb")).toBe("auth.message.sign_in_method_disabled");
  // A code nobody has written a sentence for is its status again.
  const unknown = new ApiError("forbidden", 403, "a_code_from_next_year");
  expect(describeCode(unknown, t)).toBeUndefined();
  expect(describeError(unknown, t, "fb")).toBe("base.error.forbidden");
});

test("a code that is only a name every object has is not a sentence", () => {
  // The code is whatever the answering service wrote. Looked up without care, "constructor" finds Object's own.
  for (const code of ["constructor", "toString", "hasOwnProperty", "__proto__"]) {
    const refused = new ApiError("no", 403, code);
    expect(describeCode(refused, t)).toBeUndefined();
    expect(describeError(refused, t, "fb")).toBe("base.error.forbidden");
  }
});

test("a request that never reached the server is the network line; anything else is the screen's fallback", () => {
  expect(describeError(new TypeError("Failed to fetch"), t, "fb")).toBe("base.error.network");
  expect(describeError(new Error("NetworkError when attempting to fetch resource."), t, "fb")).toBe("base.error.network");
  expect(describeError(new Error("Load failed"), t, "fb")).toBe("base.error.network");
  expect(describeError(new Error("boom"), t, "fb")).toBe("fb");
  expect(describeError(new Error("boom"), t)).toBe("base.message.error");
  expect(describeError(undefined, t)).toBe("base.message.error");
});

test("every sentence a failure can be answered with is in the dictionary, in both languages", () => {
  // To the compiler these keys are strings (an app's key may be any string), so a typo would be shown as the key itself.
  const source = readFileSync(join(import.meta.dirname, "..", "src", "shared", "api", "error.ts"), "utf8");
  const keys = [...new Set([...source.matchAll(/"([a-z_]+(?:\.[a-z0-9_]+)+)"/g)].map((match) => match[1]))];
  expect(keys.length).toBeGreaterThan(20);
  const dictionary = coreDictionary as Record<string, Partial<Record<"mn" | "en", string>> | undefined>;
  expect(keys.filter((key) => !dictionary[key]?.mn || !dictionary[key]?.en)).toEqual([]);
});
