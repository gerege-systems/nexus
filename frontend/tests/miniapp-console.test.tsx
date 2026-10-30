/**
 * The mini app developer console (src/features/miniapp/dev): a save names the
 * version it edited and survives somebody else's; a secret is shown once and
 * the sheet will not let go of it until the developer says it is saved; a
 * submit that is not ready names every missing piece.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { APP, refusal } from "./helpers/miniapp";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));

const stub = vi.hoisted(() => ({
  listApps: vi.fn(),
  getApp: vi.fn(),
  register: vi.fn(),
  update: vi.fn(),
  audit: vi.fn(),
  checkManifest: vi.fn(),
  validateManifest: vi.fn(),
  issueCredentials: vi.fn(),
  setWebhook: vi.fn(),
  submit: vi.fn(),
  getMe: vi.fn(),
  push: vi.fn(),
}));
vi.mock("@/features/miniapp/api/miniapp", async (original) => ({
  ...(await original<typeof import("@/features/miniapp/api/miniapp")>()),
  miniappApi: stub,
}));
vi.mock("@/shell/api", () => ({ api: { getMe: stub.getMe }, apiBase: () => "http://localhost:8080/api/v1" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: stub.push }), usePathname: () => "/apps/miniapp/apps" }));

import { SettingsTab } from "@/features/miniapp/dev/settings-tab";
import { CredentialsTab } from "@/features/miniapp/dev/credentials-tab";
import { ReviewCard } from "@/features/miniapp/dev/review-card";
import { DevApps } from "@/features/miniapp/dev/dev-apps";
import { resetAccess } from "@/shell/access";

beforeEach(() => {
  resetAccess();
  stub.getMe.mockResolvedValue({ id: "dev-1", is_admin: false, permissions: ["miniapp.read", "miniapp.manage"] });
});

test("a save sends only what changed, with the version it was editing", async () => {
  const onChange = vi.fn();
  stub.update.mockResolvedValue({ ...APP, name: "Шинэ дэлгүүр", version: 4 });
  render(<SettingsTab app={APP} manage onChange={onChange} reload={vi.fn()} />);

  fireEvent.change(screen.getByLabelText("miniapp.field.name"), { target: { value: "Шинэ дэлгүүр" } });
  expect(screen.getByText("miniapp.settings.unsaved")).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "miniapp.settings.save" }));

  await waitFor(() => expect(stub.update).toHaveBeenCalledWith(APP.id, 3, { name: "Шинэ дэлгүүр" }));
  await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ version: 4 })));
});

test("a version conflict offers the newer copy instead of overwriting it", async () => {
  stub.update.mockRejectedValue(refusal(409, { code: "version_conflict", version: 5 }));
  const fresh = { ...APP, name: "Өөр хүний засвар", version: 5 };
  const reload = vi.fn().mockResolvedValue(fresh);
  render(<SettingsTab app={APP} manage onChange={vi.fn()} reload={reload} />);

  fireEvent.change(screen.getByLabelText("miniapp.field.name"), { target: { value: "Миний засвар" } });
  fireEvent.click(screen.getByRole("button", { name: "miniapp.settings.save" }));

  expect(await screen.findByText("miniapp.settings.conflict_title")).toBeDefined();
  // No second save against the stale version while the conflict stands.
  expect((screen.getByRole("button", { name: "miniapp.settings.save" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "miniapp.settings.conflict_reload" }));
  await waitFor(() => expect((screen.getByLabelText("miniapp.field.name") as HTMLInputElement).value).toBe("Өөр хүний засвар"));
  expect(screen.queryByText("miniapp.settings.conflict_title")).toBeNull();
});

test("an approved app's entry URL is locked; its name is not", () => {
  render(<SettingsTab app={{ ...APP, review_status: "approved", status: "active" }} manage onChange={vi.fn()} reload={vi.fn()} />);
  expect((screen.getByLabelText("miniapp.field.entry_url") as HTMLInputElement).disabled).toBe(true);
  expect((screen.getByLabelText("miniapp.field.name") as HTMLInputElement).disabled).toBe(false);
});

test("an app in review is read-only and says why", () => {
  render(<SettingsTab app={{ ...APP, review_status: "in_review" }} manage onChange={vi.fn()} reload={vi.fn()} />);
  expect(screen.getByText("miniapp.settings.locked_review")).toBeDefined();
  expect((screen.getByLabelText("miniapp.field.name") as HTMLInputElement).disabled).toBe(true);
  expect(screen.queryByRole("button", { name: "miniapp.settings.save" })).toBeNull();
});

test("a secret is shown once, and the sheet holds it until the developer says it is saved", async () => {
  stub.issueCredentials.mockResolvedValue({
    client_id: APP.live_client_id,
    client_secret: "mapp_sk_live_s3cr3t",
    environment: "live",
    notice: "",
  });
  const reload = vi.fn().mockResolvedValue({ ...APP, has_live_secret: true, version: 4 });
  render(<CredentialsTab app={APP} manage reload={reload} />);

  // Two cards, test then live; each offers to issue.
  const issue = screen.getAllByRole("button", { name: "miniapp.credentials.issue" });
  expect(issue).toHaveLength(2);
  fireEvent.click(issue[1]);
  const confirm = (await screen.findAllByRole("button", { name: "miniapp.credentials.issue" })).at(-1)!;
  fireEvent.click(confirm);

  await waitFor(() => expect(stub.issueCredentials).toHaveBeenCalledWith(APP.id, "live"));
  expect((await screen.findByTestId("miniapp-secret")).textContent).toBe("mapp_sk_live_s3cr3t");
  const done = screen.getByRole("button", { name: "miniapp.secret.done" }) as HTMLButtonElement;
  expect(done.disabled).toBe(true);
  // Escape does not take it away while it is unsaved.
  fireEvent.keyDown(document.activeElement || document.body, { key: "Escape" });
  expect(screen.queryByTestId("miniapp-secret")).not.toBeNull();

  fireEvent.click(screen.getByRole("checkbox", { name: /miniapp\.secret\.saved/ }));
  expect(done.disabled).toBe(false);
  fireEvent.click(done);
  await waitFor(() => expect(screen.queryByText("mapp_sk_live_s3cr3t")).toBeNull());
  expect(reload).toHaveBeenCalled();
});

test("a submit that is not ready lists every missing piece", async () => {
  stub.submit.mockRejectedValue(
    refusal(400, {
      code: "not_ready",
      details: [
        { path: "privacy_url", message: "Нууцлалын бодлогын холбоос шаардлагатай" },
        { path: "credentials", message: "Live client secret үүсгэнэ үү" },
      ],
    }),
  );
  const onGoTo = vi.fn();
  render(<ReviewCard app={APP} manage onChange={vi.fn()} onGoTo={onGoTo} />);

  // The checklist knows before the server does, and points at the fixing tab.
  fireEvent.click(screen.getAllByRole("button", { name: "miniapp.tab.manifest" })[0]);
  expect(onGoTo).toHaveBeenCalledWith("manifest");

  fireEvent.click(screen.getByRole("button", { name: "miniapp.review_card.submit" }));
  const sheetSubmit = (await screen.findAllByRole("button", { name: "miniapp.review_card.submit" })).at(-1)!;
  fireEvent.click(sheetSubmit);

  expect(await screen.findByText("Нууцлалын бодлогын холбоос шаардлагатай")).toBeDefined();
  expect(screen.getByText("Live client secret үүсгэнэ үү")).toBeDefined();
});

test("registering opens the new app's editor; a taken slug is said on the slug", async () => {
  stub.listApps.mockResolvedValue({ apps: [] });
  stub.register
    .mockRejectedValueOnce(refusal(409, { code: "slug_taken" }))
    .mockResolvedValueOnce({ ...APP, id: "11111111-2222-3333-4444-555555555555" });
  render(<DevApps />);

  // The header and the empty state both offer it.
  fireEvent.click((await screen.findAllByRole("button", { name: "miniapp.action.register" }))[0]);
  const sheet = await screen.findByRole("dialog");
  fireEvent.change(within(sheet).getByLabelText("miniapp.field.slug"), { target: { value: "Shop" } });
  fireEvent.change(within(sheet).getByLabelText("miniapp.field.name"), { target: { value: "Дэлгүүр" } });
  fireEvent.change(within(sheet).getByLabelText("miniapp.field.entry_url"), { target: { value: "https://shop.example.mn/" } });
  fireEvent.click(within(sheet).getByRole("button", { name: "miniapp.register.submit" }));

  expect(await within(sheet).findByText("miniapp.refusal.slug_taken")).toBeDefined();
  expect(stub.register).toHaveBeenCalledWith(
    expect.objectContaining({ slug: "shop", entry_url: "https://shop.example.mn/", category: "services" }),
  );

  fireEvent.change(within(sheet).getByLabelText("miniapp.field.slug"), { target: { value: "shop-2" } });
  fireEvent.click(within(sheet).getByRole("button", { name: "miniapp.register.submit" }));
  await waitFor(() => expect(stub.push).toHaveBeenCalledWith("/apps/miniapp/apps/11111111-2222-3333-4444-555555555555"));
});

test("without miniapp.manage there is nothing to press", async () => {
  stub.getMe.mockResolvedValue({ id: "dev-2", is_admin: false, permissions: ["miniapp.read"] });
  stub.listApps.mockResolvedValue({ apps: [APP] });
  render(<DevApps />);
  expect(await screen.findByText(APP.name)).toBeDefined();
  expect(await screen.findByText("miniapp.dev.manage_hint")).toBeDefined();
  expect(screen.queryByRole("button", { name: "miniapp.action.register" })).toBeNull();
});
