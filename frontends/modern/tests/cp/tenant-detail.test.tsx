/**
 * One organisation, and everything an operator may do to it.
 *
 * Every button here is a lifecycle action on somebody else's data: close them
 * down, ask for them to be deleted, look at the platform as one of their
 * people. The server decides all of it and answers 403 whatever this screen
 * draws — so what is asserted is the other half: that the screen does not
 * offer what will be refused, does not offer two contradictory states at once,
 * and never writes without asking first.
 */

import { expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { signedInAs } from "../helpers/console";

const api = vi.hoisted(() => ({
  tenant: vi.fn(),
  suspend: vi.fn(),
  resume: vi.fn(),
  requestDeletion: vi.fn(),
  cancelDeletion: vi.fn(),
  impersonate: vi.fn(),
  maintenance: vi.fn(),
  setQuota: vi.fn(),
  exportURL: vi.fn(() => "/api/platform/v1/tenants/ten-1/export"),
  usageCSVURL: vi.fn(() => "/api/platform/v1/tenants/ten-1/usage.csv"),
  verifiedPeople: vi.fn(),
  addMember: vi.fn(),
  setMemberRoles: vi.fn(),
  // Every app allowed unless a test says otherwise.
  tenantApps: vi.fn(() => Promise.resolve(anAccess())),
  setTenantApps: vi.fn(),
}));

function anAccess(overrides: Record<string, unknown> = {}) {
  return {
    tenant_id: "ten-1",
    all: true,
    allowed: [] as string[],
    apps: [
      { id: "io.test.crm", slug: "crm", name: "CRM", default: false, allowed: true, installed: true, enabled: true },
      { id: "io.test.org", slug: "org", name: "Org", default: true, allowed: true, installed: false, enabled: false },
    ],
    ...overrides,
  };
}

vi.mock("@/shared/i18n", () => import("../helpers/i18n"));
vi.mock("@/portals/admin/console/console", () => import("../helpers/console"));
vi.mock("@/portals/admin/console/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/portals/admin/console/api")>()),
  cp: api,
}));
vi.mock("next/navigation", () => ({ useParams: () => ({ id: "ten-1" }), useRouter: () => ({ push: vi.fn() }) }));

import Detail from "@/app/cp/tenants/[id]/page";

function aTenant(overrides: Record<string, unknown> = {}) {
  return {
    id: "ten-1",
    slug: "gerege",
    name: "Гэрэгэ ХХК",
    legal_name: "Гэрэгэ ХХК",
    tax_number: "",
    registration_number: "6012345",
    created_at: "2026-01-10T09:00:00+08:00",
    user_count: 12,
    app_count: 3,
    last_activity_at: "2026-08-29T08:00:00+08:00",
    suspended_at: null,
    suspension_reason: "",
    deletion_scheduled_at: null,
    maintenance_at: null,
    apps: [],
    members: [{ user_id: "usr-1", email: "bat@example.test", name: "Бат Дорж", roles: ["admin"] }],
    roles: [
      { code: "admin", name: "Administrator" },
      { code: "manager", name: "Manager" },
      { code: "user", name: "User" },
    ],
    activity: [],
    operator_actions: [],
    quota: {
      tenant_id: "ten-1",
      max_users: 50,
      max_storage_mb: null,
      max_ai_calls_monthly: null,
      enforcement: "soft",
      users: 12,
      enforced: ["max_users"],
    },
    impersonations: [],
    ...overrides,
  };
}

test("an auditor is shown the organisation and none of the buttons", async () => {
  signedInAs({ role: "auditor" });
  api.tenant.mockResolvedValue(aTenant());

  render(<Detail />);
  await screen.findByRole("heading", { name: "Гэрэгэ ХХК" });

  // Reads everything, can do nothing — that is the point of the role.
  for (const action of ["cp.action.suspend", "cp.x.o_delete", "cp.x.o_limits", "cp.x.enter"]) {
    expect(screen.queryByRole("button", { name: action }), action).toBeNull();
  }
});

test("an operator may close an organisation but not ask for it to be deleted", async () => {
  signedInAs({ role: "operator" });
  api.tenant.mockResolvedValue(aTenant());

  render(<Detail />);
  await screen.findByRole("heading", { name: "Гэрэгэ ХХК" });

  expect(screen.getByRole("button", { name: "cp.action.suspend" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "cp.x.o_limits" })).toBeTruthy();
  // Deletion is a superadmin's request and a different superadmin's approval.
  expect(screen.queryByRole("button", { name: "cp.x.o_delete" })).toBeNull();
  // Looking inside is support's line to cross, not this role's.
  expect(screen.queryByRole("button", { name: "cp.x.enter" })).toBeNull();
});

