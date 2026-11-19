/**
 * /impersonate — where an operator's handover becomes a session.
 *
 * The token used to arrive in the query (`?token=…`), which every proxy
 * between the browser and the platform writes to its access log. It arrives in
 * the fragment now, which no server is sent. What is held here: the fragment
 * is read, a link built before this release (the query) still works, and
 * either way the address has lost the token before the token is spent — with
 * `replaceState`, so the page is not loaded a second time.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";

// `t` is a NEW function on every render — what a dictionary that loads late does to the page's effect.
vi.mock("@/shared/i18n", () => ({
  useI18n: () => ({ locale: "mn", t: (key: string) => key }),
}));

const stub = vi.hoisted(() => ({ redeem: vi.fn() }));
vi.mock("@/features/auth/api", () => ({ redeemImpersonation: stub.redeem }));

import ImpersonatePage from "@/app/(auth)/impersonate/page";
import { takeHandoverToken } from "@/features/auth/handover-token";

/** The address as it stood when the token was spent. */
let addressWhenSpent = "";

beforeEach(() => {
  addressWhenSpent = "";
  stub.redeem.mockReset();
  // Never answers: the page stays on «starting» and jsdom is not asked to navigate.
  stub.redeem.mockImplementation(() => {
    addressWhenSpent = window.location.href;
    return new Promise<void>(() => {});
  });
});

test("the token is read from the fragment, and the address has lost it before it is spent", async () => {
  window.history.replaceState(null, "", "/impersonate#token=abc123");
  const replaced = vi.spyOn(window.history, "replaceState");

  render(<ImpersonatePage />);
  await act(async () => {});

  expect(stub.redeem).toHaveBeenCalledTimes(1);
  expect(stub.redeem).toHaveBeenCalledWith("abc123");
  expect(replaced).toHaveBeenCalledWith(null, "", "/impersonate");
  expect(new URL(addressWhenSpent).hash).toBe("");
  expect(addressWhenSpent).not.toContain("abc123");
  expect(window.location.hash).toBe("");
  expect(screen.getByText("auth.message.impersonation_starting")).toBeTruthy();
});

test("a link built before this release still works: the query is read, and removed", async () => {
  window.history.replaceState(null, "", "/impersonate?token=old456");
  const replaced = vi.spyOn(window.history, "replaceState");

  render(<ImpersonatePage />);
  await act(async () => {});

  expect(stub.redeem).toHaveBeenCalledWith("old456");
  expect(replaced).toHaveBeenCalledWith(null, "", "/impersonate");
  expect(addressWhenSpent).not.toContain("old456");
  expect(window.location.search).toBe("");
});

test("the token is spent once, though a re-render remakes t and the address is empty by then", async () => {
  window.history.replaceState(null, "", "/impersonate#token=abc123");

  const { rerender } = render(<ImpersonatePage />);
  await act(async () => {});
  rerender(<ImpersonatePage />);
  await act(async () => {});

  expect(stub.redeem).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("auth.message.link_dead")).toBeNull();
});

test("an address with no token spends nothing and says the link is dead", async () => {
  window.history.replaceState(null, "", "/impersonate");

  render(<ImpersonatePage />);
  await act(async () => {});

  expect(stub.redeem).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toBe("auth.message.link_dead");
});

test("the fragment wins over the query, and both leave the address", () => {
  window.history.replaceState(null, "", "/impersonate?token=old456#token=abc123");

  expect(takeHandoverToken()).toBe("abc123");
  expect(window.location.pathname).toBe("/impersonate");
  expect(window.location.search).toBe("");
  expect(window.location.hash).toBe("");
  // Read once: the second reading finds nothing.
  expect(takeHandoverToken()).toBe("");
});
