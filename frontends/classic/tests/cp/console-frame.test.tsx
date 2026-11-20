/**
 * The console's frame: one place that decides whether anybody is signed in.
 *
 * It moved into `app/cp/layout.tsx` on 2026-08-29 because it had been inside
 * each page, and every navigation inside the console tore the whole shell down
 * and built it again — the loading state flashed, `cp.me()` was asked on every
 * screen, and the folded menu groups reset. A layout survives between the
 * routes under it, so the tests here render the frame once and change the route
 * beneath it, which is the arrangement the bug could not survive.
 */

import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({
  me: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
  // The QR door is drawn only where the server has e-ID; off unless a test says so.
  eidAvailable: vi.fn(async () => ({ enabled: false })),
  eidStart: vi.fn(async () => {
    throw new Error("no e-ID in this test");
  }),
  consoleAppMenus: vi.fn(),
  launch: vi.fn(async () => ({ launched: true, ready: true, items: [] })),
  // The alerts row's count.
  health: vi.fn(async () => ({ alerts: [] })),
  setupStatus: vi.fn(async () => ({ required: false })),
}));
const route = vi.hoisted(() => ({ pathname: "/cp", push: vi.fn(), replace: vi.fn() }));

vi.mock("@/shared/i18n", () => import("../helpers/i18n"));
const widget = vi.hoisted(() => ({ props: {} as Record<string, unknown> }));
vi.mock("@/features/auth/eid-widget", () => ({
  default: (props: Record<string, unknown>) => {
    widget.props = props;
    return <div data-testid="eid-widget" />;
  },
}));
vi.mock("@/portals/admin/console/setup-wizard", () => ({ default: () => <div data-testid="setup-wizard" /> }));
// The panel's foot asks the API's /health for the version; nothing to say here.
vi.mock("@/shell/api", () => ({ api: { platformHealth: async () => null } }));
vi.mock("@/portals/admin/console/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/portals/admin/console/api")>()),
  cp: api,
}));
vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: route.push, replace: route.replace, refresh: vi.fn(), back: vi.fn() }),
}));

import { TooltipProvider } from "@gerege-systems/ui";

import { Unauthorized } from "@/portals/admin/console/api";
import { ThemeProvider } from "@/shell/theme";
import Console, { useReloadConsoleApps } from "@/portals/admin/console/console";
import { consoleTiles } from "../helpers/fixtures";

const OPERATOR = { id: "op-me", email: "me@example.test", name: "Мөнх Оператор", role: "superadmin" as const };

beforeEach(() => {
  api.consoleAppMenus.mockResolvedValue({ apps: consoleTiles() });
});

function frame(pathname = "/cp") {
  route.pathname = pathname;
  // The rail's tiles are named by the library's Tooltip, which — as in
  // app/providers.tsx — needs the one provider near the root.
  return render(
    <ThemeProvider>
      <TooltipProvider>
        <Console>
          <p>дэлгэцийн агуулга</p>
        </Console>
      </TooltipProvider>
    </ThemeProvider>,
  );
}

test("nobody signed in is shown the door, not an error page", async () => {
  api.me.mockRejectedValue(new Unauthorized("unauthorized"));

  frame();

  expect(await screen.findByText("cp.login.title")).toBeTruthy();
  expect(screen.queryByText("дэлгэцийн агуулга")).toBeNull();
});

test("a session that cannot be read at all is also shown the door", async () => {
  // Anything other than "not signed in" — a proxy's error page, a database the
  // console cannot reach — still has to end somewhere an operator can act.
  // An error screen with no way to sign in from it is a dead end.
  api.me.mockRejectedValue(new Error("bad gateway"));
  const complained = vi.spyOn(console, "error").mockImplementation(() => {});

  frame();

  expect(await screen.findByText("cp.login.title")).toBeTruthy();
  expect(complained).toHaveBeenCalled();
});

test("the door is a landing page, and the form is on it", async () => {
  // The console's front door used to be one card on a pale screen: somebody who
  // arrived at this hostname without a session was told nothing about what was
  // behind it. It is now the platform's own landing page with the form in the
  // hero, so the two have to be true at once — the argument is there, and the
  // form is still reachable without scrolling past it.
  api.me.mockRejectedValue(new Unauthorized("unauthorized"));

  frame();

  // The form, unchanged.
  expect(await screen.findByLabelText("cp.field.email")).toBeTruthy();
  // The authenticator code, as six boxes under the field's name.
  expect(screen.getByRole("group", { name: "cp.field.code" })).toBeTruthy();
  expect(screen.getAllByLabelText(/-р орон$/)).toHaveLength(6);
  expect(screen.getByRole("button", { name: "cp.action.sign_in" })).toBeTruthy();
  // No e-ID on this server: the card is the password alone, without tabs.
  expect(screen.queryAllByRole("tab")).toHaveLength(0);

  // And the page around it: what the console does, how it starts, who may do
  // what, and the audit written with every change.
  expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("нэг консолоос");
  for (const id of ["start", "features", "trust", "roles", "signin"]) {
    expect(document.getElementById(id)).toBeTruthy();
  }
  for (const role of ["superadmin", "operator", "support", "auditor"]) {
    expect(screen.getAllByText(role).length).toBeGreaterThan(0);
  }
});

