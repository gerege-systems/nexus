/**
 * The two read-first screens: «Байгууллага, хүн»'s list (places/orgs-list) with
 * the bar's one search, and the trail of what operators have done.
 *
 * Neither writes anything, which is exactly why they are easy to get subtly
 * wrong and hard to notice: a search that fires per keystroke, a "nothing
 * found" that means "not asked yet", a draft filter that searches before the
 * operator pressed the button. All three read as working software.
 */

import { expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { signedInAs } from "../helpers/console";

const api = vi.hoisted(() => ({
  tenants: vi.fn(),
  roster: vi.fn(async () => ({ people: [], total: 0, counts: {} })),
  createTenant: vi.fn(),
  audit: vi.fn(),
}));

vi.mock("@/shared/i18n", () => import("../helpers/i18n"));
// Эдгээр дэлгэц хайлт, шүүлтүүрээ хаягтаа хадгалдаг тул router хэрэгтэй.
vi.mock("next/navigation", () => import("../helpers/navigation"));
vi.mock("@/portals/admin/console/console", () => import("../helpers/console"));
vi.mock("@/portals/admin/console/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/portals/admin/console/api")>()),
  cp: api,
}));

import { OrgsList } from "@/portals/admin/console/places/orgs-list";
import { SearchBox } from "@/portals/admin/console/places/search";

const Tenants = () => <OrgsList title="list" />;
import AuditTrail from "@/portals/admin/console/audit-trail";

function aTenantSummary(overrides: Record<string, unknown> = {}) {
  return {
    id: "ten-1",
    slug: "gerege",
    name: "Гэрэгэ ХХК",
    registration_number: "6012345",
    created_at: "2026-01-10T09:00:00+08:00",
    user_count: 12,
    app_count: 3,
    last_activity_at: "2026-08-29T08:00:00+08:00",
    suspended_at: null,
    suspension_reason: "",
    deletion_scheduled_at: null,
    ...overrides,
  };
}

const ENTRY = {
  id: "aud-1",
  operator_id: "op-1",
  operator_email: "operator@example.test",
  action: "tenant.suspend",
  target_type: "tenant",
  target_id: "ten-1",
  reason: "төлбөр хоцорсон",
  before: { suspended_at: null },
  after: { suspended_at: "2026-08-20T10:00:00+08:00" },
  ip: "10.0.0.4",
  created_at: "2026-08-20T10:00:00+08:00",
};

test("an auditor may read the organisations and not open one, nor read the people", async () => {
  signedInAs({ role: "auditor" });
  api.tenants.mockResolvedValue({ tenants: [aTenantSummary()] });

  render(<Tenants />);
  await screen.findByText("Гэрэгэ ХХК");

  expect(screen.queryByRole("button", { name: "cp.action.new_tenant" })).toBeNull();
  // What a role may not do is not drawn: the people's list is support.act's.
  expect(screen.queryByRole("link", { name: "cp.x.seg_people" })).toBeNull();
});

test("support may read the organisations and not open one either", async () => {
  signedInAs({ role: "support" });
  api.tenants.mockResolvedValue({ tenants: [aTenantSummary()] });

  render(<Tenants />);
  await screen.findByText("Гэрэгэ ХХК");

  // Support's remit is the people in an organisation, not the list of them.
  expect(screen.queryByRole("button", { name: "cp.action.new_tenant" })).toBeNull();
  expect(screen.getByRole("link", { name: "cp.x.seg_people" })).toBeTruthy();
});

test("an operator may open an organisation", async () => {
  signedInAs({ role: "operator" });
  api.tenants.mockResolvedValue({ tenants: [] });

  render(<Tenants />);
  await waitFor(() => expect(api.tenants).toHaveBeenCalled());

  expect(screen.getByRole("button", { name: "cp.action.new_tenant" })).toBeTruthy();
});

test("typing a registration number in the bar's search is one query, not eleven", async () => {
  signedInAs({ role: "operator" });
  api.tenants.mockResolvedValue({ tenants: [aTenantSummary()] });
  const person = userEvent.setup();

  render(<SearchBox />);
  await person.type(screen.getByRole("searchbox"), "6012345");

  expect(await screen.findByText("Гэрэгэ ХХК")).toBeTruthy();
  expect(api.tenants).toHaveBeenLastCalledWith("6012345");
  expect(api.tenants.mock.calls.length).toBeLessThan(3);
});

