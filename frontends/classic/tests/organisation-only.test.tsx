/**
 * An organisation's screen opened from the person's home (every sign-in lands
 * there) asks for the organisation instead of answering 403 — and with only
 * one, moves there itself and stays on the same page.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({
  getMe: vi.fn(),
  getTenants: vi.fn(),
  switchTenant: vi.fn(async () => ({ tenant_id: "o1", switched: true })),
}));

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("@/shell/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shell/api")>()),
  api,
}));

import { resetAccess } from "@/shell/access";
import { forgetTenants } from "@/shell/tenant-choices";
import { OrganisationOnly } from "@/shell/permissions";

const HOME = { id: "h1", name: "Бат", slug: "u-1", kind: "personal" };
const ORG = (id: string, name: string) => ({ id, name, slug: id, kind: "organisation" });
const reload = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  resetAccess();
  forgetTenants();
  Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, reload } });
});

const screenUnderTest = () =>
  render(
    <OrganisationOnly>
      <p>clients</p>
    </OrganisationOnly>,
  );

test("inside an organisation the screen renders as it is", async () => {
  api.getMe.mockResolvedValue({ id: "u", is_admin: false, workspace_kind: "organisation" });
  screenUnderTest();
  expect(await screen.findByText("clients")).toBeTruthy();
  expect(api.getTenants).not.toHaveBeenCalled();
});

test("at home with one organisation it moves there and stays on the page", async () => {
  api.getMe.mockResolvedValue({ id: "u", is_admin: false, workspace_kind: "personal" });
  api.getTenants.mockResolvedValue({ tenants: [HOME, ORG("o1", "Гэрэгэ")], active: [] });
  screenUnderTest();
  await waitFor(() => expect(api.switchTenant).toHaveBeenCalledWith("o1"));
  await waitFor(() => expect(reload).toHaveBeenCalled());
  expect(screen.queryByText("clients")).toBeNull();
});

test("at home with several organisations it asks which one", async () => {
  api.getMe.mockResolvedValue({ id: "u", is_admin: false, workspace_kind: "personal" });
  api.getTenants.mockResolvedValue({ tenants: [HOME, ORG("o1", "Гэрэгэ"), ORG("o2", "Гаруда")], active: [] });
  screenUnderTest();
  await userEvent.click(await screen.findByRole("button", { name: /Гаруда/ }));
  await waitFor(() => expect(api.switchTenant).toHaveBeenCalledWith("o2"));
  expect(reload).toHaveBeenCalled();
  expect(screen.queryByText("clients")).toBeNull();
});