test("a refused sign-in says one thing and takes the code away", async () => {
  api.me.mockRejectedValue(new Unauthorized("unauthorized"));
  api.signIn.mockRejectedValue(new Error("invalid credentials"));
  const person = userEvent.setup();

  frame();
  await screen.findByText("cp.login.title");

  await person.type(screen.getByLabelText("cp.field.email"), "me@example.test");
  await person.type(screen.getByLabelText("cp.field.password"), "hunter2");
  const boxes = screen.getAllByLabelText(/-р орон$/) as HTMLInputElement[];
  // Typed into the first box, the digits walk across all six.
  await person.type(boxes[0], "111111");
  expect(boxes.map((box) => box.value).join("")).toBe("111111");
  await person.click(screen.getByRole("button", { name: "cp.action.sign_in" }));

  // Which of the three was wrong is deliberately not said — the API does not
  // distinguish them either, and a console that does is an oracle.
  expect(await screen.findByText("cp.login.failed")).toBeTruthy();
  expect(screen.queryByText("invalid credentials")).toBeNull();
  // A one-time code is spent whether or not it worked; leaving it in the box
  // invites a second attempt with a value that cannot succeed.
  expect(boxes.map((box) => box.value).join("")).toBe("");
});

test("a signed-in operator gets the page, and the frame asks once", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });

  frame();

  expect(await screen.findByText("дэлгэцийн агуулга")).toBeTruthy();
  expect(screen.getAllByText(OPERATOR.name).length).toBeGreaterThan(0);
  expect(api.me).toHaveBeenCalledTimes(1);
});

test("the core's apps are one panel, and the route's own entry is the one lit", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });

  frame("/cp/ops/alerts");
  await screen.findByText("дэлгэцийн агуулга");

  // Both "/cp" and "/cp/ops/alerts" prefix-match this route; the longest wins.
  expect(screen.getByRole("link", { name: "cp.section.alerts" }).getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("link", { name: "cp.section.health" }).getAttribute("aria-current")).toBeNull();
  // Platform and Ops are the console's ground, not apps: neither has a tile.
  expect(screen.queryByRole("link", { name: "cp.app.platform" })).toBeNull();
  expect(screen.queryByRole("link", { name: "cp.app.ops" })).toBeNull();
});

test("the front page's entry is exact, so it does not light on every screen", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });

  // A route inside the console's own app, so the panel holding both entries is
  // the one on screen.
  frame("/cp/audit");
  await screen.findByText("дэлгэцийн агуулга");

  const health = screen.getByRole("link", { name: "cp.section.health" });
  expect(health.getAttribute("aria-current")).toBeNull();
  expect(screen.getByRole("link", { name: "cp.section.audit" }).getAttribute("aria-current")).toBe("page");
});

test("a group folded in a previous session comes back folded", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });
  // The panel groups by core app, so a group is remembered by the app's id.
  localStorage.setItem("gerege_cp_sidebar_groups", JSON.stringify(["nexus.console.ops"]));

  frame();
  await screen.findByText("дэлгэцийн агуулга");

  expect(await screen.findByRole("button", { name: "cp.app.ops", expanded: false })).toBeTruthy();
  // A folded group's destinations are inert, so Tab cannot walk into one.
  expect(screen.getByRole("link", { name: "cp.section.alerts" }).closest("[inert]")).toBeTruthy();
  expect(screen.getByRole("button", { name: "cp.app.platform", expanded: true })).toBeTruthy();
  // The health is also Хянах самбар's third tab over /cp (portals/admin/console/dashboard-tabs).
  expect(screen.getAllByRole("link", { name: "cp.section.health" }).length).toBeGreaterThan(0);
});

test("half-written storage does not take the console down with it", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });
  localStorage.setItem("gerege_cp_sidebar_groups", "{not json");

  frame();

  expect(await screen.findByText("дэлгэцийн агуулга")).toBeTruthy();
  expect(screen.getByRole("button", { name: "cp.app.platform", expanded: true })).toBeTruthy();
});

