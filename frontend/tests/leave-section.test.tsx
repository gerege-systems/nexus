/**
 * Deleting what is yours (src/features/profile/LeaveSection): a founded
 * organisation is deleted after a confirmation and restored with one click;
 * an operator's deletion offers no restore; the account goes after its own
 * confirmation.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({
  foundedOrganisations: vi.fn(),
  deleteFoundedOrganisation: vi.fn(async () => ({ deletion_scheduled_at: "2026-11-22T00:00:00Z" })),
  restoreFoundedOrganisation: vi.fn(async () => ({ restored: true })),
  deleteMyAccount: vi.fn(async () => ({ deletion_scheduled_at: "2026-11-22T00:00:00Z" })),
}));
vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("@/shared/api", async (importOriginal) => ({ ...(await importOriginal<typeof import("@/shared/api")>()), api }));

import { LeaveSection } from "@/features/profile/leave-section";

const assign = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, assign } });
  api.foundedOrganisations.mockResolvedValue({
    organisations: [
      { id: "o1", name: "Гаруда", slug: "garuda", deletion_scheduled_at: null, restorable: false },
      { id: "o2", name: "Хуучин", slug: "old", deletion_scheduled_at: "2026-11-01T00:00:00Z", restorable: true },
      { id: "o3", name: "Операторынх", slug: "op", deletion_scheduled_at: "2026-11-01T00:00:00Z", restorable: false },
    ],
  });
});

test("a founded organisation is deleted after confirming, and one the founder deleted is restored", async () => {
  render(<LeaveSection />);
  const garuda = (await screen.findByText("Гаруда")).closest("li")!;
  await userEvent.click(within(garuda).getByRole("button"));
  await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "base.action.delete" }));
  await waitFor(() => expect(api.deleteFoundedOrganisation).toHaveBeenCalledWith("o1"));

  const old = screen.getByText("Хуучин").closest("li")!;
  await userEvent.click(within(old).getByRole("button", { name: /me.action.restore_organisation/ }));
  expect(api.restoreFoundedOrganisation).toHaveBeenCalledWith("o2");

  expect(within(screen.getByText("Операторынх").closest("li")!).queryByRole("button")).toBeNull();
});

test("the account goes after its own confirmation and the page leaves", async () => {
  render(<LeaveSection />);
  await userEvent.click(await screen.findByRole("button", { name: /me.action.delete_account/ }));
  await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "base.action.delete" }));
  await waitFor(() => expect(api.deleteMyAccount).toHaveBeenCalled());
  expect(assign).toHaveBeenCalledWith("/");
});
