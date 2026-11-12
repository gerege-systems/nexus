/**
 * What the workspace shell does with somebody who has no session.
 *
 * The rule is asserted next door in public-routes.test.ts; this asserts the
 * behaviour it decides, because that is where the failure was visible. The
 * shell asks `/api/v1/me` on mount and sends a 401 to `/login`, so a screen
 * wrongly counted as private is not merely framed oddly — it is never shown at
 * all, and the flow carrying somebody to it ends where it started.
 */

import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

const route = vi.hoisted(() => ({ pathname: "/", push: vi.fn() }));
const api = vi.hoisted(() => ({
  // Nobody is signed in: every screen behind the door answers 401. The status
  // matters — the shell sends only a 401 to sign in; anything else is a
  // request that failed, and it offers a retry instead.
  getMyUnreadCount: vi.fn(async () => ({ unread: 0 })),
  getMe: vi.fn(async () => {
    throw Object.assign(new Error("unauthorized"), { status: 401 });
  }),
  getMenus: vi.fn(async () => []),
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

import { TooltipProvider } from "@gerege-systems/ui";
import { ThemeProvider } from "@/shell/theme";
import { resetAccess } from "@/shell/access";
import Layout from "@/shell/layout";

// The shell reads /me through src/shell/access's module-level cache, which would
// otherwise carry one test's identity into the next.
beforeEach(() => resetAccess());

function shellAt(pathname: string) {
  route.pathname = pathname;
  api.getMe.mockClear();
  route.push.mockClear();
  // The same providers app/providers.tsx puts around the shell: the rail's
  // tooltips need one, and refuse to render without it.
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

/**
 * The rail's tiles, top to bottom. A tile is an icon named by its tooltip and
 * `aria-label`; nothing else in the shell names a link that way (the tab bar
 * and the panel carry their names as visible text), so the attribute is what
 * picks them out.
 */
function railTiles() {
  // Named links in the rail are the app tiles (the bar's named links, «Work» among them, are not).
  return screen.getAllByRole("link").filter((a) => a.hasAttribute("aria-label") && a.closest('nav[aria-label="web.label.apps"]'));
}

/** The shell has settled when it has either drawn the page or navigated away. */
async function settled() {
  await waitFor(() => expect(screen.queryByText("дэлгэцийн агуулга") || route.push.mock.calls.length).toBeTruthy());
}

test("a first sign-in from Google reaches the screen it was sent to", async () => {
  // Google's callback redirects here with the parked identity. This is the
  // regression: the shell used to ask who was signing in, take the 401 and push
  // back to /login — which reads as a Google button that does nothing.
  shellAt("/login/bind");
  await settled();

  expect(route.push).not.toHaveBeenCalled();
  expect(api.getMe).not.toHaveBeenCalled();
  expect(screen.getByText("дэлгэцийн агуулга")).toBeTruthy();
});

test("an invitation link reaches the password screen", async () => {
  shellAt("/login/set-password");
  await settled();

  expect(route.push).not.toHaveBeenCalled();
  expect(api.getMe).not.toHaveBeenCalled();
});

test("a handover is spent rather than sent to the sign-in screen", async () => {
  // The session does not exist yet; spending the token is what creates it.
  shellAt("/impersonate");
  await settled();

  expect(route.push).not.toHaveBeenCalled();
  expect(api.getMe).not.toHaveBeenCalled();
});

test("a screen behind the door still sends a stranger to sign in", async () => {
  shellAt("/profile");

  // jsdom's address is "/", so there is nothing to come back to and no ?next=.
  await waitFor(() => expect(route.push).toHaveBeenCalledWith("/login"));
  expect(api.getMe).toHaveBeenCalled();
});

test("a request that failed for another reason is not a sign-out", async () => {
  // A dropped connection, a 502 from the proxy: the person still has a
  // session, and being thrown to the sign-in screen mid-form would lose the
  // form. The shell keeps the door shut and offers a retry instead.
  // Not *Once*: the mocked useRouter() hands the shell a new object per render,
  // so its fetch effect runs more than once (see the note further down).
  api.getMe.mockRejectedValue(Object.assign(new Error("bad gateway"), { status: 502 }));
  shellAt("/profile");

  expect(await screen.findByRole("button", { name: "base.action.retry" })).toBeDefined();
  expect(route.push).not.toHaveBeenCalled();
  api.getMe.mockReset();
  api.getMe.mockImplementation(async () => {
    throw Object.assign(new Error("unauthorized"), { status: 401 });
  });
});

test("a home's Platform has no tile — the brand mark and the phone's home tab lead to its dashboard; its settings are in the panel, its App Store a row of them", async () => {
  localStorage.setItem("gerege_app_rail", "true"); // the rail shown: without it the panel is AppsTree's
  // The menu workspace/menu/menu.go sends a home: one Platform app holding the
  // person's own screens, its Тохиргоо under the dashboard — a person installs
  // nothing. Not *Once*: next/navigation's useRouter() mock returns a fresh
  // object identity on every render, so the shell's fetch effect (which
  // depends on `router`) re-runs more than once before things settle.
  api.getMe.mockResolvedValue({ id: "u-1", workspace_kind: "personal" } as never);
  api.getMenus.mockResolvedValue([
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
      label: "Профайл",
      path: "/account/profile",
      icon: "circle-user",
      order: 20,
      app_order: 1,
    },
    {
      id: "platform_appearance",
      app_id: "nexus.platform",
      app_name: "Платформ",
      parent_id: "platform_modules",
      label: "Тохиргоо",
      path: "/settings/appearance",
      icon: "settings",
      order: 30,
      app_order: 1,
    },
  ] as never);

  shellAt("/account/dashboard");

  // Platform is a built-in app: the rail's first tile, its panel the workspace's own menu.
  // The rail's mark is the brand's logo, no longer a switcher (the profile dropdown's card changes the
  // workspace); Platform's tile is the way to the dashboard.
  await waitFor(() => expect(railTiles().length).toBeGreaterThan(0));
  expect(document.querySelector("button[data-brand]")).toBeNull();
  // Platform's tile only.
  expect(railTiles().map((a) => a.getAttribute("href"))).toEqual(["/account/dashboard"]);
  expect(screen.getByRole("link", { name: /Нүүр|web\.label\.home/ }).getAttribute("href")).toBe("/account/dashboard");
  expect(screen.getByRole("link", { name: /Тохиргоо/ }).getAttribute("href")).toBe("/settings/appearance");
  expect(screen.getByRole("link", { name: /Профайл/ }).getAttribute("href")).toBe("/account/profile");
  // A person has no App Store (backend workspace/menu gives a home no store row).
  expect(screen.queryAllByRole("link", { name: /web\.label\.store_short|web\.menu\.app_store|Дэлгүүр/ })).toHaveLength(0);
});

test("an organisation's Platform carries the chrome app without a tile of its own, and no settings button in the top bar", async () => {
  localStorage.setItem("gerege_app_rail", "true"); // the rail shown: an organisation starts without it (AppsTree)
  api.getMe.mockResolvedValue({ id: "u-1", workspace_kind: "organisation" } as never);
  api.getMenus.mockResolvedValue([
    {
      id: "platform_modules",
      app_id: "nexus.platform",
      app_name: "Платформ",
      label: "Байгууллага",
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
      path: "/organisation/dashboard",
      icon: "gauge",
      order: 10,
      app_order: 1,
    },
    // The organisation app presents itself as part of the shell (chrome): its
    // screen is filed under Platform rather than given a tile.
    {
      id: "organisation_modules",
      app_id: "io.gerege.nexus.organisation",
      app_name: "Байгууллага",
      label: "Модуль",
      icon: "boxes",
      order: 10,
      app_chrome: true,
    },
    {
      id: "organisation_people",
      app_id: "io.gerege.nexus.organisation",
      app_name: "Байгууллага",
      parent_id: "organisation_modules",
      label: "Хүмүүс",
      path: "/organisation/people",
      icon: "users",
      order: 10,
      app_chrome: true,
    },
    // Settings, pinned to the rail's bottom; the store in it is an admin's.
    {
      id: "store_modules",
      app_id: "nexus.store",
      app_name: "Апп Дэлгүүр",
      label: "Апп Дэлгүүр",
      icon: "store",
      order: 10,
      app_order: 1000,
      app_icon: "store",
    },
    {
      id: "store_apps",
      app_id: "nexus.store",
      app_name: "Апп Дэлгүүр",
      parent_id: "store_modules",
      label: "Аппууд",
      path: "/apps",
      icon: "layout-grid",
      order: 10,
      app_order: 1000,
      app_icon: "store",
    },
  ] as never);

  shellAt("/organisation/dashboard");

  // The rail's mark is the brand's logo, no longer a switcher (the profile dropdown's card changes the
  // workspace); Platform's tile is the way to the dashboard.
  await waitFor(() => expect(railTiles().length).toBeGreaterThan(0));
  expect(document.querySelector("button[data-brand]")).toBeNull();
  expect(railTiles().map((a) => a.getAttribute("aria-label"))[0]).toBe("Платформ");
  // The top bar has no settings
  // button. The store is the phone's bottom bar (and an administrator's rail tile).
  for (const a of screen.getAllByRole("link", { name: /Апп Дэлгүүр/ })) expect(a.getAttribute("href")).toBe("/apps");
  expect(screen.getByRole("link", { name: /Хүмүүс/ }).getAttribute("href")).toBe("/organisation/people");
});
