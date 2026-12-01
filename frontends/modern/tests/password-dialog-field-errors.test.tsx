/**
 * What is wrong with one field is that field's own error.
 *
 * The profile's password dialog used to put "the two do not match" in an alert
 * above the form: nothing said which field, to a reader or to a screen reader.
 * It hands the message to the library's Input now, and this holds the three
 * things that buys: the field is marked invalid, it points at the words, and
 * the words are on screen — and nothing was sent.
 */

import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({ changePassword: vi.fn(async () => ({})) }));

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("@/shell/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shell/api")>()),
  api,
}));

import { PasswordDialog } from "@/portals/me/profile/password-dialog";

/** The text of everything the field says describes it. */
const described = (field: HTMLElement) =>
  (field.getAttribute("aria-describedby") ?? "")
    .split(/\s+/)
    .map((id) => document.getElementById(id)?.textContent ?? "")
    .join(" ");

test("a repeat that differs is the repeat field's error, and nothing is sent", async () => {
  const person = userEvent.setup();
  render(<PasswordDialog hasPassword={false} onClose={() => {}} />);

  await person.type(screen.getByLabelText(/auth\.field\.new_password/), "correct-horse-battery");
  await person.type(screen.getByLabelText(/auth\.field\.repeat_password/), "correct-horse-staple");
  await person.click(screen.getByRole("button", { name: "base.action.save" }));

  const repeat = screen.getByLabelText(/auth\.field\.repeat_password/);
  expect(repeat.getAttribute("aria-invalid")).toBe("true");
  expect(described(repeat)).toContain("auth.message.password_mismatch");
  expect(document.activeElement).toBe(repeat);
  expect(screen.getByLabelText(/auth\.field\.new_password/).getAttribute("aria-invalid")).not.toBe("true");
  expect(api.changePassword).not.toHaveBeenCalled();

  // Typing in it again withdraws the complaint.
  await person.type(repeat, "x");
  expect(screen.queryByText("auth.message.password_mismatch")).toBeNull();
  expect(repeat.getAttribute("aria-invalid")).not.toBe("true");
});
