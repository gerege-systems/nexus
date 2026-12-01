/**
 * Who may reach the console, and what the screen refuses to let happen.
 *
 * The rules asserted here are the API's — the console cannot grant itself an
 * account, and a superadmin cannot demote the last one — so nothing on this
 * screen is a security boundary; the server refuses all of it again. What the
 * screen owes is that it never *offers* an action the server will refuse, and
 * that the one moment a password and an authenticator secret exist is not
 * quietly thrown away. Both are what this file holds.
 */

import { expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { anOperator } from "../helpers/fixtures";
import { signedInAs } from "../helpers/console";

const api = vi.hoisted(() => ({
  operators: vi.fn(),
  addOperator: vi.fn(),
  confirmEnrolment: vi.fn(),
  setOperatorEnabled: vi.fn(),
  setOperatorRole: vi.fn(),
  changePassword: vi.fn(),
}));

vi.mock("@/shared/i18n", () => import("../helpers/i18n"));
vi.mock("@/portals/admin/console/console", () => import("../helpers/console"));
// The tab rides in the address (?tab=audit).
vi.mock("next/navigation", () => import("../helpers/navigation"));
vi.mock("@/portals/admin/console/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/portals/admin/console/api")>()),
  cp: api,
}));

import Operators from "@/app/cp/operators/page";

// Radix Select asks for pointer capture on every press; jsdom has none.
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
  Element.prototype.releasePointerCapture = () => {};
}

const CREATED = {
  id: "op-new",
  email: "shine@example.test",
  name: "Шинэ Оператор",
  role: "operator",
  secret: "JBSWY3DPEHPK3PXP",
  uri: "otpauth://totp/Nexus:shine@example.test?secret=JBSWY3DPEHPK3PXP",
  password: "correct-horse-battery-staple",
};

function listing(...operators: ReturnType<typeof anOperator>[]) {
  api.operators.mockResolvedValue({ operators });
}

/** The list has loaded when the first operator's address is on the screen. */
async function shown(email: string) {
  return screen.findByText(email);
}

test("a role that cannot add operators is not shown the button", async () => {
  signedInAs({ role: "auditor" });
  listing(anOperator());

  render(<Operators />);
  await shown("bat@example.test");

  expect(screen.queryByRole("button", { name: "cp.action.add_operator" })).toBeNull();
  // Nor the two controls that change somebody else's account.
  expect(screen.queryByRole("combobox", { name: "cp.field.role" })).toBeNull();
  expect(screen.queryByRole("button", { name: "cp.action.disable" })).toBeNull();
});

test("a superadmin is offered no way to change or disable their own account", async () => {
  const me = signedInAs({ role: "superadmin" });
  listing(anOperator({ id: me.id, email: me.email, name: me.name, role: "superadmin" }), anOperator());

  render(<Operators />);
  await shown(me.email);

  // One dropdown and one button on the screen, both on the other operator's
  // row: locking yourself out is the mistake this screen must not offer.
  expect(screen.getAllByRole("combobox", { name: "cp.field.role" })).toHaveLength(1);
  expect(screen.getAllByRole("button", { name: "cp.action.disable" })).toHaveLength(1);
  expect(screen.getByText("cp.state.you")).toBeTruthy();
});

test("an account that has not finished enrolling is marked, not counted as normal", async () => {
  signedInAs();
  listing(anOperator({ enrolled: false, last_login_at: null }));

  render(<Operators />);
  await shown("bat@example.test");

  // The account exists and cannot sign in. Showing it as normal is how a
  // half-finished handover is mistaken for a working account.
  expect(screen.getByText("cp.state.enrolment_pending")).toBeTruthy();
  expect(screen.queryByText("cp.state.normal")).toBeNull();
  expect(screen.getByText("cp.state.never")).toBeTruthy();
});

