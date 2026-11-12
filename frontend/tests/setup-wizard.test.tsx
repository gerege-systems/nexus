/**
 * The console's first-run wizard (src/features/console/SetupWizard): system check,
 * the console's first operator, its authenticator — then the console's sign-in. Nothing is written
 * until the last step.
 */

import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const cp = vi.hoisted(() => ({
  setupChecks: vi.fn(),
  setupEnrol: vi.fn(),
  setupComplete: vi.fn(),
}));

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("@/features/console/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/console/api")>()),
  cp,
}));
vi.mock("@/shell/language-switcher", () => ({ default: () => null }));

import SetupWizard from "@/features/console/setup-wizard";

const onDone = vi.fn();

const OK = [
  { id: "database", status: "ok", detail: "PostgreSQL 16" },
  { id: "schema", status: "ok" },
];

beforeEach(() => {
  vi.clearAllMocks();
  cp.setupEnrol.mockResolvedValue({ secret: "JBSWY3DPEHPK3PXP", uri: "otpauth://totp/x" });
  cp.setupComplete.mockResolvedValue({ console_url: "https://admin.example.test/cp" });
});

const next = () => screen.getByRole("button", { name: /setup\.action\.next/ });

test("a blocking check keeps the wizard on step 1", async () => {
  cp.setupChecks.mockResolvedValue({ checks: [...OK, { id: "origin", status: "blocking" }], ready: false });
  render(<SetupWizard onDone={onDone} />);
  expect(await screen.findByText("setup.check.blocked")).toBeTruthy();
  expect(next().hasAttribute("disabled") || next().getAttribute("aria-disabled") === "true").toBe(true);
  expect(cp.setupChecks).toHaveBeenCalled();
});

test("the account and its authenticator end in one request, then the console", async () => {
  cp.setupChecks.mockResolvedValue({ checks: OK, ready: true });
  const person = userEvent.setup();
  render(<SetupWizard onDone={onDone} />);
  await screen.findByText("PostgreSQL 16");
  await person.click(next());

  await person.type(screen.getByLabelText(/setup\.field\.name/), "Бат");
  await person.type(screen.getByLabelText(/setup\.field\.email/), "op@example.test");
  await person.type(screen.getByLabelText(/^auth\.field\.password/), "a-long-password");
  await person.type(screen.getByLabelText(/setup\.field\.password_again/), "a-different-one");
  await person.click(next());
  // A mismatch stops at step 2 and nothing is asked of the server.
  expect(await screen.findByText("setup.message.password_mismatch")).toBeTruthy();
  expect(cp.setupEnrol).not.toHaveBeenCalled();
  // And it is the repeat field's own error: marked invalid, focused, not an alert above the step.
  const again = screen.getByLabelText(/setup\.field\.password_again/);
  expect(again.getAttribute("aria-invalid")).toBe("true");
  expect(document.activeElement).toBe(again);
  expect(screen.getByLabelText(/setup\.field\.name/).getAttribute("aria-invalid")).not.toBe("true");
  expect(screen.queryByRole("alert")).toBeNull();

  await person.clear(screen.getByLabelText(/setup\.field\.password_again/));
  await person.type(screen.getByLabelText(/setup\.field\.password_again/), "a-long-password");
  await person.click(next());

  expect(await screen.findByText("JBSWY3DPEHPK3PXP")).toBeTruthy();
  expect(cp.setupEnrol).toHaveBeenCalledWith("op@example.test");
  await person.type(screen.getByLabelText(/setup\.field\.code/), "123456");
  await person.click(screen.getByRole("button", { name: /setup\.action\.finish/ }));

  await waitFor(() => expect(cp.setupComplete).toHaveBeenCalledTimes(1));
  expect(cp.setupComplete).toHaveBeenCalledWith({
    name: "Бат",
    email: "op@example.test",
    password: "a-long-password",
    confirm_password: "a-long-password",
    secret: "JBSWY3DPEHPK3PXP",
    code: "123456",
  });
  await person.click(await screen.findByRole("button", { name: /setup\.action\.console/ }));
  expect(onDone).toHaveBeenCalledTimes(1);
});
