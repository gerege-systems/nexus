/**
 * A person's mini apps (src/features/miniapp/person): consent is asked in the
 * shell's own sheet before an app that wants something personal opens; the
 * app opens in a new browsing context cut off from this page; and a blocked
 * window still leaves the person a way in.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PUBLIC_APP, refusal } from "./helpers/miniapp";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));

const stub = vi.hoisted(() => ({
  personApps: vi.fn(),
  consent: vi.fn(),
  launch: vi.fn(),
  disconnect: vi.fn(),
  installPersonApp: vi.fn(),
  getMe: vi.fn(),
}));
vi.mock("@/features/miniapp/api/miniapp", async (original) => ({
  ...(await original<typeof import("@/features/miniapp/api/miniapp")>()),
  miniappApi: stub,
}));
vi.mock("@/shell/api", () => ({
  api: { installPersonApp: stub.installPersonApp, getMe: stub.getMe },
  apiBase: () => "http://localhost:8080/api/v1",
}));

import { MiniApps } from "@/features/miniapp/person/mini-apps";
import { resetAccess } from "@/shell/access";

const LAUNCH = {
  launch_code: "gml_x",
  url: "https://shop.example.mn/?launch=gml_x",
  expires_at: "2026-10-22T05:01:00Z",
  bridge_methods: null,
  testing: false,
};

beforeEach(() => {
  resetAccess();
  stub.getMe.mockResolvedValue({ id: "p-1", is_admin: false });
});

function fakeWindow() {
  const replace = vi.fn();
  const target = { opener: {} as unknown, closed: false, close: vi.fn(), location: { replace } };
  return { target, replace };
}

test("an app asking for e-mail is consented to in the shell, then opens cut off from it", async () => {
  stub.personApps.mockResolvedValue({ apps: [PUBLIC_APP] });
  stub.consent.mockResolvedValue({ slug: "shop", granted_scopes: ["profile.email", "profile.basic"] });
  stub.launch.mockResolvedValue(LAUNCH);
  const { target, replace } = fakeWindow();
  const open = vi.spyOn(window, "open").mockReturnValue(target as unknown as Window);
  render(<MiniApps />);

  fireEvent.click(await screen.findByRole("button", { name: /miniapp\.person\.open_details/ }));
  fireEvent.click(await screen.findByRole("button", { name: /miniapp\.person\.open \{/ }));

  // Nothing opened yet: the consent sheet comes first, naming what is shared.
  expect(open).not.toHaveBeenCalled();
  await screen.findByRole("button", { name: "miniapp.consent.allow" });
  // Once in the app's own list of what it learns, once in the consent sheet over it.
  expect(screen.getAllByText("miniapp.consent_scope.profile.email")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "miniapp.consent.allow" }));

  // The window is reserved inside the click, before any request.
  expect(open).toHaveBeenCalledWith("", "_blank");
  await waitFor(() => expect(stub.consent).toHaveBeenCalledWith("shop", ["profile.email"]));
  await waitFor(() => expect(replace).toHaveBeenCalledWith(LAUNCH.url));
  expect(stub.launch).toHaveBeenCalledWith("shop");
  expect(target.opener).toBeNull();
  // Connected now, on the tile and in the sheet.
  expect((await screen.findAllByText("miniapp.person.connected")).length).toBeGreaterThan(0);
});

test("an app the person already agreed to opens straight away", async () => {
  stub.personApps.mockResolvedValue({ apps: [{ ...PUBLIC_APP, connected: true, granted_scopes: ["profile.basic", "profile.email"] }] });
  stub.launch.mockResolvedValue(LAUNCH);
  const { target, replace } = fakeWindow();
  vi.spyOn(window, "open").mockReturnValue(target as unknown as Window);
  render(<MiniApps />);

  fireEvent.click(await screen.findByRole("button", { name: /miniapp\.person\.open_details/ }));
  fireEvent.click(await screen.findByRole("button", { name: /miniapp\.person\.open \{/ }));
  await waitFor(() => expect(replace).toHaveBeenCalledWith(LAUNCH.url));
  expect(stub.consent).not.toHaveBeenCalled();
});

test("a blocked window leaves a link, and a 428 asks for what the server says is missing", async () => {
  stub.personApps.mockResolvedValue({ apps: [{ ...PUBLIC_APP, scopes: ["profile.basic"], consent_scopes: [] }] });
  stub.launch.mockRejectedValueOnce(refusal(428, { code: "consent_required", scopes: ["profile.email"] })).mockResolvedValueOnce(LAUNCH);
  stub.consent.mockResolvedValue({ slug: "shop", granted_scopes: ["profile.basic", "profile.email"] });
  vi.spyOn(window, "open").mockReturnValue(null);
  render(<MiniApps />);

  fireEvent.click(await screen.findByRole("button", { name: /miniapp\.person\.open_details/ }));
  fireEvent.click(await screen.findByRole("button", { name: /miniapp\.person\.open \{/ }));
  expect(await screen.findByText("miniapp.consent_scope.profile.email")).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "miniapp.consent.allow" }));

  await waitFor(() => expect(stub.consent).toHaveBeenCalledWith("shop", ["profile.email"]));
  expect(await screen.findByText("miniapp.person.blocked_title")).toBeDefined();
  const link = screen.getByRole("link", { name: /miniapp\.person\.open \{/ }) as HTMLAnchorElement;
  expect(link.href).toBe(LAUNCH.url);
  expect(link.rel).toContain("noopener");
});

test("not turned on for this person: the screen offers to turn it on", async () => {
  stub.personApps.mockRejectedValueOnce(refusal(403, { error: "app not installed" })).mockResolvedValueOnce({ apps: [] });
  stub.installPersonApp.mockResolvedValue(undefined);
  render(<MiniApps />);

  fireEvent.click(await screen.findByRole("button", { name: "miniapp.person.turn_on" }));
  await waitFor(() => expect(stub.installPersonApp).toHaveBeenCalledWith("miniapp"));
  expect(await screen.findByText("miniapp.person.empty_title")).toBeDefined();
});

test("an app under maintenance cannot be opened", async () => {
  stub.personApps.mockResolvedValue({ apps: [{ ...PUBLIC_APP, status: "maintenance" }] });
  render(<MiniApps />);
  fireEvent.click(await screen.findByRole("button", { name: /miniapp\.person\.open_details/ }));
  const button = (await screen.findAllByRole("button", { name: "miniapp.status.maintenance" })).at(-1) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
});
