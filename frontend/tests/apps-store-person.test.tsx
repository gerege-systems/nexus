/**
 * /account/apps is a home's App Store: the person's own
 * (src/features/store/PersonStore) — GET /person/apps, installed for this
 * account — and the organisation's catalogue is never asked for.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/account/apps",
  useSearchParams: () => new URLSearchParams(),
}));

const stub = vi.hoisted(() => ({ getMe: vi.fn(), listPersonApps: vi.fn(), installPersonApp: vi.fn(), getStoreApps: vi.fn() }));
vi.mock("@/shell/api", () => ({
  api: new Proxy(stub as Record<string, unknown>, { get: (target, key: string) => target[key] ?? vi.fn(async () => ({})) }),
}));

import AppStorePage from "@/app/(account)/account/(home)/apps/page";
import { resetAccess } from "@/shell/access";

beforeEach(() => {
  vi.clearAllMocks();
  resetAccess();
});

test("in a home, /account/apps lists the person's apps and installs one for this account", async () => {
  stub.getMe.mockResolvedValue({ id: "u-1", workspace_kind: "personal" });
  stub.listPersonApps.mockResolvedValue([
    {
      id: "a-1",
      slug: "notes",
      name: "Тэмдэглэл",
      description: "",
      source: "catalog",
      runnable: true,
      installed: false,
      enabled: false,
      version: "1.0.0",
    },
  ]);
  stub.installPersonApp.mockResolvedValue({ status: "installed", app: "notes" });

  render(<AppStorePage />);

  expect(await screen.findByText("Тэмдэглэл")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /app_store\.action\.install|Суулгах/ }));
  await waitFor(() => expect(stub.installPersonApp).toHaveBeenCalledWith("notes"));
  expect(stub.getStoreApps).not.toHaveBeenCalled();
});
