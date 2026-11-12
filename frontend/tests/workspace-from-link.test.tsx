/**
 * A link that names its organisation (`?ws=`).
 *
 * The address alone never moves the session: anybody can write a link, on any
 * site. The link asks, naming the organisation, and the person answers.
 */

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const nav = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(nav.search) }));
const stub = vi.hoisted(() => ({ getMe: vi.fn(), getTenants: vi.fn(), switchTenant: vi.fn() }));
vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("@/shell/api", () => ({ api: stub }));
vi.mock("@/shell/access", () => ({ resetAccess: vi.fn() }));
vi.mock("@/shell/tenant-choices", () => ({ forgetTenants: vi.fn() }));

import { WorkspaceFromLink } from "@/shell/workspace-from-link";

const HOME = { id: "home-1", name: "Миний гэр", slug: "home" };
const ORG = { id: "org-2", name: "Хоёрдугаар ХХК", slug: "second" };

const replace = vi.fn();
let history: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.clearAllMocks();
  history = vi.spyOn(window.history, "replaceState");
  nav.search = "ws=org-2";
  vi.stubGlobal("location", { ...window.location, href: "http://x.localhost/apps/docs/c1?ws=org-2", replace });
  stub.getMe.mockResolvedValue({ tenant_id: HOME.id, tenant_name: HOME.name });
  stub.getTenants.mockResolvedValue({ current: HOME.id, tenants: [HOME, ORG], active: [HOME.id] });
});
afterEach(() => {
  vi.unstubAllGlobals();
  history.mockRestore();
});

test("a link naming another organisation asks first and switches nothing by itself", async () => {
  render(<WorkspaceFromLink />);
  expect(await screen.findByRole("dialog", { name: "web.view.ws_link_title" })).toBeTruthy();
  expect(screen.getByText(`web.message.ws_link_body {name=${ORG.name} from=${HOME.name}}`)).toBeTruthy();
  expect(stub.switchTenant).not.toHaveBeenCalled();
  expect(replace).not.toHaveBeenCalled();
});

test("the person says yes: the session moves there, then the address opens without ?ws", async () => {
  stub.switchTenant.mockResolvedValue(undefined);
  const person = userEvent.setup();
  render(<WorkspaceFromLink />);
  await person.click(await screen.findByRole("button", { name: `web.action.ws_link_switch {name=${ORG.name}}` }));
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/apps/docs/c1"));
  expect(stub.switchTenant).toHaveBeenCalledWith("org-2");
});

test("the person stays: no switch, no reload, the address loses ?ws", async () => {
  const person = userEvent.setup();
  render(<WorkspaceFromLink />);
  await person.click(await screen.findByRole("button", { name: "web.action.ws_link_stay" }));
  expect(history).toHaveBeenCalledWith(null, "", "/apps/docs/c1");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(stub.switchTenant).not.toHaveBeenCalled();
  expect(replace).not.toHaveBeenCalled();
});

test("already there: no question, no switch, the address loses ?ws", async () => {
  stub.getMe.mockResolvedValue({ tenant_id: ORG.id, tenant_name: ORG.name });
  render(<WorkspaceFromLink />);
  await waitFor(() => expect(history).toHaveBeenCalledWith(null, "", "/apps/docs/c1"));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(stub.getTenants).not.toHaveBeenCalled();
  expect(stub.switchTenant).not.toHaveBeenCalled();
  expect(replace).not.toHaveBeenCalled();
});

test("not one of the person's organisations: nothing is offered", async () => {
  stub.getTenants.mockResolvedValue({ current: HOME.id, tenants: [HOME], active: [HOME.id] });
  render(<WorkspaceFromLink />);
  await waitFor(() => expect(history).toHaveBeenCalledWith(null, "", "/apps/docs/c1"));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(stub.switchTenant).not.toHaveBeenCalled();
  expect(replace).not.toHaveBeenCalled();
});

test("refused at the switch: the dialog says so and nothing reloads", async () => {
  stub.switchTenant.mockRejectedValue(new Error("403"));
  const person = userEvent.setup();
  render(<WorkspaceFromLink />);
  await person.click(await screen.findByRole("button", { name: `web.action.ws_link_switch {name=${ORG.name}}` }));
  expect((await screen.findByRole("alert")).textContent).toBe("web.message.tenant_switch_failed");
  expect(replace).not.toHaveBeenCalled();
});

test("signed out: no question, the address loses ?ws", async () => {
  stub.getMe.mockRejectedValue(new Error("401"));
  render(<WorkspaceFromLink />);
  await waitFor(() => expect(history).toHaveBeenCalledWith(null, "", "/apps/docs/c1"));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(stub.switchTenant).not.toHaveBeenCalled();
});
