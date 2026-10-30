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
vi.mock("@/features/organisation/organisation-profile", () => ({ default: () => null }));
const phone = vi.hoisted(() => ({ on: false }));
vi.mock("@/shared/hooks/use-phone", () => ({ usePhone: () => phone.on }));
const access = vi.hoisted(() => ({ isAdmin: true }));
vi.mock("@/shell/access", () => ({
  useAccess: () => ({ me: { name: "Dev Admin" }, isAdmin: access.isAdmin, can: () => access.isAdmin }),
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

import Page from "@/app/(organisation)/organisation/dashboard/page";

afterEach(cleanup);

test("a new organisation: one step of four done, the profile two fields in nine", async () => {
  access.isAdmin = true;
  render(<Page />);
  expect(await screen.findByText("1 / 4")).toBeTruthy();
  expect(screen.getByText("2 / 9")).toBeTruthy();
  // The display and legal names are filled: 2 of 9 is 22%.
  expect(screen.getByText("22")).toBeTruthy();
});

test("everything in place: no setup card, the figures count fields", async () => {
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
  expect(await screen.findByText("/9")).toBeTruthy();
  expect(screen.queryByText(/\d \/ 4/)).toBeNull();
  expect(screen.getAllByText("core.dashboard.registered").length).toBeGreaterThan(0);
});

test("a member who is not an admin sees why the trail is closed, and no setup", async () => {
  access.isAdmin = false;
  dashboard.value = { ...dashboard.value, can_read_activity: false };
  render(<Page />);
  expect(await screen.findByText("core.dashboard.locked_t")).toBeTruthy();
  expect(screen.queryByText("core.dashboard.setup.title")).toBeNull();
});

test("on a phone: the setup as four steps and the figures, the record left to Тохиргоо", async () => {
  phone.on = true;
  access.isAdmin = true;
  dashboard.value = { ...dashboard.value, members: 1, apps: 0, can_read_activity: true };
  Object.assign(org, { registration_number: "", tax_number: "", province: "", address_line: "", phone: "", email: "" });
  render(<Page />);
  expect(await screen.findByText("1 / 4")).toBeTruthy();
  expect(screen.getByText("core.dashboard.setup.profile_t")).toBeTruthy();
  expect(screen.getByText("core.dashboard.week")).toBeTruthy();
  expect(screen.queryByText("core.dashboard.fact.reg_no")).toBeNull();
  phone.on = false;
});
