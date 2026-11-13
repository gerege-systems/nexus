/**
 * The «Ажилтан» screen's invitations (src/features/organisation/member-invitations.tsx): an administrator invites a
 * person by registration number and name, sees the pending invitations the server lists (masked), and revokes one.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));

const stub = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn(), revoke: vi.fn() }));
vi.mock("@/features/organisation/api", () => ({ invitationsApi: stub }));

import { MemberInvitations } from "@/features/organisation/member-invitations";
import type { Role } from "@/features/organisation/members-phone";

const roles: Role[] = [
  { id: "r-clerk", code: "clerk", name: "Clerk", description: "", active: true, system: false, permissions: [] },
  { id: "r-admin", code: "admin", name: "Admin", description: "", active: true, system: true, permissions: [] },
];

const pending = {
  id: "i-1",
  reg_number: "УБ******11",
  name: "Бат Дорж",
  role_id: "r-clerk",
  role_name: "Clerk",
  created_at: "2026-11-13T00:00:00Z",
  expires_at: "2026-11-27T00:00:00Z",
  expired: false,
};

beforeEach(() => {
  vi.clearAllMocks();
});

test("lists the pending invitations, masked as the server sent them", async () => {
  stub.list.mockResolvedValue({ invitations: [pending] });
  render(<MemberInvitations roles={roles} />);

  expect(await screen.findByText("Бат Дорж")).toBeTruthy();
  expect(screen.getByText(/УБ\*{6}11 · Clerk/)).toBeTruthy();
});

test("an empty list says so", async () => {
  stub.list.mockResolvedValue({ invitations: [] });
  render(<MemberInvitations roles={roles} />);
  expect(await screen.findByText("access.message.no_invites")).toBeTruthy();
});

test("a list that cannot be read says so instead of «no invitations»", async () => {
  stub.list.mockRejectedValue(new Error("down"));
  render(<MemberInvitations roles={roles} />);
  expect(await screen.findByText("access.message.invites_failed")).toBeTruthy();
  expect(screen.queryByText("access.message.no_invites")).toBeNull();
});

test("invites by registration number and name with the default role, then reloads the list", async () => {
  stub.list.mockResolvedValue({ invitations: [] });
  stub.create.mockResolvedValue({ id: "i-2", expires_at: "2026-11-27T00:00:00Z" });
  const person = userEvent.setup();
  render(<MemberInvitations roles={roles} />);
  await screen.findByText("access.message.no_invites");

  await person.type(screen.getByLabelText(/access\.field\.invite_reg/), " УБ90010111 ");
  await person.type(screen.getByLabelText(/access\.field\.invite_name/), "Дорж Бат");
  await person.click(screen.getByRole("button", { name: /access\.action\.invite/ }));

  await waitFor(() => expect(stub.create).toHaveBeenCalledTimes(1));
  expect(stub.create).toHaveBeenCalledWith({ reg_number: "УБ90010111", name: "Дорж Бат", role_id: undefined });
  await waitFor(() => expect(stub.list).toHaveBeenCalledTimes(2));
});

test("revokes a pending invitation", async () => {
  stub.list.mockResolvedValue({ invitations: [pending] });
  stub.revoke.mockResolvedValue({ status: "revoked" });
  const person = userEvent.setup();
  render(<MemberInvitations roles={roles} />);
  await screen.findByText("Бат Дорж");

  await person.click(screen.getByRole("button", { name: /access\.action\.revoke_invite/ }));
  await waitFor(() => expect(stub.revoke).toHaveBeenCalledWith("i-1"));
});
