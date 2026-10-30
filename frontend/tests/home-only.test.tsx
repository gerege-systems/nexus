/**
 * The person's own screens (/account) opened from inside an organisation — the
 * account menu's «Миний профайл» — move the session home and stay on the page,
 * rather than showing the home's screen in the organisation's frame.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

const api = vi.hoisted(() => ({
  getMe: vi.fn(),
  getTenants: vi.fn(),
  switchTenant: vi.fn(async () => ({ tenant_id: "h1", switched: true })),
}));

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("@/shell/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shell/api")>()),
  api,
}));

import { resetAccess } from "@/shell/access";
import { forgetTenants } from "@/shell/tenant-choices";
import { HomeOnly } from "@/shell/permissions";

const HOME = { id: "h1", name: "Бат", slug: "home-1", kind: "personal" };
const ORG = { id: "o1", name: "Гэрэгэ", slug: "gerege", kind: "organisation" };
const reload = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  resetAccess();
  forgetTenants();
  Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, reload } });
});

const screenUnderTest = () =>
  render(
    <HomeOnly>
      <p>my profile</p>
    </HomeOnly>,
  );

test("at home the screen renders as it is", async () => {
  api.getMe.mockResolvedValue({ id: "u", is_admin: false, workspace_kind: "personal" });
  screenUnderTest();
  expect(await screen.findByText("my profile")).toBeTruthy();
  expect(api.getTenants).not.toHaveBeenCalled();
});

test("inside an organisation it moves home and stays on the page", async () => {
  api.getMe.mockResolvedValue({ id: "u", is_admin: true, workspace_kind: "organisation" });
  api.getTenants.mockResolvedValue({ tenants: [HOME, ORG], active: [] });
  screenUnderTest();
  await waitFor(() => expect(api.switchTenant).toHaveBeenCalledWith("h1"));
  await waitFor(() => expect(reload).toHaveBeenCalled());
  expect(screen.queryByText("my profile")).toBeNull();
});

test("with no home on the list the screen shows as it is", async () => {
  api.getMe.mockResolvedValue({ id: "u", is_admin: true, workspace_kind: "organisation" });
  api.getTenants.mockResolvedValue({ tenants: [ORG], active: [] });
  screenUnderTest();
  expect(await screen.findByText("my profile")).toBeTruthy();
  expect(api.switchTenant).not.toHaveBeenCalled();
});
