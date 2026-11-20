/**
 * Setting a first password from the profile.
 *
 * The parents (the profile's SecurityCard, /account/dashboard) flip `has_password` in
 * onSaved while the dialog is still open, so the prop the dialog was opened
 * with changes under it. The dialog is about the act the person started — set,
 * not change — and its title and success line must keep saying so.
 */

import { expect, test, vi } from "vitest";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({ changePassword: vi.fn(async () => ({})) }));

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("@/shell/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shell/api")>()),
  api,
}));

import { PASSWORD_MAX_LENGTH, PasswordDialog } from "@/portals/me/profile/password-dialog";

/** What the parents do: onSaved marks the account as having a password. */
function Parent() {
  const [hasPassword, setHasPassword] = useState(false);
  return <PasswordDialog hasPassword={hasPassword} onClose={() => {}} onSaved={() => setHasPassword(true)} />;
}

test("a first password keeps saying 'set' after the parent learns it exists", async () => {
  const person = userEvent.setup();
  render(<Parent />);

  expect(screen.getByRole("dialog", { name: "profile.password.set_title" })).toBeTruthy();
  // First password: nobody is asked for a current one.
  expect(screen.queryByLabelText(/profile\.password\.current/)).toBeNull();

  await person.type(screen.getByLabelText(/auth\.field\.new_password/), "correct-horse-battery");
  await person.type(screen.getByLabelText(/auth\.field\.repeat_password/), "correct-horse-battery");
  await person.click(screen.getByRole("button", { name: "base.action.save" }));

  expect(await screen.findByText("profile.password.set_saved")).toBeTruthy();
  expect(api.changePassword).toHaveBeenCalledWith("", "correct-horse-battery");
  expect(screen.getByRole("dialog", { name: "profile.password.set_title" })).toBeTruthy();
  expect(screen.queryByText("profile.password.saved")).toBeNull();
  expect(screen.queryByText("profile.password.title")).toBeNull();
});

test("a new password is bounded the same as the sign-in form's field", () => {
  render(<Parent />);
  expect(screen.getByLabelText(/auth\.field\.new_password/).getAttribute("maxlength")).toBe(String(PASSWORD_MAX_LENGTH));
});
