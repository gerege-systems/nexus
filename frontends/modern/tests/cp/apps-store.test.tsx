// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({
  consoleApps: vi.fn(),
  consoleAppHistory: vi.fn(),
  installApp: vi.fn(),
  upgradeApp: vi.fn(),
  enableApp: vi.fn(),
  disableApp: vi.fn(),
  uninstallApp: vi.fn(),
  localApps: vi.fn(),
  globalApps: vi.fn(),
  addLocalApp: vi.fn(),
  removeLocalApp: vi.fn(),
}));

vi.mock("@/shared/i18n", () => import("../helpers/i18n"));
vi.mock("@/portals/admin/console/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/portals/admin/console/api")>()),
  cp: api,
}));

import AppStore from "@/app/cp/apps/page";

// The store's filter is a Radix Select, whose trigger asks for pointer capture
// on every press. jsdom has no pointer capture at all, so the two calls are
// given no-op answers here rather than letting the first click throw.
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => {};
}

const ROWS = [
  {
    id: "nexus.console.settings",
    slug: "settings",
    name: "cp.app.settings",
    description: "",
    version: "1.0.0",
    builtin: true,
    source: "core" as const,
    icon: "settings",
    category: "",
    runnable: true,
    installed: true,
    enabled: true,
  },
  {
    id: "nexus.console.ops",
    slug: "ops",
    name: "cp.app.ops",
    description: "",
    version: "1.11.0",
    builtin: false,
    source: "core" as const,
    icon: "server-cog",
    category: "",
    runnable: true,
    installed: false,
    enabled: false,
  },
  {
    id: "mn.gerege.ca",
    slug: "ca",
    name: "Gerege CA",
    description: "The CA's console",
    version: "1.4.0",
    builtin: false,
    source: "catalog" as const,
    icon: "shield",
    category: "Security",
    runnable: true,
    installed: true,
    enabled: true,
    installed_version: "1.4.0",
  },
  {
    id: "mn.example.elsewhere",
    slug: "elsewhere",
    name: "Elsewhere",
    description: "",
    version: "2.0.0",
    builtin: false,
    source: "catalog" as const,
    icon: "package",
    category: "Other",
    runnable: false,
    installed: false,
    enabled: false,
  },
];

/** Apps of the global catalogue: one an operator added, one nobody has. */
const LEDGER = {
  id: "mn.example.ledger",
  slug: "ledger",
  name: "Ledger",
  description: "Books for an organisation",
  icon: "",
  version: "3.1.0",
  kind: "organisation" as const,
  local: true,
  removable: true,
  installed: true,
};
const PAYROLL = { ...LEDGER, id: "mn.example.payroll", slug: "payroll", name: "Payroll", local: false, removable: false, installed: false };

beforeEach(() => {
  api.consoleApps.mockResolvedValue({ apps: ROWS });
  api.localApps.mockResolvedValue({ apps: [LEDGER] });
  api.globalApps.mockResolvedValue({ apps: [LEDGER, PAYROLL] });
});

/** The AppCard rendered for one app, found by its name. */
async function cardFor(name: string): Promise<HTMLElement> {
  const heading = await screen.findByText(name);
  return heading.closest("[data-slot=card]") as HTMLElement;
}

test("every app renders as a card; the core itself (built in) is not one", async () => {
  api.consoleApps.mockResolvedValue({ apps: ROWS });

  render(<AppStore />);

  expect(await screen.findByText("cp.app.ops")).toBeTruthy();
  expect(screen.queryByText("cp.app.settings")).toBeNull();
  expect(screen.getByText("Gerege CA")).toBeTruthy();
  expect(screen.getByText("Elsewhere")).toBeTruthy();
});

test("an app the binary cannot run shows why, and offers no install button", async () => {
  api.consoleApps.mockResolvedValue({ apps: ROWS });

  render(<AppStore />);

  const elsewhere = await cardFor("Elsewhere");
  expect(elsewhere.textContent).toContain("cp.apps.not_runnable");
  expect(elsewhere.querySelector("button")).toBeNull();
});

test("installing a core app goes through the confirm dialog", async () => {
  api.consoleApps.mockResolvedValue({ apps: ROWS });
  api.installApp.mockResolvedValue({ status: "saved" });
  const person = userEvent.setup();

  render(<AppStore />);

  const ops = await cardFor("cp.app.ops");
  await person.click(within(ops).getByText("cp.action.install"));

  await person.click(screen.getByRole("button", { name: "cp.action.confirm" }));

  expect(api.installApp).toHaveBeenCalledWith("nexus.console.ops");
});

