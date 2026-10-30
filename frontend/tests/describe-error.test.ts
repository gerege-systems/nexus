// @vitest-environment node

import { expect, test } from "vitest";

import { describeError } from "@/shared/api/error";
import { ApiError } from "@/shared/api/request";

const t = (key: string) => key;

test("a refusal with no server message shows the screen's fallback", () => {
  expect(describeError(new ApiError("request failed with 413", 413), t, "fb")).toBe("fb");
});

test("a message the server sent still shows", () => {
  expect(describeError(new ApiError("the code was not right", 400, undefined, { error: "the code was not right" }), t, "fb")).toBe(
    "the code was not right",
  );
});
