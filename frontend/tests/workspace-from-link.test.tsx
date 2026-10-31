import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";

const nav = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(nav.search) }));
const stub = vi.hoisted(() => ({ getMe: vi.fn(), switchTenant: vi.fn() }));
vi.mock("@/shell/api", () => ({ api: stub }));
vi.mock("@/shell/access", () => ({ resetAccess: vi.fn() }));
vi.mock("@/shell/tenant-choices", () => ({ forgetTenants: vi.fn() }));

import { WorkspaceFromLink } from "@/shell/workspace-from-link";

const replace = vi.fn();
let history: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.clearAllMocks();
  history = vi.spyOn(window.history, "replaceState");
  nav.search = "ws=org-2";
  vi.stubGlobal("location", { ...window.location, href: "http://x.localhost/apps/docs/c1?ws=org-2", replace });
});
afterEach(() => {
  vi.unstubAllGlobals();
  history.mockRestore();
});

test("a link naming another organisation switches there, then opens without ?ws", async () => {
  stub.getMe.mockResolvedValue({ tenant_id: "home-1" });
  stub.switchTenant.mockResolvedValue(undefined);
  render(<WorkspaceFromLink />);
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/apps/docs/c1"));
  expect(stub.switchTenant).toHaveBeenCalledWith("org-2");
});

test("already there: no switch, the address loses ?ws", async () => {
  stub.getMe.mockResolvedValue({ tenant_id: "org-2" });
  render(<WorkspaceFromLink />);
  await waitFor(() => expect(history).toHaveBeenCalledWith(null, "", "/apps/docs/c1"));
  expect(stub.switchTenant).not.toHaveBeenCalled();
  expect(replace).not.toHaveBeenCalled();
});

test("refused (not a member): stays, no reload", async () => {
  stub.getMe.mockResolvedValue({ tenant_id: "home-1" });
  stub.switchTenant.mockRejectedValue(new Error("403"));
  render(<WorkspaceFromLink />);
  await waitFor(() => expect(history).toHaveBeenCalledWith(null, "", "/apps/docs/c1"));
  expect(replace).not.toHaveBeenCalled();
});
