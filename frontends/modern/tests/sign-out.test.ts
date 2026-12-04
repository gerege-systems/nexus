/**
 * Signing out (src/shell/sign-out.ts): in a browser, the landing; in an app,
 * the app's own sign-in (auth.reLogin), never the landing inside its window;
 * installed from the browser (PWA), /login.
 */
import { afterEach, expect, test, vi } from "vitest";

vi.mock("@/shell/api", () => ({ api: { logout: vi.fn(async () => ({})) } }));
vi.mock("@/shell/access", () => ({ resetAccess: vi.fn() }));
vi.mock("@/shell/tenant-choices", () => ({ forgetTenants: vi.fn() }));
const installed = vi.hoisted(() => ({ current: false }));
vi.mock("@/shared/pwa", () => ({ runningInstalled: () => installed.current }));
const invokeShell = vi.hoisted(() => vi.fn());
const shell = vi.hoisted(() => ({ current: null as unknown }));
vi.mock("@/shell/shell", () => ({
  getShell: () => shell.current,
  invokeShell,
  SHELL_METHODS: { AUTH_RE_LOGIN: "auth.reLogin" },
}));

import { signOut } from "@/shell/sign-out";

afterEach(() => {
  shell.current = null;
  installed.current = false;
  invokeShell.mockReset();
});

test("a browser lands on the home page", async () => {
  const replace = vi.fn();
  await signOut(replace);
  expect(replace).toHaveBeenCalledWith("/");
  expect(invokeShell).not.toHaveBeenCalled();
});

test("an app takes the person back to its own sign-in", async () => {
  shell.current = { formFactor: "desktop" };
  invokeShell.mockResolvedValue({ ok: true });
  const replace = vi.fn();
  await signOut(replace);
  expect(invokeShell).toHaveBeenCalledWith("auth.reLogin");
  expect(replace).not.toHaveBeenCalled();
});

test("installed from the browser, it opens the sign-in, not the landing", async () => {
  installed.current = true;
  const replace = vi.fn();
  await signOut(replace);
  expect(replace).toHaveBeenCalledWith("/login");
});

test("a logout the server did not confirm keeps the person where they are", async () => {
  const { api } = await import("@/shell/api");
  vi.mocked(api.logout).mockRejectedValueOnce(new Error("offline")).mockRejectedValueOnce(new Error("offline"));
  const replace = vi.fn();
  const onFail = vi.fn();
  expect(await signOut(replace, onFail)).toBe(false);
  expect(onFail).toHaveBeenCalled();
  expect(replace).not.toHaveBeenCalled();
});

test("a 401 means the session had already ended", async () => {
  const { api } = await import("@/shell/api");
  const { Unauthorized } = await import("@/shared/api/request");
  vi.mocked(api.logout).mockRejectedValueOnce(new Unauthorized("gone"));
  const replace = vi.fn();
  expect(await signOut(replace)).toBe(true);
  expect(replace).toHaveBeenCalledWith("/");
});
