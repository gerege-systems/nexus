/**
 * The developer's sandbox and the operator's new controls
 * (src/features/miniapp/dev/{WebhookDeliveries,TestUsersTab,TestPaymentsTab},
 * review/{LimitsCard,LayoutDraft}, person/MiniApps' home): a test event says
 * how it went; a tester is added by a member's e-mail; a test payment's
 * outcome is the amount's; a ceiling can be cleared; a publish the module
 * refuses lands on the section it is about; a curated home opens first.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Layout, PaymentIntent } from "@/features/miniapp/api/miniapp-console";
import { APP, PUBLIC_APP, refusal } from "./helpers/miniapp";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));

const stub = vi.hoisted(() => ({
  deliveries: vi.fn(),
  redeliver: vi.fn(),
  webhookTest: vi.fn(),
  testUsers: vi.fn(),
  addTestUser: vi.fn(),
  removeTestUser: vi.fn(),
  testIntents: vi.fn(),
  createTestIntent: vi.fn(),
  confirmTestIntent: vi.fn(),
  setLimits: vi.fn(),
  publishLayout: vi.fn(),
  updateLayout: vi.fn(),
  deleteLayout: vi.fn(),
  previewLayout: vi.fn(),
  personLayout: vi.fn(),
  personApps: vi.fn(),
  getMe: vi.fn(),
}));
vi.mock("@/features/miniapp/api/miniapp-console", async (original) => ({
  ...(await original<typeof import("@/features/miniapp/api/miniapp-console")>()),
  miniappConsoleApi: stub,
}));
vi.mock("@/features/miniapp/api/miniapp", async (original) => ({
  ...(await original<typeof import("@/features/miniapp/api/miniapp")>()),
  miniappApi: { personApps: stub.personApps },
}));
vi.mock("@/shell/api", () => ({ api: { getMe: stub.getMe }, apiBase: () => "http://localhost:8080/api/v1" }));

import { WebhookDeliveries } from "@/features/miniapp/dev/webhook-deliveries";
import { TestUsersTab } from "@/features/miniapp/dev/test-users-tab";
import { TestPaymentsTab } from "@/features/miniapp/dev/test-payments-tab";
import { LimitsCard } from "@/features/miniapp/review/limits-card";
import { LayoutDraft } from "@/features/miniapp/review/layout-draft";
import { MiniApps } from "@/features/miniapp/person/mini-apps";
import { resetAccess } from "@/shell/access";

const HOOKED = { ...APP, webhook_url: "https://shop.example.mn/hook", has_webhook_secret: true, scopes: ["profile.basic", "payments"] };

const DELIVERY = {
  id: "evt_1",
  type: "payment_intent.succeeded",
  environment: "test" as const,
  livemode: false,
  object_id: "pi_1",
  status: "failed" as const,
  attempts: 3,
  next_attempt_at: null,
  last_status_code: 500,
  last_error: "HTTP 500",
  delivered_at: null,
  created_at: "2026-10-22T03:00:00Z",
  payload: { id: "evt_1", type: "payment_intent.succeeded", data: { object: { id: "pi_1" } } },
};

const INTENT: PaymentIntent = {
  id: "pi_test_1",
  object: "payment_intent",
  status: "requires_confirmation",
  amount: 10_001,
  currency: "MNT",
  description: "Тест",
  reference: null,
  user_ref: "ref",
  livemode: false,
  capture_method: "automatic",
  refunded_amount: 0,
  failure_code: null,
  expires_at: "2099-01-01T00:00:00Z",
  capture_before: null,
  confirmed_at: null,
  created_at: "2026-10-22T03:00:00Z",
  metadata: {},
};

beforeEach(() => {
  resetAccess();
  stub.getMe.mockResolvedValue({ id: "dev-1", is_admin: false, permissions: ["miniapp.read", "miniapp.manage"] });
});

test("a test event says how it went, and the outbox is read again", async () => {
  stub.deliveries.mockResolvedValue({ items: [DELIVERY] });
  stub.webhookTest.mockResolvedValue({
    event_id: "evt_2",
    ok: false,
    status_code: 502,
    error: "bad gateway",
    duration_ms: 120,
    delivery: DELIVERY,
  });
  render(<WebhookDeliveries app={HOOKED} manage />);

  expect(await screen.findByText("payment_intent.succeeded")).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "miniapp.deliveries.send_test" }));

  expect(await screen.findByText("miniapp.deliveries.test_failed")).toBeDefined();
  expect(screen.getByText("bad gateway")).toBeDefined();
  await waitFor(() => expect(stub.deliveries).toHaveBeenCalledTimes(2));
});

test("a failed delivery can be sent again; without a webhook it cannot, and nothing can be tested", async () => {
  stub.deliveries.mockResolvedValue({ items: [DELIVERY] });
  stub.redeliver.mockResolvedValue({ ...DELIVERY, status: "pending", attempts: 0 });
  const { unmount } = render(<WebhookDeliveries app={HOOKED} manage />);
  fireEvent.click(await screen.findByRole("button", { name: "miniapp.deliveries.retry_for {id=evt_1}" }));
  await waitFor(() => expect(stub.redeliver).toHaveBeenCalledWith(APP.id, "evt_1"));
  expect(await screen.findByText("miniapp.delivery_status.pending")).toBeDefined();
  unmount();

  render(<WebhookDeliveries app={APP} manage />);
  await screen.findByText("payment_intent.succeeded");
  expect(screen.getByText("miniapp.deliveries.no_webhook")).toBeDefined();
  expect(screen.queryByRole("button", { name: /retry_for/ })).toBeNull();
  expect((screen.getByRole("button", { name: "miniapp.deliveries.send_test" }) as HTMLButtonElement).disabled).toBe(true);
});

test("an older module's 404 is drawn as not-yet-available, not as a fault", async () => {
  stub.testUsers.mockRejectedValue(refusal(404, { error: "not found" }));
  render(<TestUsersTab app={APP} manage />);
  expect(await screen.findByText("miniapp.state.unsupported_title")).toBeDefined();
});

test("a tester is added by a member's e-mail; a stranger's address is the module's refusal", async () => {
  stub.testUsers.mockResolvedValue({ items: [], limit: 50 });
  stub.addTestUser.mockRejectedValueOnce(refusal(404, { error: "Ийм гишүүн танай байгууллагад олдсонгүй", code: "user_not_found" }));
  stub.addTestUser.mockResolvedValueOnce({
    user_id: "u-2",
    note: "",
    added_by: "dev-1",
    created_at: "2026-10-22T03:00:00Z",
    name: "Бат",
    email: "bat@shop.mn",
  });
  render(<TestUsersTab app={APP} manage />);
  await screen.findByText("miniapp.testers.empty");

  const email = screen.getByLabelText("miniapp.testers.email");
  fireEvent.change(email, { target: { value: "not-an-address" } });
  fireEvent.click(screen.getByRole("button", { name: "miniapp.testers.add" }));
  expect(await screen.findByText("miniapp.error.email")).toBeDefined();
  expect(stub.addTestUser).not.toHaveBeenCalled();

  fireEvent.change(email, { target: { value: "stranger@else.mn" } });
  fireEvent.click(screen.getByRole("button", { name: "miniapp.testers.add" }));
  expect(await screen.findByText("miniapp.refusal.user_not_found")).toBeDefined();

  fireEvent.change(email, { target: { value: "bat@shop.mn" } });
  fireEvent.click(screen.getByRole("button", { name: "miniapp.testers.add" }));
  await waitFor(() => expect(stub.addTestUser).toHaveBeenLastCalledWith(APP.id, { email: "bat@shop.mn", note: undefined }));
  expect(await screen.findByText("Бат")).toBeDefined();
});

test("a test payment is created with the typed amount, and confirming it shows the amount's outcome", async () => {
  stub.testIntents.mockResolvedValue({ items: [] });
  stub.createTestIntent.mockResolvedValue(INTENT);
  stub.confirmTestIntent.mockResolvedValue({ ...INTENT, status: "failed", failure_code: "test_declined" });
  render(<TestPaymentsTab app={HOOKED} manage />);
  await screen.findByText("miniapp.test_payments.empty");

  // The …01 sample says what it will do before anything is sent.
  fireEvent.click(screen.getByRole("button", { name: /10\s001₮/ }));
  expect(screen.getByText("miniapp.test_payments.will {outcome=miniapp.test_payments.outcome_fails}")).toBeDefined();
  fireEvent.change(screen.getByLabelText("miniapp.test_payments.description"), { target: { value: "Тест" } });
  fireEvent.click(screen.getByRole("button", { name: "miniapp.test_payments.create" }));
  await waitFor(() =>
    expect(stub.createTestIntent).toHaveBeenCalledWith(APP.id, { amount: 10_001, description: "Тест", capture_method: "automatic" }),
  );

  fireEvent.click(await screen.findByRole("button", { name: "miniapp.test_payments.confirm_for {id=pi_test_1}" }));
  await waitFor(() => expect(stub.confirmTestIntent).toHaveBeenCalledWith(APP.id, "pi_test_1"));
  expect(await screen.findByText("miniapp.intent_status.failed")).toBeDefined();
  // A failed test payment may be played again, as the host's sheet allows.
  expect(screen.getByRole("button", { name: "miniapp.test_payments.confirm_for {id=pi_test_1}" })).toBeDefined();
});

test("an amount outside the module's bounds is refused before it is sent", async () => {
  stub.testIntents.mockResolvedValue({ items: [] });
  render(<TestPaymentsTab app={HOOKED} manage />);
  await screen.findByText("miniapp.test_payments.empty");
  fireEvent.change(screen.getByLabelText("miniapp.test_payments.amount"), { target: { value: "50" } });
  fireEvent.change(screen.getByLabelText("miniapp.test_payments.description"), { target: { value: "x" } });
  fireEvent.click(screen.getByRole("button", { name: "miniapp.test_payments.create" }));
  expect(await screen.findByText(/miniapp.test_payments.error_amount/)).toBeDefined();
  expect(stub.createTestIntent).not.toHaveBeenCalled();
});

test("the operator's ceiling is saved as a number and cleared as null", async () => {
  const onChanged = vi.fn();
  stub.setLimits.mockResolvedValueOnce({ ...APP, max_amount: 500_000 }).mockResolvedValueOnce({ ...APP, max_amount: null });
  const { rerender } = render(<LimitsCard app={{ ...APP, max_amount: null }} canEdit onChanged={onChanged} />);

  const input = screen.getByLabelText("miniapp.limits.max_amount");
  fireEvent.change(input, { target: { value: "50" } });
  fireEvent.click(screen.getByRole("button", { name: "miniapp.limits.save" }));
  expect(await screen.findByText(/miniapp.limits.error_range/)).toBeDefined();
  expect(stub.setLimits).not.toHaveBeenCalled();

  fireEvent.change(input, { target: { value: "500,000" } });
  fireEvent.click(screen.getByRole("button", { name: "miniapp.limits.save" }));
  await waitFor(() => expect(stub.setLimits).toHaveBeenCalledWith(APP.id, 500_000));
  await waitFor(() => expect(onChanged).toHaveBeenCalledWith(expect.objectContaining({ max_amount: 500_000 })));
  // The queue hands the updated app back down, as ReviewQueue does.
  rerender(<LimitsCard app={{ ...APP, max_amount: 500_000 }} canEdit onChanged={onChanged} />);

  fireEvent.click(await screen.findByRole("button", { name: "miniapp.limits.clear" }));
  await waitFor(() => expect(stub.setLimits).toHaveBeenLastCalledWith(APP.id, null));
});

const DRAFT: Layout = {
  id: "l-2",
  version: 2,
  status: "draft",
  sections: [
    { id: "featured", type: "featured", title: "Онцлох", items: ["shop", "gone"] },
    { id: "cats", type: "categories", items: ["shopping"] },
  ],
  note: "",
  created_by: null,
  updated_by: null,
  published_by: null,
  published_at: null,
  created_at: "2026-10-22T03:00:00Z",
  updated_at: "2026-10-22T03:00:00Z",
};

test("a publish the module refuses puts each issue on the item it is about", async () => {
  stub.previewLayout.mockResolvedValue({ version: 2, sections: [] });
  stub.publishLayout.mockRejectedValue(
    refusal(400, {
      error: "«gone» нийтлэгдсэн mini app биш",
      code: "validation_error",
      details: [{ path: "sections[0].items[1]", message: "«gone» нийтлэгдсэн mini app биш" }],
    }),
  );
  const published = [{ ...APP, review_status: "approved" as const, status: "active" as const }];
  render(<LayoutDraft layout={DRAFT} published={published} manage onSaved={vi.fn()} onPublished={vi.fn()} onDeleted={vi.fn()} />);

  // The unpublished slug is flagged before anybody presses publish.
  expect(screen.getByText("miniapp.layout.not_published")).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "miniapp.layout.publish" }));
  const sheet = await screen.findByRole("dialog");
  fireEvent.click(within(sheet).getByRole("button", { name: "miniapp.layout.publish" }));

  await waitFor(() => expect(stub.publishLayout).toHaveBeenCalledWith("l-2"));
  expect(await screen.findByText("«gone» нийтлэгдсэн mini app биш")).toBeDefined();
  const section = screen.getByRole("group", { name: "miniapp.layout.section_label {n=1 name=Онцлох}" });
  expect(within(section).getByText("«gone» нийтлэгдсэн mini app биш")).toBeDefined();
});

test("a draft is saved as the module stores it, and is not publishable while unsaved", async () => {
  stub.previewLayout.mockResolvedValue({ version: 2, sections: [] });
  stub.updateLayout.mockResolvedValue({ ...DRAFT, updated_at: "2026-10-22T04:00:00Z" });
  const onSaved = vi.fn();
  render(<LayoutDraft layout={DRAFT} published={[]} manage onSaved={onSaved} onPublished={vi.fn()} onDeleted={vi.fn()} />);

  fireEvent.click(screen.getByRole("button", { name: "miniapp.layout.remove_item {name=gone}" }));
  expect((screen.getByRole("button", { name: "miniapp.layout.publish" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "miniapp.layout.save" }));
  await waitFor(() =>
    expect(stub.updateLayout).toHaveBeenCalledWith("l-2", {
      sections: [
        { id: "featured", type: "featured", title: "Онцлох", items: ["shop"] },
        { id: "cats", type: "categories", items: ["shopping"] },
      ],
      note: "",
    }),
  );
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
});

const BANNER_DRAFT: Layout = {
  ...DRAFT,
  sections: [
    { id: "promo", type: "banner", banners: [{ id: "wallet", image_url: "/brand/miniapp/banners/wallet.jpg", app: "shop" }] },
    {
      id: "vehicle",
      type: "grid",
      title: "Тээврийн хэрэгсэл",
      items: [],
      columns: 4,
      soon: [{ id: "car-fines", title: "Торгууль", icon_url: "/brand/miniapp/soon/car-fines.png" }],
    },
  ],
};

test("banners and soon tiles are edited in place and saved as the module stores them", async () => {
  stub.previewLayout.mockResolvedValue({ version: 2, sections: [] });
  stub.updateLayout.mockResolvedValue({ ...BANNER_DRAFT, updated_at: "2026-10-26T04:00:00Z" });
  const published = [{ ...APP, review_status: "approved" as const, status: "active" as const }];
  render(<LayoutDraft layout={BANNER_DRAFT} published={published} manage onSaved={vi.fn()} onPublished={vi.fn()} onDeleted={vi.fn()} />);

  const promo = screen.getByRole("group", { name: "miniapp.layout.section_label {n=1 name=miniapp.layout.type_banner}" });
  const banner = within(promo).getByRole("group", { name: "miniapp.layout.banner_label {n=1}" });
  // The picture is drawn as the launcher would crop it.
  expect(banner.querySelector("img")?.getAttribute("src")).toBe("/brand/miniapp/banners/wallet.jpg");
  fireEvent.change(within(banner).getByLabelText("miniapp.layout.banner_title"), { target: { value: "Gerege Wallet" } });
  fireEvent.change(within(banner).getByLabelText("miniapp.layout.banner_subtitle"), { target: { value: "Шилжүүлэг шимтгэлгүй" } });

  // A picture that is not https or /brand/ is refused before the round trip, and save waits.
  fireEvent.change(within(banner).getByLabelText("miniapp.layout.banner_image"), { target: { value: "http://example.mn/a.jpg" } });
  expect(within(banner).getByText("miniapp.layout.error_asset_url {max=500}")).toBeDefined();
  expect((screen.getByRole("button", { name: "miniapp.layout.save" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(within(banner).getByLabelText("miniapp.layout.banner_image"), { target: { value: "https://example.mn/a.jpg" } });

  const vehicle = screen.getByRole("group", { name: "miniapp.layout.section_label {n=2 name=Тээврийн хэрэгсэл}" });
  fireEvent.click(within(vehicle).getByRole("button", { name: "miniapp.layout.add_soon" }));
  const tile = within(vehicle).getByRole("group", { name: "miniapp.layout.soon_label {n=2}" });
  fireEvent.change(within(tile).getByLabelText("miniapp.layout.soon_title"), { target: { value: "Татвар" } });
  fireEvent.change(within(tile).getByLabelText("miniapp.layout.soon_icon"), { target: { value: "/brand/miniapp/soon/vehicle-tax.png" } });
  fireEvent.click(within(vehicle).getByRole("button", { name: "miniapp.layout.move_up {name=Татвар}" }));

  fireEvent.click(screen.getByRole("button", { name: "miniapp.layout.save" }));
  await waitFor(() =>
    expect(stub.updateLayout).toHaveBeenCalledWith("l-2", {
      sections: [
        {
          id: "promo",
          type: "banner",
          banners: [
            { id: "wallet", image_url: "https://example.mn/a.jpg", title: "Gerege Wallet", subtitle: "Шилжүүлэг шимтгэлгүй", app: "shop" },
          ],
        },
        {
          id: "vehicle",
          type: "grid",
          title: "Тээврийн хэрэгсэл",
          items: [],
          columns: 4,
          soon: [
            { id: "soon", title: "Татвар", icon_url: "/brand/miniapp/soon/vehicle-tax.png" },
            { id: "car-fines", title: "Торгууль", icon_url: "/brand/miniapp/soon/car-fines.png" },
          ],
        },
      ],
      note: "",
    }),
  );
});

test("a refusal about one banner's field lands under that field", async () => {
  stub.previewLayout.mockResolvedValue({ version: 2, sections: [] });
  stub.publishLayout.mockRejectedValue(
    refusal(400, {
      error: "«gone» нийтлэгдсэн mini app биш",
      code: "validation_error",
      details: [{ path: "sections[0].banners[0].app", message: "«gone» нийтлэгдсэн mini app биш" }],
    }),
  );
  const draft: Layout = {
    ...BANNER_DRAFT,
    sections: [{ id: "promo", type: "banner", banners: [{ id: "wallet", image_url: "/brand/b.jpg", app: "gone" }] }],
  };
  render(<LayoutDraft layout={draft} published={[]} manage onSaved={vi.fn()} onPublished={vi.fn()} onDeleted={vi.fn()} />);

  const banner = screen.getByRole("group", { name: "miniapp.layout.banner_label {n=1}" });
  expect(within(banner).getByText("miniapp.layout.not_published")).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "miniapp.layout.publish" }));
  fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "miniapp.layout.publish" }));
  expect(await within(banner).findByText("«gone» нийтлэгдсэн mini app биш")).toBeDefined();
});

test("the launcher draws banners and soon tiles: an app banner opens the app, a page banner is a link", async () => {
  stub.personApps.mockResolvedValue({ apps: [PUBLIC_APP] });
  stub.personLayout.mockResolvedValue({
    version: 4,
    default: false,
    sections: [
      {
        id: "promo",
        type: "banner",
        title: "",
        banners: [
          { id: "wallet", image_url: "/brand/miniapp/banners/wallet.jpg", title: "Gerege Wallet", subtitle: "", app: PUBLIC_APP, url: "" },
          { id: "news", image_url: "https://example.mn/b.jpg", title: "Мэдээ", subtitle: "", app: null, url: "https://example.mn/page" },
        ],
      },
      {
        id: "vehicle",
        type: "grid",
        title: "Тээврийн хэрэгсэл",
        columns: 4,
        soon: [{ id: "car-fines", title: "Торгууль", icon_url: "/brand/miniapp/soon/car-fines.png" }],
      },
    ],
  });
  render(<MiniApps />);

  expect(await screen.findByRole("heading", { name: "Тээврийн хэрэгсэл" })).toBeDefined();
  expect(screen.getByRole("button", { name: `miniapp.layout.banner_open {name=${PUBLIC_APP.name}}` })).toBeDefined();
  const page = screen.getByRole("link", { name: "miniapp.layout.banner_open {name=Мэдээ}" });
  expect(page.getAttribute("href")).toBe("https://example.mn/page");
  expect(page.getAttribute("rel")).toContain("noopener");
  expect(screen.getByRole("button", { name: "Торгууль, miniapp.layout.soon_badge" })).toBeDefined();
});

test("a curated home screen opens first in the launcher; the full list is a tab away", async () => {
  stub.personApps.mockResolvedValue({ apps: [PUBLIC_APP] });
  stub.personLayout.mockResolvedValue({
    version: 3,
    default: false,
    sections: [{ id: "featured", type: "featured", title: "Шилдэг", apps: [PUBLIC_APP] }],
  });
  render(<MiniApps />);
  expect(await screen.findByRole("heading", { name: "Шилдэг" })).toBeDefined();
  expect(screen.getByRole("tab", { name: "miniapp.person.tab_home" })).toBeDefined();
  expect(screen.getByRole("button", { name: `miniapp.person.open_details {name=${PUBLIC_APP.name}}` })).toBeDefined();
});

test("an answer that is not a layout (a catch-all's 200) leaves the launcher as it was", async () => {
  stub.personApps.mockResolvedValue({ apps: [PUBLIC_APP] });
  stub.personLayout.mockResolvedValue({ items: [], apps: [] });
  render(<MiniApps />);
  expect(await screen.findByRole("tab", { name: "miniapp.person.tab_all" })).toBeDefined();
  expect(screen.queryByRole("tab", { name: "miniapp.person.tab_home" })).toBeNull();
  expect(screen.getByRole("button", { name: `miniapp.person.open_details {name=${PUBLIC_APP.name}}` })).toBeDefined();
});

test("without a curated layout (or on an older module) the launcher is the list it always was", async () => {
  stub.personApps.mockResolvedValue({ apps: [PUBLIC_APP] });
  stub.personLayout.mockRejectedValue(refusal(404, { error: "not found" }));
  render(<MiniApps />);
  expect(await screen.findByRole("tab", { name: "miniapp.person.tab_all" })).toBeDefined();
  expect(screen.queryByRole("tab", { name: "miniapp.person.tab_home" })).toBeNull();
});
