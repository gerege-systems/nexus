/**
 * The mobile drawer opens.
 *
 * On a phone the drawer is the only way to an app's menu: the bottom tab bar
 * switches apps, but the groups and screens of the current one live behind the
 * hamburger. On 2026-08-10 a stylesheet change quietly parked the drawer off
 * screen with its "open" class applied, and nothing caught it for a fortnight —
 * there was no test that opened the menu at a phone's width, and by eye it
 * read as "this app has no menu" rather than as a control that does not work.
 *
 * The drawer is a design-system Sheet now, so there is no stylesheet rule to
 * weigh; what is asserted is the behaviour itself. Below `lg` the hamburger
 * opens a dialog that carries the current app's screens, and inside the
 * native shell — where the panel is part of the layout, never an overlay —
 * there is no hamburger to press.
 */

import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const route = vi.hoisted(() => ({ pathname: "/account/dashboard", push: vi.fn() }));
const shell = vi.hoisted(() => ({ inShell: false }));
const api = vi.hoisted(() => ({
  getMyUnreadCount: vi.fn(async () => ({ unread: 0 })),
  getMyNotifications: vi.fn(async () => ({ items: [] })),
  getMe: vi.fn(async () => ({ id: "u-1", name: "Батболд", workspace_kind: "none" })),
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
    {
      id: "platform_profile",
      app_id: "nexus.platform",
      app_name: "Платформ",
      parent_id: "platform_modules",
      label: "Миний данс",
      path: "/account/profile",
      icon: "circle-user",
      order: 20,
      app_order: 1,
    },
    {
      id: "settings_modules",
      app_id: "nexus.store",
      app_name: "Тохиргоо",
      label: "Тохиргоо",
      icon: "settings",
      order: 10,
      app_order: 1000,
      app_icon: "settings",
    },
    {
      id: "settings_appearance",
      app_id: "nexus.store",
      app_name: "Тохиргоо",
      parent_id: "settings_modules",
      label: "Харагдац",
      path: "/org/settings/appearance",
      icon: "palette",
      order: 20,
      app_order: 1000,
      app_icon: "settings",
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
vi.mock("@/shell/shell", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shell/shell")>()),
  useShell: () => ({ shell: null, inShell: shell.inShell }),
}));

import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/shell/theme";
import { resetAccess } from "@/shell/access";
import Layout from "@/shell/layout";

beforeEach(() => {
  resetAccess();
  shell.inShell = false;
  // A phone: nothing is 1024px wide. jsdom has no viewport, and the shell asks
  // this to decide whether the menu button folds the panel or opens the drawer.
  window.matchMedia = (query: string) =>
    ({
      matches: !query.includes("1024"),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
});

function shellOnAPhone() {
  return render(
    <ThemeProvider>
      <TooltipProvider>
        <Layout>
          <p>дэлгэцийн агуулга</p>
        </Layout>
      </TooltipProvider>
    </ThemeProvider>,
  );
}

test("a narrow screen has no drawer: the places ride along the bottom, in the board's frame", async () => {
  // The owner, 2026-12-01: an organisation is drawn as a home is (portals/me/board) — no hamburger and no drawer;
  // a phone's places are the bar along the bottom, the open place's screens a row of tiles over the screen.
  shellOnAPhone();
  await screen.findByText("дэлгэцийн агуулга");
  expect(screen.queryByRole("button", { name: "web.action.toggle_menu" })).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.querySelector("[data-board-head]")).not.toBeNull();
  expect(document.querySelector("nav.nx-tab-pill")).not.toBeNull();
});

test("inside the native shell the panel is part of the layout, never a drawer", async () => {
  // The workarea is the native client's own chrome: it draws no header, so
  // there is no hamburger, and the rail and panel are simply on screen.
  shell.inShell = true;
  shellOnAPhone();
  await screen.findByText("дэлгэцийн агуулга");

  expect(screen.queryByRole("button", { name: "web.action.toggle_menu" })).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("link", { name: /Миний данс/ }).getAttribute("href")).toBe("/account/profile");
});
