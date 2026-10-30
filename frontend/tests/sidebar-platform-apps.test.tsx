/**
 * Platform's panel holds every installed app's groups between its own two —
 * «Миний гэр», the apps, then «Тохиргоо» — and an app's own screen shows only
 * that app's menu.
 */

import { beforeEach, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";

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
  render(
    <ThemeProvider>
      <TooltipProvider>
        <Layout>
          <p>дэлгэц</p>
        </Layout>
      </TooltipProvider>
    </ThemeProvider>,
  );
  await screen.findByText("дэлгэц");
};

test("Platform's panel puts the app's groups between its own two", async () => {
  nav.path = "/account/dashboard";
  await draw();
  await screen.findAllByText("Чөлөөний бүртгэл");
  const headings = screen.getAllByText(/^(Миний гэр|Чөлөөний бүртгэл|Тохиргоо)$/).map((node) => node.textContent);
  expect(headings.indexOf("Чөлөөний бүртгэл")).toBeGreaterThan(headings.indexOf("Миний гэр"));
  expect(headings.lastIndexOf("Тохиргоо")).toBeGreaterThan(headings.lastIndexOf("Чөлөөний бүртгэл"));
});

test("an app's screen shows only that app's menu", async () => {
  nav.path = "/apps/leave";
  await draw();
  await screen.findAllByText("Хүсэлтүүд");
  expect(screen.queryByText("Ерөнхий")).toBeNull();
});

test("an app's settings row is in Platform's «Тохиргоо», its inbox in no menu", async () => {
  nav.path = "/account/dashboard";
  await draw();
  await screen.findAllByText("Чөлөөний дүрэм");
  const order = screen
    .getAllByText(/^(Тохиргоо|Ерөнхий|Чөлөөний дүрэм|Чөлөөний бүртгэл)$/)
    .map((node) => node.textContent)
    .filter((text, i, all) => all.indexOf(text) === i);
  expect(order.indexOf("Чөлөөний дүрэм")).toBeGreaterThan(order.indexOf("Ерөнхий"));
  expect(screen.queryByText("Ирсэн чөлөө")).toBeNull();
});
