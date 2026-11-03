/**
 * Signing out (src/shell/sign-out.ts): in a browser, the landing; in an app,
 * the app's own sign-in (auth.reLogin), never the landing inside its window.
 */
import { afterEach, expect, test, vi } from "vitest";

vi.mock("@/shell/api", () => ({ api: { logout: vi.fn(async () => ({})) } }));
vi.mock("@/shell/access", () => ({ resetAccess: vi.fn() }));
vi.mock("@/shell/tenant-choices", () => ({ forgetTenants: vi.fn() }));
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
