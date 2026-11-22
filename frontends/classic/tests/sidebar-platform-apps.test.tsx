/**
 * Platform's panel holds every installed app's groups between its own two —
 * «Миний гэр», the apps, then «Тохиргоо» — and an app's own screen shows only
 * that app's menu.
 */

import { beforeEach, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const nav = vi.hoisted(() => ({ path: "/account/dashboard" }));
const platform = { app_id: "nexus.platform", app_name: "Платформ", app_order: 1 };
const app = { app_id: "acme.leave", app_name: "Чөлөө", app_order: 50 };
const api = vi.hoisted(() => ({
  getMyUnreadCount: vi.fn(async () => ({ unread: 0 })),
  getMe: vi.fn(async () => ({ id: "u-1", name: "Батболд", workspace_kind: "none" })),
  getMenus: vi.fn(),
}));

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.path,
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
import Layout from "@/shell/layout";

beforeEach(() => {
  resetAccess();
  // The rail shown (the group switch's first segment); the last test takes it away.
  localStorage.setItem("gerege_app_rail", "true");
  api.getMenus.mockResolvedValue([
    { ...platform, id: "platform_modules", label: "Миний гэр", icon: "boxes", order: 10 },
    { ...platform, id: "settings_modules", label: "Тохиргоо", icon: "settings", order: 20 },
    {
      ...platform,
      id: "platform_dashboard",
      parent_id: "platform_modules",
      label: "Хянах самбар",
      path: "/account/dashboard",
      icon: "gauge",
      order: 10,
    },
    {
      ...platform,
      id: "platform_appearance",
      parent_id: "settings_modules",
      label: "Ерөнхий",
      path: "/account/settings",
      icon: "sliders-horizontal",
      order: 10,
    },
    { ...app, id: "leave_modules", label: "Чөлөөний бүртгэл", icon: "calendar", order: 10 },
    { ...app, id: "leave_list", parent_id: "leave_modules", label: "Хүсэлтүүд", path: "/apps/leave", icon: "list", order: 10 },
    // In the platform's places (MenuDefinition.Place): no row of the app's own.
    { ...app, id: "leave_inbox", place: "inbox", label: "Ирсэн чөлөө", path: "/apps/leave/inbox", icon: "inbox", order: 20 },
    { ...app, id: "leave_settings", place: "settings", label: "Чөлөөний дүрэм", path: "/apps/leave/rules", icon: "cog", order: 30 },
  ]);
  window.matchMedia = (query: string) =>
    ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList;
});

const draw = async () => {
  const view = render(
    <ThemeProvider>
      <TooltipProvider>
        <Layout>
          <p>дэлгэц</p>
        </Layout>
      </TooltipProvider>
    </ThemeProvider>,
  );
  await screen.findByText("дэлгэц");
  return view;
};

test("Platform's panel is its own menu: an app's groups are on the app's tile", async () => {
  nav.path = "/account/dashboard";
  await draw();
  await screen.findAllByText("Миний гэр");
  const headings = [...document.querySelectorAll("h3")].map((node) => node.textContent);
  expect(headings).toContain("Миний гэр");
  expect(headings).not.toContain("Чөлөөний бүртгэл");
});

test("an app's screen shows only that app's menu", async () => {
  nav.path = "/apps/leave";
  await draw();
  await screen.findAllByText("Хүсэлтүүд");
  expect(screen.queryByText("Ерөнхий")).toBeNull();
});

test("an app's settings row is in its own panel's «Тохиргоо», not Platform's", async () => {
  nav.path = "/account/dashboard";
  const first = await draw();
  await screen.findAllByText("Ерөнхий");
  expect(screen.queryByText("Чөлөөний дүрэм")).toBeNull();
  expect(screen.queryByText("Ирсэн чөлөө")).toBeNull();
  first.unmount();

  nav.path = "/apps/leave";
  await draw();
  await screen.findAllByText("Чөлөөний дүрэм");
  expect(screen.queryByText("Ерөнхий")).toBeNull();
});

test("without the rail the panel lists the bar's section: its own rows, «Удирдлага», the apps — an app's row opens its menu, and back", async () => {
  localStorage.setItem("gerege_app_rail", "false");
  nav.path = "/account/dashboard";
  const view = await draw();
  // «Нүүр»'s section: the organisation's own rows, not «Удирдлага»'s nor the apps.
  expect((await screen.findAllByText("Хянах самбар")).length).toBeGreaterThan(0);
  expect(screen.queryByRole("link", { name: /Ерөнхий/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /Чөлөө/ })).toBeNull();

  // «Удирдлага»'s section: its rows.
  nav.path = "/account/settings";
  view.unmount();
  await draw();
  expect((await screen.findAllByText("Ерөнхий")).length).toBeGreaterThan(0);

  // «Аппууд»: each app a row opening onto its menu, and back.
  nav.path = "/apps/leave";
  cleanup();
  await draw();
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: /Чөлөө/ }));
  expect(await screen.findByText("Хүсэлтүүд")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "web.action.back" }));
  expect(await screen.findByRole("button", { name: /Чөлөө/ })).toBeTruthy();
});
