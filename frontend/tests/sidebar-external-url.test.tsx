/**
 * A sidebar entry's external_url is an app manifest's word, and it lands in an
 * `<a href>`. Only http(s) may: a `javascript:` address there is script run by
 * whoever clicks the menu.
 */

import { beforeEach, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const api = vi.hoisted(() => ({
  getMyUnreadCount: vi.fn(async () => ({ unread: 0 })),
  getMe: vi.fn(async () => ({ id: "u-1", name: "Батболд", workspace_kind: "none" })),
  getMenus: vi.fn(async () => [
    {
      id: "profile_modules",
      app_id: "nexus.profile",
      app_name: "Профайл",
      label: "Данс",
      icon: "circle-user",
      order: 10,
      app_order: 1,
      app_icon: "circle-user",
    },
    {
      id: "profile_dashboard",
      app_id: "nexus.profile",
      app_name: "Профайл",
      parent_id: "profile_modules",
      label: "Хянах самбар",
      path: "/account/dashboard",
      icon: "gauge",
      order: 10,
      app_order: 1,
    },
    {
      id: "profile_docs",
      app_id: "nexus.profile",
      app_name: "Профайл",
      parent_id: "profile_modules",
      label: "Гарын авлага",
      external_url: "https://docs.example/guide",
      icon: "book",
      order: 20,
      app_order: 1,
    },
    {
      id: "profile_evil",
      app_id: "nexus.profile",
      app_name: "Профайл",
      parent_id: "profile_modules",
      label: "Хорлонт",
      external_url: "javascript:alert(document.cookie)",
      icon: "book",
      order: 30,
      app_order: 1,
    },
    // An app whose only entry is a script address has nothing to link to.
    { id: "evil_modules", app_id: "evil.app", app_name: "Хорлонт апп", label: "Хорлонт апп", icon: "book", order: 10, app_order: 2 },
    {
      id: "evil_entry",
      app_id: "evil.app",
      app_name: "Хорлонт апп",
      parent_id: "evil_modules",
      label: "Хорлонт апп",
      external_url: "JavaScript:alert(1)",
      icon: "book",
      order: 10,
      app_order: 2,
    },
  ]),
}));

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/navigation", () => ({
  usePathname: () => "/account/dashboard",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/shared/api/messages", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/api/messages")>()),
  getUnreadMessages: vi.fn(async () => ({ count: 0 })),
}));
vi.mock("@/shell/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shell/api")>()),
  api,
}));
vi.mock("@/shell/shell", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shell/shell")>()),
  useShell: () => ({ shell: null, inShell: true }),
}));

import { TooltipProvider } from "@gerege-systems/ui";
import { ThemeProvider } from "@/shell/theme";
import { resetAccess } from "@/shell/access";
import { httpUrl } from "@/shared/external-url";
import Layout, { boardFor } from "@/shell/layout";

beforeEach(() => {
  resetAccess();
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
});

test("httpUrl keeps http(s) and drops every other scheme", () => {
  expect(httpUrl("https://docs.example/guide")).toBe("https://docs.example/guide");
  expect(httpUrl("http://docs.example")).toBe("http://docs.example/");
  expect(httpUrl("javascript:alert(1)")).toBeUndefined();
  expect(httpUrl(" JavaScript:alert(1)")).toBeUndefined();
  expect(httpUrl("data:text/html,<script>alert(1)</script>")).toBeUndefined();
  expect(httpUrl("//evil.example")).toBeUndefined();
  expect(httpUrl("/relative")).toBeUndefined();
  expect(httpUrl("")).toBeUndefined();
  expect(httpUrl(undefined)).toBeUndefined();
});

test("the sidebar links an https entry and drops a javascript: one", async () => {
  render(
    <ThemeProvider>
      <TooltipProvider>
        <Layout>
          <p>дэлгэцийн агуулга</p>
        </Layout>
      </TooltipProvider>
    </ThemeProvider>,
  );
  await screen.findByText("дэлгэцийн агуулга");

  expect((await screen.findByRole("link", { name: /Гарын авлага/ })).getAttribute("href")).toBe("https://docs.example/guide");
  expect(screen.queryByRole("link", { name: /Хорлонт/ })).toBeNull();
  for (const link of screen.queryAllByRole("link")) {
    expect(link.getAttribute("href") ?? "").not.toMatch(/^\s*javascript:/i);
  }
});

test("Classic dashboards open the board for a person in Custom (platform.dashboard or their choice)", () => {
  expect(boardFor("/account/dashboard", "board")).toBe("/account/messages");
  expect(boardFor("/organisation/dashboard", "board")).toBe("/account/messages");
  expect(boardFor("/account/profile", "board")).toBeNull();
  expect(boardFor("/account/dashboard", "core")).toBeNull();
  expect(boardFor("/account/dashboard", undefined)).toBeNull();
  // Custom is the name since 1.123; "focus" (1.122) and "board" are older values of the same choice.
  expect(boardFor("/account/dashboard", "custom")).toBe("/account/messages");
  expect(boardFor("/account/dashboard", "focus")).toBe("/account/messages");
  expect(boardFor("/organisation/dashboard", "classic")).toBeNull();
  // A distribution's own home (NEXT_PUBLIC_BOARD_HOME), and only a path on this site.
  vi.stubEnv("NEXT_PUBLIC_BOARD_HOME", "/home");
  expect(boardFor("/account/dashboard", "custom")).toBe("/home");
  expect(boardFor("/organisation/dashboard", "custom")).toBe("/home");
  for (const outside of ["//evil.mn", "https://evil.mn", "/\\evil.mn", "home"]) {
    vi.stubEnv("NEXT_PUBLIC_BOARD_HOME", outside);
    expect(boardFor("/account/dashboard", "custom")).toBe("/account/messages");
  }
  vi.unstubAllEnvs();
});
