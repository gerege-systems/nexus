// @vitest-environment jsdom
import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { MyActivity } from "@/portals/admin/console/api";

const api = vi.hoisted(() => ({
  changePassword: vi.fn(),
  changeName: vi.fn(),
  myActivity: vi.fn(),
  me: vi.fn(),
  eidStart: vi.fn(),
  linkEID: vi.fn(),
  unlinkEID: vi.fn(),
}));

vi.mock("@/shared/i18n", () => import("../helpers/i18n"));
vi.mock("@/portals/admin/console/console", () => import("../helpers/console"));
vi.mock("@/portals/admin/console/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/portals/admin/console/api")>()),
  cp: api,
}));

// The e-ID flow itself is tested on its own; here it only reports the link done.
vi.mock("@/features/auth/eid-login", () => ({
  default: ({ onLinked }: { onLinked?: () => void }) => (
    <button type="button" onClick={() => onLinked?.()}>
      approve on phone
    </button>
  ),
}));

import ProfileAccount from "@/portals/admin/console/profile-account";

function activity(overrides: Partial<MyActivity["account"]> = {}): MyActivity {
  return {
    account: {
      id: "op-me",
      email: "me@example.test",
      name: "Мөнх Оператор",
      role: "operator",
      created_at: "2026-08-01T09:00:00+08:00",
      last_login_at: "2026-08-28T09:15:00+08:00",
      eid_linked: true,
      ...overrides,
    },
    activity: [],
    actions_last_7_days: 0,
  };
}

test("the account screen shows who is signed in and changes the password from here", async () => {
  api.myActivity.mockResolvedValue(activity());
  api.changePassword.mockResolvedValue({ status: "changed" });
  const person = userEvent.setup();

  render(<ProfileAccount />);
  expect(await screen.findByText("me@example.test")).toBeTruthy();
  expect(screen.getAllByText("cp.role.operator").length).toBeGreaterThan(0);

  await person.click(screen.getByRole("button", { name: "cp.action.change_password" }));
  const dialog = screen.getByRole("dialog", { name: "cp.action.change_password" });
  const fields = dialog.querySelectorAll("input[type=password]");
  await person.type(fields[0], "old one");
  await person.type(fields[1], "new one that is long");
  await person.type(fields[2], "new one that is long");
  await person.click(screen.getByRole("button", { name: "base.action.save" }));
  expect(api.changePassword).toHaveBeenCalledWith("old one", "new one that is long");
});

test("an operator without an e-ID is offered to link one", async () => {
  api.myActivity.mockResolvedValue(activity({ eid_linked: false }));
  render(<ProfileAccount />);
  expect(await screen.findByRole("button", { name: "cp.action.link_eid" })).toBeTruthy();
});

test("once the e-ID is linked the dialog closes and the account says so", async () => {
  api.myActivity.mockResolvedValue(activity({ eid_linked: false }));
  const person = userEvent.setup();
  render(<ProfileAccount />);

  await person.click(await screen.findByRole("button", { name: "cp.action.link_eid" }));
  await person.click(screen.getByRole("button", { name: "approve on phone" }));

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("button", { name: "cp.action.unlink_eid" })).toBeTruthy();
});

test("the operator changes their own name in place", async () => {
  api.myActivity.mockResolvedValue(activity());
  api.changeName.mockResolvedValue({ status: "changed" });
  const person = userEvent.setup();

  render(<ProfileAccount />);
  await person.click(await screen.findByRole("button", { name: "cp.action.change_name" }));
  const field = screen.getByRole("textbox", { name: "cp.field.name" });
  await person.clear(field);
  await person.type(field, "  Бат-Эрдэнэ ");
  await person.click(screen.getByRole("button", { name: "cp.action.save" }));

  expect(api.changeName).toHaveBeenCalledWith("Бат-Эрдэнэ");
  // Read again, so the screen shows what was saved.
  expect(api.myActivity).toHaveBeenCalledTimes(2);
});
