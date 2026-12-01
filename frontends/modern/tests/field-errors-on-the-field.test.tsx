/**
 * What is wrong with one field is said by that field.
 *
 * Two forms worked out a complaint about a single field and showed it
 * somewhere else: the username form (now the profile's security card) in an alert under the row, and
 * /login/set-password in the alert above the form with a hand-tied
 * aria-invalid. Both hand it to the library's Input now — the field is marked
 * invalid, points at the words, and is focused — and nothing is sent. What the
 * server refuses for a reason that is not the field's stays the form's alert.
 * (The password dialogs: password-dialog-field-errors.test.tsx; the setup
 * wizard: setup-wizard.test.tsx.)
 */

import { beforeEach, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({ setUsername: vi.fn() }));
const auth = vi.hoisted(() => ({ redeemCode: vi.fn() }));

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/navigation", () => import("./helpers/navigation"));
vi.mock("@/shell/api", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/shell/api")>()), api }));
vi.mock("@/features/auth/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/auth/api")>()),
  redeemCode: auth.redeemCode,
}));
// The address row loads the person's own address; it is not what is asked here.
vi.mock("@/portals/me/profile/email-row", () => ({ EmailRow: () => null }));

import SetPasswordPage from "@/app/(auth)/login/set-password/page";
import { UsernameForm } from "@/portals/me/profile/security-card";
import { ApiError } from "@/shared/api/request";

/** The text of everything the field says describes it. */
const described = (field: HTMLElement) =>
  (field.getAttribute("aria-describedby") ?? "")
    .split(/\s+/)
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ");

beforeEach(() => {
  api.setUsername.mockReset();
  auth.redeemCode.mockReset();
});

test("a username of the wrong shape is the field's error, and nothing is sent", async () => {
  const person = userEvent.setup();
  render(<UsernameForm username="" onSaved={() => {}} />);

  const field = screen.getByLabelText(/profile\.username\.label/);
  await person.type(field, "no spaces");
  await person.click(screen.getByRole("button", { name: "base.action.save" }));

  expect(field.getAttribute("aria-invalid")).toBe("true");
  expect(described(field)).toContain("profile.username.invalid");
  expect(document.activeElement).toBe(field);
  expect(api.setUsername).not.toHaveBeenCalled();

  // Typing in it again withdraws the complaint, and the hint is back.
  await person.type(field, "x");
  expect(screen.queryByText("profile.username.invalid")).toBeNull();
  expect(field.getAttribute("aria-invalid")).not.toBe("true");
  expect(screen.getByText("profile.username.hint")).toBeTruthy();
});

test("a username somebody has is the field's error; another refusal is the form's", async () => {
  const person = userEvent.setup();
  render(<UsernameForm username="" onSaved={() => {}} />);
  const field = screen.getByLabelText(/profile\.username\.label/);
  const save = () => person.click(screen.getByRole("button", { name: "base.action.save" }));

  api.setUsername.mockRejectedValueOnce(new ApiError("username taken", 409));
  await person.type(field, "bat");
  await save();
  expect(await screen.findByText("profile.username.taken")).toBeTruthy();
  expect(field.getAttribute("aria-invalid")).toBe("true");
  expect(described(field)).toContain("profile.username.taken");
  // The only alert is the field's own error (FieldError), not the form's.
  expect(screen.getAllByRole("alert").map((alert) => alert.textContent)).toEqual(["profile.username.taken"]);

  api.setUsername.mockRejectedValueOnce(new ApiError("deadlock detected", 500));
  await person.type(field, "2");
  await save();
  expect((await screen.findByRole("alert")).textContent).toBe("base.error.server");
  expect(field.getAttribute("aria-invalid")).not.toBe("true");
});

test("on /login/set-password a repeat that differs is the repeat field's error, and nothing is sent", async () => {
  const person = userEvent.setup();
  render(<SetPasswordPage />);

  await person.type(screen.getByLabelText(/auth\.field\.email/), "bat@example.test");
  await person.type(screen.getByLabelText(/auth\.field\.mailed_code/), "123456");
  await person.type(screen.getByLabelText(/auth\.field\.new_password/), "correct-horse-battery");
  const repeat = screen.getByLabelText(/auth\.field\.repeat_password/);
  await person.type(repeat, "correct-horse-staple");
  await person.click(screen.getByRole("button", { name: "auth.action.save_password" }));

  expect(repeat.getAttribute("aria-invalid")).toBe("true");
  // Its own complaint, and the length rule it had before.
  expect(described(repeat)).toContain("auth.message.password_mismatch");
  expect(described(repeat)).toContain("auth.hint.password_length");
  expect(document.activeElement).toBe(repeat);
  expect(screen.getByLabelText(/auth\.field\.new_password/).getAttribute("aria-invalid")).not.toBe("true");
  // The only alert is the field's own error (FieldError), not the form's.
  expect(screen.getAllByRole("alert").map((alert) => alert.textContent)).toEqual(["auth.message.password_mismatch"]);
  expect(auth.redeemCode).not.toHaveBeenCalled();

  // Typing in it again withdraws the complaint.
  await person.type(repeat, "x");
  expect(screen.queryByText("auth.message.password_mismatch")).toBeNull();
  expect(repeat.getAttribute("aria-invalid")).not.toBe("true");
});

test("on /login/set-password what the server refuses is the form's alert", async () => {
  auth.redeemCode.mockRejectedValueOnce(new ApiError("the code is not right", 400, undefined, { error: "the code is not right" }));
  const person = userEvent.setup();
  render(<SetPasswordPage />);

  await person.type(screen.getByLabelText(/auth\.field\.email/), "bat@example.test");
  await person.type(screen.getByLabelText(/auth\.field\.mailed_code/), "123456");
  await person.type(screen.getByLabelText(/auth\.field\.new_password/), "correct-horse-battery");
  await person.type(screen.getByLabelText(/auth\.field\.repeat_password/), "correct-horse-battery");
  await person.click(screen.getByRole("button", { name: "auth.action.save_password" }));

  expect((await screen.findByRole("alert")).textContent).toBe("auth.message.code_wrong");
  expect(auth.redeemCode).toHaveBeenCalledWith("bat@example.test", "123456", "correct-horse-battery");
  expect(screen.getByLabelText(/auth\.field\.repeat_password/).getAttribute("aria-invalid")).not.toBe("true");
});
