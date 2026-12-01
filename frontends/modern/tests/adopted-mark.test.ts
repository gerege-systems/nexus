/**
 * The signature and stamp images a signer adopted (src/shared/adopted-mark.ts):
 * kept for the tab's session and for the person who adopted them, never in
 * localStorage, and gone when they sign out.
 */
import { afterEach, expect, test, vi } from "vitest";

vi.mock("@/shell/api", () => ({ api: { logout: vi.fn(async () => ({})) } }));
vi.mock("@/shell/access", () => ({ resetAccess: vi.fn() }));
vi.mock("@/shell/tenant-choices", () => ({ forgetTenants: vi.fn() }));
vi.mock("@/shared/pwa", () => ({ runningInstalled: () => false }));
vi.mock("@/shell/shell", () => ({ getShell: () => null, invokeShell: vi.fn(), SHELL_METHODS: { AUTH_RE_LOGIN: "auth.reLogin" } }));

import { forgetAdopted, loadAdopted, saveAdopted } from "@/shared/adopted-mark";
import { signOut } from "@/shell/sign-out";

const KEY = "esign-adopted";
const MARK = "data:image/png;base64,AAAA";

afterEach(() => {
  sessionStorage.clear();
});

test("a mark is kept in the tab's session, not in localStorage", () => {
  saveAdopted("u-1", { signature: MARK, name: "Бат" });
  expect(loadAdopted("u-1")).toEqual({ signature: MARK, name: "Бат" });
  expect(sessionStorage.getItem(KEY)).toContain(MARK);
  expect(localStorage.getItem(KEY)).toBeNull();
});

test("another person reads nothing, and neither does nobody", () => {
  saveAdopted("u-1", { signature: MARK });
  expect(loadAdopted("u-2")).toEqual({});
  expect(loadAdopted(undefined)).toEqual({});
});

test("with nobody signed in nothing is kept", () => {
  saveAdopted(undefined, { signature: MARK });
  expect(sessionStorage.getItem(KEY)).toBeNull();
});

test("forgetting removes it", () => {
  saveAdopted("u-1", { stamp: MARK });
  forgetAdopted();
  expect(loadAdopted("u-1")).toEqual({});
});

test("signing out forgets it", async () => {
  saveAdopted("u-1", { signature: MARK });
  await signOut(vi.fn());
  expect(sessionStorage.getItem(KEY)).toBeNull();
});

test("what an older version left in localStorage is removed on load", async () => {
  localStorage.setItem(KEY, JSON.stringify({ signature: MARK }));
  vi.resetModules();
  await import("@/shared/adopted-mark");
  expect(localStorage.getItem(KEY)).toBeNull();
});