test("search finds a destination in the other app and goes there", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });
  const person = userEvent.setup();

  frame("/cp");
  await screen.findByText("дэлгэцийн агуулга");

  // The console's own app is showing; the search reaches the whole console,
  // which is the point of it.
  await person.type(screen.getByPlaceholderText("web.view.search_placeholder"), "cp.section.backups");
  await person.click(await screen.findByRole("button", { name: /cp\.section\.backups/ }));

  expect(route.push).toHaveBeenCalledWith("/cp/ops/backups");
});

test("a catalogue app's tile prints its own words and its icon by name", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });
  api.consoleAppMenus.mockResolvedValue({
    apps: [
      ...consoleTiles(),
      {
        id: "mn.gerege.ca",
        label: "Gerege CA",
        literal: true,
        icon: "fingerprint",
        order: 100,
        sections: [{ id: "mn.gerege.ca.home", label: "Тойм", items: [{ href: "/cp/apps/ca", label: "Самбар", icon: "gauge" }] }],
      },
    ],
  });

  frame("/cp/apps/ca");
  await screen.findByText("дэлгэцийн агуулга");

  expect(screen.getByRole("link", { name: "Gerege CA" }).getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("link", { name: "Самбар" })).toBeTruthy();
});

test("when the apps cannot be read the console still opens, on the store under Settings", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });
  api.consoleAppMenus.mockRejectedValue(new Error("down"));

  frame();
  await screen.findByText("дэлгэцийн агуулга");

  // The platform is not drawn from memory; only the store is.
  expect(screen.queryByRole("link", { name: "cp.app.platform" })).toBeNull();
  expect(screen.getByRole("link", { name: "cp.apps.title" }).getAttribute("href")).toBe("/cp/apps");
});

test("a tile with no sections does not lock the console up", async () => {
  // The store already refuses to hand out a tile with nowhere to go, but the
  // console must not trust that: a tile whose sections came back null (an
  // empty Go slice marshals as null) must not throw inside load() and strand
  // the operator on the sign-in form forever.
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });
  api.consoleAppMenus.mockResolvedValue({
    apps: [
      ...consoleTiles(),
      {
        id: "mn.gerege.empty",
        label: "Empty",
        literal: true,
        icon: "package",
        order: 100,
        sections: null as unknown as [],
      },
    ],
  });

  frame();

  expect(await screen.findByText("дэлгэцийн агуулга")).toBeTruthy();
  // Settings is the panel's last group, as an organisation's «Тохиргоо» is: each of
  // its screens a row, the App Store last — not a tile.
  expect(screen.getByRole("link", { name: "cp.section.config" }).getAttribute("href")).toBe("/cp/config");
  expect(screen.getByRole("link", { name: "cp.apps.title" }).getAttribute("href")).toBe("/cp/apps");
  expect(screen.queryByRole("link", { name: "web.label.store_short" })).toBeNull();
});

test("with e-ID configured, e-ID is the sign-in on the console's routes and the password form opens on request", async () => {
  api.me.mockRejectedValue(new Unauthorized("unauthorized"));
  api.eidAvailable.mockResolvedValueOnce({ enabled: true });

  frame();

  // Two tabs; the password one first, as the design draws it. The widget is
  // mounted only once its tab is open, and then inline — the QR in the card.
  expect(await screen.findAllByRole("tab")).toHaveLength(2);
  expect(screen.getByLabelText("cp.field.email")).toBeTruthy();
  expect(screen.queryByTestId("eid-widget")).toBeNull();
  await userEvent.setup().click(screen.getByRole("tab", { name: "e-ID Mongolia" }));
  expect(screen.getByTestId("eid-widget")).toBeTruthy();
  expect(widget.props).toMatchObject({ options: { inline: true } });
  expect(screen.queryByLabelText("cp.field.email")).toBeNull();
  expect(widget.props).toMatchObject({
    api: "/api/platform/v1",
    kind: "cp-signin",
    options: { startPath: "/session/eid/start", pollPath: "/session/eid", qrPath: "/session/eid/qr", registration: false },
  });
});

