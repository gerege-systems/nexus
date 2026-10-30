// @vitest-environment jsdom
import { expect, test, vi } from "vitest";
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
}));

vi.mock("@/shared/i18n", () => import("../helpers/i18n"));
vi.mock("@/features/console/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/console/api")>()),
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

/** The AppCard rendered for one app, found by its name. */
async function cardFor(name: string): Promise<HTMLElement> {
  const heading = await screen.findByText(name);
  return heading.closest(".rounded-lg") as HTMLElement;
}

test("every kind of row renders as a card", async () => {
  api.consoleApps.mockResolvedValue({ apps: ROWS });

  render(<AppStore />);

  expect(await screen.findByText("cp.app.settings")).toBeTruthy();
  expect(screen.getByText("cp.app.ops")).toBeTruthy();
  expect(screen.getByText("Gerege CA")).toBeTruthy();
  expect(screen.getByText("Elsewhere")).toBeTruthy();
});

test("the built-in app's card offers no buttons at all", async () => {
  api.consoleApps.mockResolvedValue({ apps: ROWS });

  render(<AppStore />);

  const store = await cardFor("cp.app.settings");
  expect(store.querySelector("button")).toBeNull();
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

test("the Installed filter hides everything not installed", async () => {
  api.consoleApps.mockResolvedValue({ apps: ROWS });
  const person = userEvent.setup();

  render(<AppStore />);

  await screen.findByText("cp.app.ops");
  // The filter is the design system's Select: a combobox whose options mount
  // when it opens, so it is driven the way a person drives it.
  await person.click(screen.getByRole("combobox"));
  await person.click(await screen.findByRole("option", { name: "cp.apps.filter.installed" }));

  expect(screen.queryByText("cp.app.ops")).toBeNull();
  expect(screen.getByText("cp.app.settings")).toBeTruthy();
  expect(screen.getByText("Gerege CA")).toBeTruthy();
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
