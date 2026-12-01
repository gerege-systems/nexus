/**
 * The organisation's front page reads everything from the organisation as it
 * is: the setup steps are done when what they ask for exists, the profile
 * figure is the share of its fields that are filled, and the trail is an
 * administrator's.
 */

import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/portals/org/organisation/organisation-profile", () => ({ default: () => null }));
const access = vi.hoisted(() => ({ isAdmin: true }));
vi.mock("@/shell/access", () => ({
  useAccess: () => ({ me: { name: "Dev Admin" }, isAdmin: access.isAdmin, can: () => access.isAdmin }),
  useOrgPath: () => (path: string) => path,
}));
const org = {
  tenant_id: "t1",
  slug: "dev-org",
  name: "Dev байгууллага",
  legal_name: "Dev байгууллага",
  registration_number: "",
  tax_number: "",
  country_code: "MN",
  province: "",
  district: "",
  khoroo: "",
  address_line: "",
  postal_code: "",
  phone: "",
  email: "",
  website: "",
  logo_url: "",
  timezone: "Asia/Ulaanbaatar",
  locale: "mn",
  currency: "MNT",
  join_policy: "on_request",
};
const dashboard = vi.hoisted(() => ({
  value: { members: 1, apps: 0, actions_last_7_days: 0, can_read_activity: true, activity: [] as unknown[] },
}));
vi.mock("@/shell/api", () => ({
  api: {
    getOrganisation: async () => org,
    getOrganisationDashboard: async () => dashboard.value,
    getAccessOverview: async () => ({ members: [] }),
    getMenus: async () => [],
  },
}));

import { OrganisationBoard } from "@/portals/org/organisation/org-board";
import { OrganisationDesk } from "@/portals/org/organisation/desk-org";

// «Нүүр» is the desk (what is left to set up); the overview (figures, charts, trail) is the bar's 📊 › «Тойм».
const Page = () => (
  <>
    <OrganisationDesk />
    <OrganisationBoard />
  </>
);

afterEach(cleanup);

test("a new organisation: «Нүүр», what is left to set up, the profile two fields in nine", async () => {
  access.isAdmin = true;
  render(<Page />);
  expect(await screen.findByRole("heading", { level: 1, name: "board.dash.home" })).toBeTruthy();
  expect((await screen.findAllByText("core.dashboard.setup.profile_t")).length).toBeGreaterThan(0);
  expect(screen.getAllByText("core.dashboard.setup.members_t").length).toBeGreaterThan(0);
  expect(screen.getAllByText("core.dashboard.setup.app_t").length).toBeGreaterThan(0);
  expect(screen.getByText("2/9")).toBeTruthy();
  // The month and kind charts, the trail open to an administrator.
  expect(screen.getByRole("heading", { name: "Үйлдэл сар бүрээр" })).toBeTruthy();
});

test("everything in place: nothing left to set up, the figures count fields", async () => {
  access.isAdmin = true;
  dashboard.value = { ...dashboard.value, members: 3, apps: 2 };
  Object.assign(org, {
    registration_number: "1234567",
    tax_number: "7654321",
    province: "Улаанбаатар",
    address_line: "1-р хороо",
    phone: "70000000",
    email: "info@example.test",
    website: "https://example.test",
    logo_url: "/logo.png",
  });
  render(<Page />);
  expect(await screen.findByText("9/9")).toBeTruthy();
  expect(screen.queryByText("core.dashboard.setup.profile_t")).toBeNull();
  expect(screen.queryByText("core.dashboard.setup.members_t")).toBeNull();
});

test("a member who is not an admin sees why the trail is closed, no charts and no setup", async () => {
  access.isAdmin = false;
  dashboard.value = { ...dashboard.value, members: 1, apps: 0, can_read_activity: false };
  render(<Page />);
  expect(await screen.findByText("core.dashboard.locked_t")).toBeTruthy();
  expect(screen.queryByText("core.dashboard.setup.app_t")).toBeNull();
  expect(screen.queryByRole("heading", { name: "Үйлдэл сар бүрээр" })).toBeNull();
});