test("the rail is read again when a page asks, so an app switched in the store appears at once", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });
  function Store() {
    const reload = useReloadConsoleApps();
    return (
      <button type="button" onClick={() => void reload()}>
        switch
      </button>
    );
  }
  route.pathname = "/cp/apps";
  render(
    <ThemeProvider>
      <TooltipProvider>
        <Console>
          <Store />
        </Console>
      </TooltipProvider>
    </ThemeProvider>,
  );
  await screen.findByRole("button", { name: "switch" });
  expect(screen.queryByRole("link", { name: "Fresh app" })).toBeNull();

  api.consoleAppMenus.mockResolvedValue({
    apps: [
      ...consoleTiles(),
      {
        id: "mn.gerege.fresh",
        label: "Fresh app",
        literal: true,
        icon: "package",
        order: 100,
        sections: [{ id: "fresh", label: "Fresh app", items: [{ href: "/cp/apps/fresh", label: "Fresh app", icon: "package" }] }],
      },
    ],
  });
  await userEvent.click(screen.getByRole("button", { name: "switch" }));

  expect((await screen.findAllByRole("link", { name: "Fresh app" })).length).toBeGreaterThan(0);
});

test("while the site is closed the front page is getting started and every screen says so", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });
  api.launch.mockResolvedValueOnce({ launched: false, ready: false, items: [] });
  route.replace.mockClear();

  frame("/cp");
  await screen.findByText("дэлгэцийн агуулга");

  expect(await screen.findByRole("link", { name: /cp\.start\.banner/ })).toBeTruthy();
  expect(route.replace).toHaveBeenCalledWith("/cp/start");
});

test("while the site is closed, choosing the Platform tile later still opens its front page", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });
  api.launch.mockResolvedValueOnce({ launched: false, ready: false, items: [] });
  route.replace.mockClear();

  const view = frame("/cp/people");
  await screen.findByRole("link", { name: /cp\.start\.banner/ });

  // The operator picks Platform, whose first screen is the front page: the
  // redirect is for arriving, not for every visit, or Platform cannot be opened.
  route.pathname = "/cp";
  view.rerender(
    <ThemeProvider>
      <TooltipProvider>
        <Console>
          <p>дэлгэцийн агуулга</p>
        </Console>
      </TooltipProvider>
    </ThemeProvider>,
  );
  await screen.findByText("дэлгэцийн агуулга");
  expect(route.replace).not.toHaveBeenCalledWith("/cp/start");
});

test("getting started leads Platform while the site is closed, and is gone once it opens", async () => {
  const tiles = consoleTiles();
  tiles[0].sections = [
    { id: "cp.group.start", label: "cp.group.start", items: [{ href: "/cp/start", label: "cp.section.start", icon: "rocket" }] },
    ...(tiles[0].sections ?? []),
  ];
  api.consoleAppMenus.mockResolvedValue({ apps: tiles });
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });

  api.launch.mockResolvedValueOnce({ launched: false, ready: false, items: [] });
  const closed = frame("/cp/people");
  await screen.findByRole("link", { name: /cp\.start\.banner/ });
  expect(screen.getAllByRole("link").some((link) => link.getAttribute("href") === "/cp/start")).toBe(true);
  closed.unmount();

  api.launch.mockResolvedValueOnce({ launched: true, ready: true, items: [] });
  frame("/cp/people");
  await screen.findByText("дэлгэцийн агуулга");
  await waitFor(() => expect(screen.queryAllByRole("link").some((link) => link.getAttribute("href") === "/cp/start")).toBe(false));
  expect(screen.queryByText("cp.group.start")).toBeNull();
});

test("the session menu opens the operator's own account", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });
  route.push.mockClear();
  const person = userEvent.setup();

  frame("/cp/people");
  await screen.findByText("дэлгэцийн агуулга");
  await person.click(screen.getAllByRole("button", { name: new RegExp(OPERATOR.name) })[0]);
  // The workspace's own account menu: the account is a link, as it is there.
  const account = await screen.findByRole("menuitem", { name: "cp.section.profile" });
  expect(account.getAttribute("href")).toBe("/cp/profile");
});

test("a fresh deployment's console opens on the first-run wizard, not the sign-in form", async () => {
  api.me.mockRejectedValue(new Unauthorized("unauthorized"));
  api.setupStatus.mockResolvedValueOnce({ required: true });

  frame();

  expect(await screen.findByTestId("setup-wizard")).toBeTruthy();
  expect(screen.queryByLabelText("cp.field.email")).toBeNull();
});

test("the alerts row counts what is alerting, not what was silenced", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });
  api.health.mockResolvedValueOnce({
    alerts: [
      { name: "A", silenced: false },
      { name: "B", silenced: false },
      { name: "C", silenced: true },
    ],
  } as never);

  frame("/cp");
  await screen.findByText("дэлгэцийн агуулга");

  const row = screen.getByRole("link", { name: /cp\.section\.alerts/ });
  expect(await within(row).findByText("2")).toBeTruthy();
});
