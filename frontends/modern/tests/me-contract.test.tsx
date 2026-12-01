/**
 * /auth/me as the server sends it, read by the shell.
 *
 * The client's types are written by hand, and every other test answers
 * /auth/me in the shape the frontend expects. So when the server sent its
 * notices under "Notices", and a Maintenance window as kind "Maintenance",
 * nothing failed: the shell read `notices`, found nothing, and the banner for a
 * platform in Maintenance was never drawn.
 *
 * The answer drawn below is not written here. It is the file the backend's own
 * test holds its handler to (backend/internal/workspace/auth/me_contract_test.go),
 * so a name changed on either side of the wire fails on the other.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { beforeEach, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const route = vi.hoisted(() => ({ pathname: "/account/dashboard", push: vi.fn() }));
const api = vi.hoisted(() => ({
  getMyUnreadCount: vi.fn(async () => ({ unread: 0 })),
  // The board's frame (a person at home) counts what waits on them.
  getMyNotifications: vi.fn(async () => ({ items: [] })),
  getMe: vi.fn(),
  // A home's menu (backend workspace/menu): the fixture is a person in their own home.
  getMenus: vi.fn(async () => [
    {
      id: "platform_modules",
      app_id: "nexus.platform",
      app_name: "Платформ",
      label: "Миний гэр",
      icon: "boxes",
      order: 10,
      app_order: 1,
      app_icon: "layout-grid",
    },
    {
      id: "platform_dashboard",
      app_id: "nexus.platform",
      app_name: "Платформ",
      parent_id: "platform_modules",
      label: "Хянах самбар",
      path: "/account/dashboard",
      icon: "gauge",
      order: 10,
      app_order: 1,
    },
  ]),
}));

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
  useRouter: () => ({ push: route.push, replace: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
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

import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/shell/theme";
import { resetAccess, type Identity } from "@/shell/access";
import Layout from "@/shell/layout";

const frontend = join(import.meta.dirname, "..");
const fixtures = join(frontend, "..", "..", "backend", "internal", "workspace", "auth", "testdata");
const me: Identity = JSON.parse(readFileSync(join(fixtures, "me.json"), "utf8"));
const notices = me.notices ?? [];

/** The fields a type declares, one a line at `indent` spaces, between `from` and `to` in a source file. */
function declared(file: string, from: string, to: string, indent: number): string[] {
  const source = readFileSync(join(frontend, "src", file), "utf8");
  const start = source.indexOf(from);
  expect(start, `${file} no longer has ${from}`).not.toBe(-1);
  const block = source.slice(start, source.indexOf(to, start));
  return [...block.matchAll(new RegExp(`^ {${indent}}(\\w+)\\??:`, "gm"))].map(([, name]) => name);
}

beforeEach(() => {
  // The shell reads /me through src/shell/access's module-level cache.
  resetAccess();
  localStorage.setItem("gerege_app_rail", "true");
  api.getMe.mockResolvedValue(me);
});

test("the shell's Identity names exactly the fields /auth/me sends", () => {
  const sent = Object.keys(me).sort();
  expect(declared("shell/access.ts", "export interface Identity {", "\n}", 2).sort()).toEqual(sent);
  // The client's own copy of the type may name fewer of them, never one the server does not send.
  const typed = declared("shared/api/client.ts", "getMe: () =>", '}>("/auth/me")', 6);
  expect(typed.length).toBeGreaterThan(0);
  expect(typed.filter((name) => !sent.includes(name))).toEqual([]);
});

test("a notice is a kind the shell knows, a title and a body", () => {
  // The kinds registry.announcements allows; a Maintenance window is sent as the last of them.
  expect(notices.map((notice) => notice.kind)).toEqual(["maintenance", "warning", "info"]);
  for (const notice of notices) {
    expect(Object.keys(notice).sort()).toEqual(["body", "kind", "title"]);
  }
});

test("a Maintenance window and the announcements are drawn above the shell, the window as the read-only banner", async () => {
  render(
    <ThemeProvider>
      <TooltipProvider>
        <Layout>
          <p>дэлгэцийн агуулга</p>
        </Layout>
      </TooltipProvider>
    </ThemeProvider>,
  );

  for (const notice of notices) {
    const [title] = await screen.findAllByText(notice.title);
    const banner = title.closest('[role="status"]');
    expect(banner, `no banner around «${notice.title}»`).not.toBeNull();
    if (notice.body) {
      expect(banner?.textContent).toContain(notice.body);
    }
    // The inverted bar is the Maintenance window's alone (src/shell/platform-notices.tsx).
    expect(banner?.classList.contains("bg-foreground"), `kind ${notice.kind}`).toBe(notice.kind === "maintenance");
  }
});
