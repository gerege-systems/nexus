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
import { render, screen, within } from "@testing-library/react";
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
  // What the three places read beside the page.
  tenants: vi.fn(async () => ({ tenants: [] })),
  roster: vi.fn(async () => ({ people: [], total: 0, counts: {} })),
  operators: vi.fn(async () => ({ operators: [] })),
  credentials: vi.fn(async () => ({ credentials: [], sealing_configured: true })),
  packages: vi.fn(async () => ({ packages: [] })),
  coreUpdates: vi.fn(async () => ({ configured: false, pending: null })),
  announcements: vi.fn(async () => ({ announcements: [] })),
  rpApplications: vi.fn(async () => ({ applications: [] })),
  myActivity: vi.fn(async () => ({
    account: { id: "op-me", email: "me@example.test", name: "Мөнх Оператор", role: "superadmin", eid_linked: false },
    activity: [],
    actions_last_7_days: 0,
  })),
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

import { TooltipProvider } from "@/components/ui/tooltip";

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

test("a fresh deployment's console opens on the first-run wizard, not the sign-in form", async () => {
  api.me.mockRejectedValue(new Unauthorized("unauthorized"));
  api.setupStatus.mockResolvedValueOnce({ required: true });

  frame();

  expect(await screen.findByTestId("setup-wizard")).toBeTruthy();
  expect(screen.queryByLabelText("cp.field.email")).toBeNull();
});

test("the bar holds exactly three places, «Анхаарах» first and lit at the front page; no rail, no bell", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });

  frame("/cp");
  await screen.findByText("дэлгэцийн агуулга");

  const bar = screen.getAllByRole("navigation", { name: "cp.x.places" })[0]!;
  const places = within(bar).getAllByRole("link");
  expect(places.map((link) => link.getAttribute("href"))).toEqual(["/cp", "/cp/tenants", "/cp/settings"]);
  expect(places[0]!.getAttribute("aria-current")).toBe("page");
  // The core's apps are not tiles any more, and «Анхаарах» is the bell.
  expect(screen.queryByRole("link", { name: "cp.app.platform" })).toBeNull();
  expect(screen.queryByRole("link", { name: "cp.section.inbox" })).toBeNull();
});

test("an organisation's address lights «Байгууллага, хүн», an old Ops chart «Анхаарах»", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });

  const view = frame("/cp/tenants/ten-1");
  await screen.findByText("дэлгэцийн агуулга");
  const lit = () => within(screen.getAllByRole("navigation", { name: "cp.x.places" })[0]!).getByRole("link", { current: "page" });
  expect(lit().getAttribute("href")).toBe("/cp/tenants");
  view.unmount();

  frame("/cp/ops/monitoring/api");
  await screen.findByText("дэлгэцийн агуулга");
  expect(lit().getAttribute("href")).toBe("/cp");
});

test("the menu's rows land in Тохиргоо by address, and an unknown console app is a row of «Хэрэглэгчдэд хүрэх»", async () => {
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

  expect(screen.getByRole("link", { name: /cp\.x\.s_config/ }).getAttribute("href")).toBe("/cp/config");
  expect(screen.getByRole("link", { name: /cp\.x\.s_audit/ }).getAttribute("href")).toBe("/cp/audit");
  // The catalogue app prints its own words, under the second group, and is the row lit.
  const app = screen.getByRole("link", { name: /Самбар/ });
  expect(app.getAttribute("href")).toBe("/cp/apps/ca");
  expect(app.getAttribute("aria-current")).toBe("page");
  // Ops' own screens are «Анхаарах»'s rows, not Тохиргоо's.
  expect(screen.queryByRole("link", { name: /cp\.section\.backups/ })).toBeNull();
});

test("when the apps cannot be read the console still opens, the store reachable from Тохиргоо", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });
  api.consoleAppMenus.mockRejectedValue(new Error("down"));

  frame("/cp/apps");
  await screen.findByText("дэлгэцийн агуулга");

  expect(screen.getByRole("link", { name: /cp\.x\.s_updates/ }).getAttribute("href")).toBe("/cp/apps");
});

test("a tile with no sections does not lock the console up", async () => {
  // A tile whose sections came back null (an empty Go slice marshals as null)
  // must not throw and strand the operator on the sign-in form forever.
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });
  api.consoleAppMenus.mockResolvedValue({
    apps: [
      ...consoleTiles(),
      { id: "mn.gerege.empty", label: "Empty", literal: true, icon: "package", order: 100, sections: null as unknown as [] },
    ],
  });

  frame("/cp/config");

  expect(await screen.findByText("дэлгэцийн агуулга")).toBeTruthy();
  expect(screen.getByRole("link", { name: /cp\.x\.s_config/ }).getAttribute("aria-current")).toBe("page");
});

test("the menu is read again when a page asks, so an app switched in the store appears at once", async () => {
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
  expect(screen.queryByRole("link", { name: /Fresh app/ })).toBeNull();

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

  expect(await screen.findByRole("link", { name: /Fresh app/ })).toBeTruthy();
});

test("while the site is closed, getting started is a row of «Анхаарах», counted on the bar", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });
  api.launch.mockResolvedValueOnce({
    launched: false,
    ready: false,
    items: [{ id: "signin", required: true, done: false }],
  } as never);

  frame("/cp");
  await screen.findByText("дэлгэцийн агуулга");

  const row = await screen.findByRole("link", { name: /cp\.x\.start/ });
  expect(row.getAttribute("href")).toBe("/cp?at=start");
  const attention = within(screen.getAllByRole("navigation", { name: "cp.x.places" })[0]!).getByRole("link", { current: "page" });
  expect(within(attention).getByText("1")).toBeTruthy();
});

test("the operator's account is the face's popup, not a Тохиргоо row", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });
  const person = userEvent.setup();

  frame("/cp/operators");
  await screen.findByText("дэлгэцийн агуулга");
  expect(screen.queryByRole("link", { name: /cp\.section\.account/ })).toBeNull();

  await person.click(screen.getByRole("button", { name: /cp\.x\.account_menu/ }));
  await person.click(await screen.findByRole("menuitem", { name: "cp.x.my_account" }));
  expect(await screen.findByRole("dialog", { name: "cp.x.my_account" })).toBeTruthy();
});

test("«Анхаарах» counts what is alerting, not what was silenced, the paging one first", async () => {
  api.me.mockResolvedValue({ operator: OPERATOR, expires_at: "", stepped_up: false });
  api.health.mockResolvedValueOnce({
    alerts: [
      { name: "A", severity: "warning", summary: "A", starts_at: "2026-11-30T10:00:00Z", runbook: "", silenced: false },
      { name: "B", severity: "page", summary: "B", starts_at: "2026-11-30T09:00:00Z", runbook: "", silenced: false },
      { name: "C", severity: "warning", summary: "C", starts_at: "2026-11-30T08:00:00Z", runbook: "", silenced: true },
    ],
  } as never);

  frame("/cp");
  await screen.findByText("дэлгэцийн агуулга");

  const attention = within(screen.getAllByRole("navigation", { name: "cp.x.places" })[0]!).getByRole("link", { current: "page" });
  expect(await within(attention).findByText("2")).toBeTruthy();
  const rows = screen.getAllByRole("link").filter((link) => link.getAttribute("href")?.startsWith("/cp?at=alert-"));
  expect(rows.map((link) => link.textContent?.slice(0, 1))).toEqual(["B", "A"]);
});