test("support may look inside and may not touch the lifecycle", async () => {
  signedInAs({ role: "support" });
  api.tenant.mockResolvedValue(aTenant());

  render(<Detail />);
  await screen.findByRole("heading", { name: "Гэрэгэ ХХК" });

  expect(screen.getByRole("button", { name: "cp.x.enter" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "cp.action.suspend" })).toBeNull();
  expect(screen.queryByRole("button", { name: "cp.x.o_limits" })).toBeNull();
  expect(screen.queryByRole("button", { name: "cp.x.o_delete" })).toBeNull();
});

test("a closed organisation offers resume rather than suspend", async () => {
  signedInAs({ role: "superadmin" });
  api.tenant.mockResolvedValue(aTenant({ suspended_at: "2026-08-20T10:00:00+08:00" }));

  render(<Detail />);
  await screen.findByRole("heading", { name: "Гэрэгэ ХХК" });

  expect(screen.getByRole("button", { name: "cp.action.resume" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "cp.action.suspend" })).toBeNull();
  expect(screen.getByText(/cp\.state\.suspended/)).toBeTruthy();
  // Nobody signs in there, so there is nobody to be.
  expect(screen.queryByRole("button", { name: "cp.x.enter" })).toBeNull();
});

test("an organisation on its way out offers the way back, and not a second deletion", async () => {
  signedInAs({ role: "superadmin" });
  api.tenant.mockResolvedValue(aTenant({ deletion_scheduled_at: "2026-09-28T00:00:00+08:00" }));

  render(<Detail />);
  await screen.findByRole("heading", { name: "Гэрэгэ ХХК" });

  expect(screen.getByRole("button", { name: "cp.action.cancel_deletion" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "cp.x.o_delete" })).toBeNull();
  expect(screen.getByText(/cp\.state\.deleting/)).toBeTruthy();
});

test("an organisation with nobody in it cannot be looked at as somebody", async () => {
  signedInAs({ role: "superadmin" });
  api.tenant.mockResolvedValue(aTenant({ members: [] }));

  render(<Detail />);
  await screen.findByRole("heading", { name: "Гэрэгэ ХХК" });

  // With no members there is nobody to choose in its popup.
  expect(screen.queryByRole("button", { name: "cp.x.enter" })).toBeNull();
});

test("deleting says what will happen before it is sent", async () => {
  signedInAs({ role: "superadmin" });
  api.tenant.mockResolvedValue(aTenant());
  api.requestDeletion.mockResolvedValue({ status: "deletion scheduled" });
  const person = userEvent.setup();

  render(<Detail />);
  await screen.findByRole("heading", { name: "Гэрэгэ ХХК" });
  await person.click(screen.getByRole("button", { name: "cp.x.o_delete" }));

  const dialog = await screen.findByRole("dialog", { name: /^cp.x.delete_q/ });
  // The organisation stops at once and goes in thirty days; the operator
  // pressing it should read that before confirming, not afterwards.
  expect(within(dialog).getByText("cp.message.deletion_requested")).toBeTruthy();
  // The red button names the action and waits for a reason, which the audit keeps.
  const yes = within(dialog).getByRole("button", { name: "cp.x.o_delete" });
  expect(yes.hasAttribute("disabled")).toBe(true);
  await person.type(within(dialog).getByLabelText("cp.x.reason"), "Гэрээ дууссан");
  await person.click(yes);

  await waitFor(() => expect(api.requestDeletion).toHaveBeenCalledWith("ten-1", "Гэрээ дууссан"));
});

test("stepping inside opens a second window and leaves the console where it is", async () => {
  signedInAs({ role: "support" });
  api.tenant.mockResolvedValue(aTenant());
  api.impersonate.mockResolvedValue({ url: "https://nexus.example.test/impersonate#token=abc" });
  const opened = vi.spyOn(window, "open").mockReturnValue(null);
  const person = userEvent.setup();

  render(<Detail />);
  await screen.findByRole("heading", { name: "Гэрэгэ ХХК" });
  await person.click(screen.getByRole("button", { name: "cp.x.enter" }));

  // As whom is chosen in the popup (the first member until another is picked), and why.
  const dialog = await screen.findByRole("dialog", { name: /^cp.x.enter_q/ });
  await person.type(within(dialog).getByLabelText("cp.x.reason"), "Тусламжийн хүсэлт");
  await person.click(within(dialog).getByRole("button", { name: "cp.x.enter" }));

  await waitFor(() => expect(api.impersonate).toHaveBeenCalledWith("ten-1", "usr-1", "Тусламжийн хүсэлт"));
  // The operator is about to be two people at once and must not lose the
  // window that can end it — and the new tab cannot reach back into it.
  expect(opened).toHaveBeenCalledWith("https://nexus.example.test/impersonate#token=abc", "_blank", "noopener");
});

test("an organisation that cannot be read says so instead of rendering half of one", async () => {
  signedInAs({ role: "superadmin" });
  api.tenant.mockRejectedValue(new Error("no such organisation"));

  render(<Detail />);

  expect(await screen.findByText("cp.message.load_failed")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "cp.x.o_delete" })).toBeNull();
});