test("the local tab lists the console's apps and the organisation apps an operator added", async () => {
  render(<AppStore />);

  expect(await screen.findByText("Ledger")).toBeTruthy();
  expect(screen.getByText("Gerege CA")).toBeTruthy();
  expect(screen.queryByText("Payroll")).toBeNull();
  expect(api.globalApps).not.toHaveBeenCalled();
});

test("the kind filter narrows both tabs to one kind", async () => {
  const person = userEvent.setup();

  render(<AppStore />);

  await screen.findByText("Ledger");
  // The filter is the design system's Select: a combobox whose options mount
  // when it opens, so it is driven the way a person drives it.
  await person.click(screen.getByRole("combobox"));
  await person.click(await screen.findByRole("option", { name: "cp.field.organisation" }));
  expect(screen.queryByText("Gerege CA")).toBeNull();
  expect(screen.getByText("Ledger")).toBeTruthy();

  await person.click(screen.getByRole("combobox"));
  await person.click(await screen.findByRole("option", { name: "cp.apps.kind.console" }));
  expect(screen.queryByText("Ledger")).toBeNull();
  expect(screen.getByText("Gerege CA")).toBeTruthy();

  await person.click(screen.getByRole("tab", { name: "cp.apps.tab.global" }));
  expect(await screen.findByText("cp.apps.empty")).toBeTruthy();
});

test("removing an organisation app from the local store goes through the confirm dialog", async () => {
  api.removeLocalApp.mockResolvedValue({ status: "removed" });
  const person = userEvent.setup();

  render(<AppStore />);

  const ledger = await cardFor("Ledger");
  await person.click(within(ledger).getByText("cp.apps.local.remove"));
  await person.click(screen.getByRole("button", { name: "cp.action.confirm" }));

  expect(api.removeLocalApp).toHaveBeenCalledWith("mn.example.ledger");
});

test("the global tab adds an app to the local store, and marks what is already there", async () => {
  api.addLocalApp.mockResolvedValue({ status: "added" });
  const person = userEvent.setup();

  render(<AppStore />);

  await person.click(await screen.findByRole("tab", { name: "cp.apps.tab.global" }));
  const ledger = await cardFor("Ledger");
  expect(ledger.textContent).toContain("cp.apps.local.in");

  await person.type(screen.getByPlaceholderText("cp.apps.search_placeholder"), "pay");
  expect(screen.queryByText("Ledger")).toBeNull();
  const payroll = await cardFor("Payroll");
  await person.click(within(payroll).getByText("cp.apps.local.add"));
  await person.click(screen.getByRole("button", { name: "cp.action.confirm" }));

  expect(api.addLocalApp).toHaveBeenCalledWith("mn.example.payroll");
  expect(api.globalApps).toHaveBeenCalledTimes(2);
});

test("an app's history lists what a mocked call answers with", async () => {
  api.consoleApps.mockResolvedValue({ apps: ROWS });
  api.consoleAppHistory.mockResolvedValue({
    entries: [
      {
        id: "audit-1",
        operator_id: "op-1",
        operator_email: "admin@example.test",
        action: "operator.app.install",
        target_type: "console_app",
        target_id: "mn.gerege.ca",
        reason: "needed for the CA screens",
        before: null,
        after: { version: "1.4.0" },
        ip: "",
        created_at: "2026-09-01T10:00:00+08:00",
      },
    ],
  });
  const person = userEvent.setup();

  render(<AppStore />);

  const ca = await cardFor("Gerege CA");
  await person.click(within(ca).getByText("app_store.action.history"));

  expect(api.consoleAppHistory).toHaveBeenCalledWith("mn.gerege.ca");
  expect(await screen.findByText("operator.app.install")).toBeTruthy();
  expect(screen.getByText("admin@example.test")).toBeTruthy();
  expect(screen.getByText("needed for the CA screens")).toBeTruthy();
});

test("an app nobody has an entry for shows the empty state", async () => {
  api.consoleApps.mockResolvedValue({ apps: ROWS });
  api.consoleAppHistory.mockResolvedValue({ entries: [] });
  const person = userEvent.setup();

  render(<AppStore />);

  const ops = await cardFor("cp.app.ops");
  await person.click(within(ops).getByText("app_store.action.history"));

  expect(await screen.findByText("cp.apps.history_empty")).toBeTruthy();
});

test("a history that fails to load shows the failure, not the empty state", async () => {
  api.consoleApps.mockResolvedValue({ apps: ROWS });
  api.consoleAppHistory.mockRejectedValue(Object.assign(new Error("could not reach the server"), { status: 502 }));
  const person = userEvent.setup();

  render(<AppStore />);

  const ops = await cardFor("cp.app.ops");
  await person.click(within(ops).getByText("app_store.action.history"));

  expect(await screen.findByText("base.error.server")).toBeTruthy();
  expect(screen.queryByText("cp.apps.history_empty")).toBeNull();
});
