/** The way back from an external app: what travels, and what is refused. */
import { expect, test } from "vitest";
import { forgetReturn, rememberReturn, withReturn } from "@/shared/return-to";

test("an external link carries only this platform's origin", () => {
  expect(withReturn("https://enotary.mn/", "https://portal.example.mn")).toBe(
    "https://enotary.mn/?nexus_return=https%3A%2F%2Fportal.example.mn",
  );
  expect(withReturn("https://enotary.mn/x?a=1", "https://portal.example.mn")).toContain("a=1&nexus_return=");
  // Plain http is not a place to send somebody back to.
  expect(withReturn("https://enotary.mn/", "http://localhost:3000")).toBe("https://enotary.mn/");
});

test("the origin survives the sign-in round trip, and only https is offered", () => {
  const store = sessionStorageStub();
  const here = { origin: "https://enotary.mn" };
  expect(rememberReturn({ ...here, search: "?nexus_return=https%3A%2F%2Fportal.example.mn%2Fmodule%2Fdocuments" }, store)).toBe(
    "https://portal.example.mn",
  );
  expect(rememberReturn({ ...here, search: "" }, store)).toBe("https://portal.example.mn");

  forgetReturn(store);
  expect(rememberReturn({ ...here, search: "" }, store)).toBeUndefined();
  expect(rememberReturn({ ...here, search: "?nexus_return=javascript:alert(1)" }, store)).toBeUndefined();
  expect(rememberReturn({ ...here, search: "?nexus_return=https%3A%2F%2Fenotary.mn" }, store)).toBeUndefined();
});

function sessionStorageStub(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    get length() {
      return m.size;
    },
  };
}