test("adding somebody sends the roles ticked on top of user, and warns about admin", async () => {
  signedInAs({ role: "superadmin" });
  api.tenant.mockResolvedValue(aTenant());
  api.verifiedPeople.mockResolvedValue({
    people: [
      { user_id: "usr-2", name: "Сараа", email: "saraa@example.test", reg_number: "", last_seen_at: "2026-09-01T08:00:00+08:00" },
      { user_id: "usr-1", name: "Бат Дорж", email: "bat@example.test", reg_number: "", last_seen_at: "2026-09-01T08:00:00+08:00" },
    ],
    directory: false,
  });
  api.addMember.mockResolvedValue({ status: "added" });
  const user = userEvent.setup();

  render(<Detail />);
  await screen.findByRole("heading", { name: "Гэрэгэ ХХК" });
  await user.click(screen.getByRole("button", { name: "cp.action.add_person" }));
  const dialog = await screen.findByRole("dialog");

  // Somebody already inside is shown but cannot be chosen.
  expect((await within(dialog).findByText("Бат Дорж")).closest("button")?.hasAttribute("disabled")).toBe(true);
  await user.click(await within(dialog).findByText("Сараа"));
  // `user` comes from the schema, so it is not offered.
  expect(within(dialog).queryByRole("checkbox", { name: "User" })).toBeNull();
  await user.click(within(dialog).getByRole("checkbox", { name: "Administrator" }));
  expect(within(dialog).getByText("cp.hint.member_admin")).toBeTruthy();
  await user.click(within(dialog).getByRole("button", { name: "cp.action.add_person" }));

  await waitFor(() => expect(api.addMember).toHaveBeenCalledWith("ten-1", "usr-2", "", ["admin"]));
});

test("a member's roles are changed from the members table, the whole set at once", async () => {
  signedInAs({ role: "superadmin" });
  api.tenant.mockResolvedValue(aTenant());
  api.setMemberRoles.mockResolvedValue({ status: "updated" });
  const user = userEvent.setup();

  render(<Detail />);
  await screen.findByRole("heading", { name: "Гэрэгэ ХХК" });
  await user.click(screen.getByRole("button", { name: "cp.action.member_roles" }));
  const dialog = await screen.findByRole("dialog");

  // What they hold now is ticked; `user` is offered here, since it is part of the set.
  expect(within(dialog).getByRole("checkbox", { name: "Administrator" }).getAttribute("aria-checked")).toBe("true");
  await user.click(within(dialog).getByRole("checkbox", { name: "Manager" }));
  await user.click(within(dialog).getByRole("button", { name: "base.action.save" }));

  await waitFor(() => expect(api.setMemberRoles).toHaveBeenCalledWith("ten-1", "usr-1", ["admin", "manager"]));
});

test("an auditor is not offered to change anybody's roles", async () => {
  signedInAs({ role: "auditor" });
  api.tenant.mockResolvedValue(aTenant());

  render(<Detail />);
  await screen.findByRole("heading", { name: "Гэрэгэ ХХК" });
  expect(screen.queryByRole("button", { name: "cp.action.member_roles" })).toBeNull();
});

test("an operator narrows the allowed apps, warned that an installed one will close", async () => {
  signedInAs({ role: "operator" });
  api.tenant.mockResolvedValue(aTenant());
  api.setTenantApps.mockResolvedValue({ status: "saved" });
  const user = userEvent.setup();

  render(<Detail />);
  await screen.findByText("cp.allowed_apps.summary_all");
  await user.click(screen.getByRole("button", { name: "cp.x.o_apps" }));
  const dialog = await screen.findByRole("dialog");

  await user.click(within(dialog).getByRole("radio", { name: /cp.allowed_apps.chosen/ }));
  const crm = within(dialog).getByText("CRM").closest("li") as HTMLElement;
  await user.click(within(crm).getByRole("checkbox", { name: "cp.allowed_apps.allow" }));
  expect(within(dialog).getByText("cp.allowed_apps.closing")).toBeDefined();
  await user.click(within(dialog).getByRole("button", { name: "cp.action.save" }));

  await waitFor(() => expect(api.setTenantApps).toHaveBeenCalledWith("ten-1", { all: false, allowed: ["io.test.org"] }));
});

test("an auditor sees which apps are allowed and is not offered to change them", async () => {
  signedInAs({ role: "auditor" });
  api.tenant.mockResolvedValue(aTenant());
  api.tenantApps.mockResolvedValueOnce(anAccess({ all: false, allowed: ["io.test.crm"] }));

  render(<Detail />);
  await screen.findByText(/cp.allowed_apps.summary_chosen/);
  expect(screen.queryByRole("button", { name: "cp.x.o_apps" })).toBeNull();
});
