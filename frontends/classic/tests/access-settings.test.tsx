/**
 * /org/settings/access — админ роль ба гишүүдээ харна.
 *
 * Хэрэглэгчийн мэдээлэл эхний render-ийн дараа ирдэг (useAccess нь
 * isAdmin=false-оор эхэлдэг). Дэлгэц ганц удаа ачаалдаг тул түүнээс өмнө
 * mount болбол админд ч зөвхөн нэгдэх хүсэлтийг татаж, «Role ба эрх»,
 * «Хэрэглэгчид» таб хоосон үлддэг байсан (petronet.mn дээр илэрсэн, 2026-09-23).
 */
import { beforeEach, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));

const stub = vi.hoisted(() => ({
  getMe: vi.fn(),
  getAccessOverview: vi.fn(),
  getJoinRequests: vi.fn(),
}));

vi.mock("@/shell/api", () => ({
  api: {
    getMe: stub.getMe,
    getAccessOverview: stub.getAccessOverview,
    getJoinRequests: stub.getJoinRequests,
  },
}));

// The members tab's invitations (member-invitations.test.tsx covers them).
vi.mock("@/portals/org/organisation/api", () => ({ invitationsApi: { list: vi.fn(async () => ({ invitations: [] })) } }));

import AccessSettingsPage from "@/app/(organisation)/org/[org]/settings/access/page";
import { resetAccess } from "@/shell/access";

// The identity is cached per module; each test is a different person.
beforeEach(() => {
  resetAccess();
  vi.clearAllMocks();
});

test("админд роль ба гишүүдийг ачаална", async () => {
  stub.getMe.mockResolvedValue({ id: "u-1", is_admin: true, permissions: [] });
  stub.getJoinRequests.mockResolvedValue({ requests: [] });
  stub.getAccessOverview.mockResolvedValue({
    roles: [{ id: "r-1", code: "manager", name: "Manager", description: "", active: true, system: true, permissions: [] }],
    permissions: [],
    members: [{ membership_id: "m-1", user_id: "u-2", name: "Батболд", email: "batbold@example.mn", is_admin: false, roles: ["r-1"] }],
  });
  render(<AccessSettingsPage />);

  // Role list, not only the detail header: both render the name.
  expect((await screen.findAllByText("Manager")).length).toBeGreaterThan(0);
  expect(stub.getAccessOverview).toHaveBeenCalledTimes(1);

  fireEvent.mouseDown(screen.getByRole("tab", { name: /access.view.tab_members/ }));
  fireEvent.click(screen.getByRole("tab", { name: /access.view.tab_members/ }));
  expect(await screen.findByText("Батболд")).toBeDefined();
});

test("админ бус хүнд зөвхөн нэгдэх хүсэлт", async () => {
  stub.getMe.mockResolvedValue({ id: "u-3", is_admin: false, permissions: ["join_requests.manage"] });
  stub.getJoinRequests.mockResolvedValue({ requests: [] });
  render(<AccessSettingsPage />);

  expect(await screen.findByText("access.message.no_requests")).toBeDefined();
  expect(stub.getAccessOverview).not.toHaveBeenCalled();
});
