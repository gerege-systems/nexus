// @vitest-environment node

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "vitest";

import { describeError } from "@/shared/api/error";
import { ApiError, refusal } from "@/shared/api/request";

const t = (key: string) => key;

// The 503 a write gets while Maintenance is on, as the backend's own test pins it
// (backend/internal/workspace/auth/me_contract_test.go): one file, read by both sides.
const fixtures = join(import.meta.dirname, "..", "..", "backend", "internal", "workspace", "auth", "testdata");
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
