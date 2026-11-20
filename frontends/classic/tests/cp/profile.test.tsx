// @vitest-environment jsdom
import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import type { MyActivity } from "@/portals/admin/console/api";

const api = vi.hoisted(() => ({
  myActivity: vi.fn(),
}));

vi.mock("@/shared/i18n", () => import("../helpers/i18n"));
// The account (src/portals/admin/console/ProfileAccount) is on the dashboard, inside the frame.
vi.mock("@/portals/admin/console/console", () => import("../helpers/console"));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/cp/profile",
}));
vi.mock("@/portals/admin/console/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/portals/admin/console/api")>()),
  cp: api,
}));

import ProfileDashboard from "@/app/cp/profile/page";
import ConsoleAccountPage from "@/app/cp/config/account/page";

function activity(overrides: Partial<MyActivity> = {}): MyActivity {
  return {
    account: {
      id: "op-me",
      email: "me@example.test",
      name: "Мөнх Оператор",
      role: "operator",
      created_at: "2026-08-01T09:00:00+08:00",
      last_login_at: "2026-08-28T09:15:00+08:00",
      eid_linked: true,
    },
    activity: [],
    actions_last_7_days: 0,
    ...overrides,
  };
}

test("the dashboard shows who is signed in, e-ID status, and recent activity", async () => {
  api.myActivity.mockResolvedValue(
    activity({
      activity: [
        {
          id: "a1",
          operator_id: "op-me",
          operator_email: "me@example.test",
          action: "tenant.suspend",
          target_type: "tenant",
          target_id: "t1",
          reason: "хуулийн шаардлага",
          before: null,
          after: null,
          ip: "",
          created_at: "2026-08-29T10:00:00+08:00",
          target_name: "Гэрэгэ ХХК",
        },
      ],
      actions_last_7_days: 3,
    }),
  );

  render(<ProfileDashboard />);

  // The account itself (name, password, e-ID) is Тохиргоо › Бүртгэл; the dashboard says it in figures.
  expect(await screen.findByText("cp.profile.eid_linked")).toBeTruthy();
  expect(screen.getByText("me@example.test")).toBeTruthy();
  expect(screen.getByText("tenant.suspend")).toBeTruthy();
  // The target is named, not shown as its type and id.
  expect(screen.getByText("Гэрэгэ ХХК")).toBeTruthy();
  expect(screen.queryByText(/tenant · t1/)).toBeNull();
  expect(screen.getByText("3")).toBeTruthy();
});

test("no activity yet shows the empty message", async () => {
  api.myActivity.mockResolvedValue(activity({ account: { ...activity().account, eid_linked: false } }));

  render(<ProfileDashboard />);

  expect(await screen.findByText("profile.dashboard.no_activity")).toBeTruthy();
  expect(await screen.findByText("cp.profile.eid_not_linked")).toBeTruthy();
});

test("Тохиргоо › Бүртгэл shows the operator's account: name and address", async () => {
  api.myActivity.mockResolvedValue(activity());
  render(<ConsoleAccountPage />);
  expect(await screen.findByText("Мөнх Оператор")).toBeTruthy();
  expect(screen.getByText("me@example.test")).toBeTruthy();
});