test("a listing that cannot be read says so instead of showing an empty console", async () => {
  signedInAs();
  api.operators.mockRejectedValue(Object.assign(new Error("operator role is missing SELECT"), { status: 500 }));

  render(<Operators />);

  expect(await screen.findByText("base.error.server")).toBeTruthy();
});

test("the handover is shown once and the enrolment is finished from it", async () => {
  signedInAs();
  listing(anOperator());
  api.addOperator.mockResolvedValue(CREATED);
  api.confirmEnrolment.mockResolvedValue({ status: "ok" });
  const person = userEvent.setup();

  render(<Operators />);
  await shown("bat@example.test");
  await person.click(screen.getByRole("button", { name: "cp.action.add_operator" }));

  const form = screen.getByRole("dialog", { name: "cp.action.add_operator" });
  await person.type(within(form).getByLabelText("cp.field.email"), CREATED.email);
  await person.type(within(form).getByLabelText("cp.field.name"), CREATED.name);
  await person.click(within(form).getByRole("button", { name: "cp.action.add_operator" }));

  expect(api.addOperator).toHaveBeenCalledWith({
    email: CREATED.email,
    name: CREATED.name,
    role: "operator",
  });

  // The password and the secret exist here and nowhere else on the server.
  const handover = await screen.findByRole("dialog", { name: "cp.view.handover" });
  expect(within(handover).getByText(CREATED.password)).toBeTruthy();
  expect(within(handover).getByText(CREATED.secret)).toBeTruthy();
  expect(within(handover).getByText("cp.message.handover_once")).toBeTruthy();

  await person.type(within(handover).getByRole("textbox"), "123456");
  await person.click(within(handover).getByRole("button", { name: "cp.action.confirm" }));

  await waitFor(() => expect(api.confirmEnrolment).toHaveBeenCalledWith(CREATED.id, "123456"));
  expect(await within(handover).findByText("cp.message.enrolled")).toBeTruthy();
});

test("the enrolment code takes six digits and nothing else", async () => {
  signedInAs();
  listing(anOperator());
  api.addOperator.mockResolvedValue(CREATED);
  const person = userEvent.setup();

  render(<Operators />);
  await shown("bat@example.test");
  await person.click(screen.getByRole("button", { name: "cp.action.add_operator" }));

  const form = screen.getByRole("dialog", { name: "cp.action.add_operator" });
  await person.type(within(form).getByLabelText("cp.field.email"), CREATED.email);
  await person.type(within(form).getByLabelText("cp.field.name"), CREATED.name);
  await person.click(within(form).getByRole("button", { name: "cp.action.add_operator" }));

  const handover = await screen.findByRole("dialog", { name: "cp.view.handover" });
  const code = within(handover).getByLabelText(/cp\.field\.code/) as HTMLInputElement;
  await person.type(code, "12ab34cd5678");

  // What a phone shows is six digits, and what a paste of "123 456" carries is
  // a space. Neither should reach the API as part of the code.
  expect(code.value).toBe("123456");
});

test("changing somebody's role asks first, and sends the new role", async () => {
  const me = signedInAs({ role: "superadmin" });
  listing(anOperator({ id: "op-2" }));
  api.setOperatorRole.mockResolvedValue({ status: "ok" });
  const person = userEvent.setup();

  render(<Operators />);
  await shown("bat@example.test");
  // The role picker is the design system's Radix Select: open it, choose.
  await person.click(screen.getByRole("combobox", { name: "cp.field.role" }));
  await person.click(await screen.findByRole("option", { name: "cp.role.auditor" }));

  const dialog = await screen.findByRole("dialog", { name: "cp.action.change_role" });
  expect(api.setOperatorRole).not.toHaveBeenCalled();
  await person.click(within(dialog).getByRole("button", { name: "cp.action.confirm" }));

  await waitFor(() => expect(api.setOperatorRole).toHaveBeenCalledWith("op-2", "auditor"));
  expect(me.id).not.toBe("op-2");
});