test("the three states an organisation can be in read as three things", async () => {
  signedInAs({ role: "superadmin" });
  api.tenants.mockResolvedValue({
    tenants: [
      aTenantSummary({ id: "a", name: "Идэвхтэй" }),
      aTenantSummary({ id: "b", name: "Түдгэлзсэн", suspended_at: "2026-08-20T10:00:00+08:00" }),
      aTenantSummary({
        id: "c",
        name: "Устгагдах",
        suspended_at: "2026-08-20T10:00:00+08:00",
        deletion_scheduled_at: "2026-09-20T10:00:00+08:00",
      }),
    ],
  });

  render(<Tenants />);
  await screen.findByText("Идэвхтэй");

  const row = (name: string) => within(screen.getByText(name).closest("a")!);
  expect(row("Идэвхтэй").getByText(/cp\.state\.active/)).toBeTruthy();
  expect(row("Түдгэлзсэн").getByText(/cp\.state\.suspended/)).toBeTruthy();
  expect(row("Түдгэлзсэн").getByLabelText("cp.x.tone_r")).toBeTruthy();
  // On its way out and closed at the same time. The one that matters is the
  // one that is about to be irreversible.
  expect(row("Устгагдах").getByText(/cp\.state\.deleting/)).toBeTruthy();
  expect(row("Устгагдах").queryByText(/cp\.state\.suspended/)).toBeNull();
});

test("an auditor may read the organisations and not open one", async () => {
  signedInAs({ role: "auditor" });
  api.tenants.mockResolvedValue({ tenants: [aTenantSummary()] });

  render(<Tenants />);
  await screen.findByText("Гэрэгэ ХХК");

  expect(screen.queryByRole("button", { name: "cp.action.new_tenant" })).toBeNull();
});

test("the audit trail asks with the filters the operator submitted, not the ones being typed", async () => {
  api.audit.mockResolvedValue({ entries: [ENTRY] });
  const person = userEvent.setup();

  render(<AuditTrail />);
  await screen.findByText("төлбөр хоцорсон");
  expect(api.audit).toHaveBeenCalledWith({ action: "", target_type: "", target_id: "" });

  await person.type(screen.getByLabelText("cp.field.action"), "tenant.delete");
  // Typed, not submitted: a filter that searched on every keystroke would put
  // one query per letter across the whole deployment's audit table.
  expect(api.audit).toHaveBeenCalledTimes(1);

  await person.click(screen.getByRole("button", { name: "cp.action.search" }));

  await waitFor(() => expect(api.audit).toHaveBeenLastCalledWith({ action: "tenant.delete", target_type: "", target_id: "" }));
});

test("an empty trail and an unread trail are not the same screen", async () => {
  let answer: (value: { entries: unknown[] }) => void = () => {};
  api.audit.mockReturnValue(new Promise((resolve) => (answer = resolve)));

  render(<AuditTrail />);

  // Nothing has come back yet, so the screen must not say the trail is empty —
  // an append-only record that reads as empty is the alarming version of
  // "still loading".
  expect(screen.queryByText("cp.audit.empty")).toBeNull();

  answer({ entries: [] });
  expect(await screen.findByText("cp.audit.empty")).toBeTruthy();
});

test("the audit CSV quotes every field and defuses a formula", async () => {
  const { auditCSV } = await import("@/shared/audit-action");
  const csv = auditCSV([
    {
      id: "a1",
      operator_id: "op",
      operator_email: "me@example.test",
      action: "tenant.suspend",
      target_type: "tenant",
      target_id: "t1",
      target_name: 'Гэрэгэ "ХХК"',
      reason: "=HYPERLINK(1)",
      before: null,
      after: null,
      ip: "",
      created_at: "2026-10-28T10:00:00+08:00",
    },
  ]);
  const [head, row] = csv.replace(/^﻿/, "").split("\r\n");
  expect(head).toBe("created_at,operator_email,action,target_type,target_id,target_name,reason");
  expect(row).toContain('"Гэрэгэ ""ХХК"""');
  expect(row).toContain(`"'=HYPERLINK(1)"`);
});
