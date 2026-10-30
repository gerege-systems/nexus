/**
 * The console's API keys, webhook endpoints, sandbox and kinds of app
 * (src/features/miniapp/dev/{KeysTab,WebhookEndpointsTab,TestPaymentsTab,
 * RegisterSheet,AppEditor}): a secret is shown once with the lines to paste
 * and never again; live keys wait for the module's fresh sign-in and say so;
 * an older module's 404 is the screen that came before; who may do what
 * follows the module's permissions; a claimless test payment shows its link
 * and is played from here; a merchant registers without an entry URL.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ApiKey, KeyCatalogue } from "@/features/miniapp/api/miniapp-keys";
import type { WebhookEndpoint } from "@/features/miniapp/api/miniapp-endpoints";
import type { PaymentIntent } from "@/features/miniapp/api/miniapp-console";
import { APP, refusal } from "./helpers/miniapp";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/dynamic", () => ({
  default: () => (props: { value: string }) => <svg data-testid="qr" data-value={props.value} />,
}));

const stub = vi.hoisted(() => ({
  keys: { catalogue: vi.fn(), list: vi.fn(), get: vi.fn(), create: vi.fn(), update: vi.fn(), roll: vi.fn(), revoke: vi.fn() },
  endpoints: {
    list: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    rotate: vi.fn(),
    test: vi.fn(),
    event: vi.fn(),
  },
  console: {
    deliveries: vi.fn(),
    redeliver: vi.fn(),
    webhookTest: vi.fn(),
    testIntents: vi.fn(),
    createTestIntent: vi.fn(),
    confirmTestIntent: vi.fn(),
    simulate: vi.fn(),
    simulateTap: vi.fn(),
    terminals: vi.fn(),
    testUsers: vi.fn(),
  },
  miniapp: { issueCredentials: vi.fn(), setWebhook: vi.fn(), register: vi.fn() },
  getMe: vi.fn(),
}));
vi.mock("@/features/miniapp/api/miniapp-keys", async (original) => ({
  ...(await original<typeof import("@/features/miniapp/api/miniapp-keys")>()),
  miniappKeysApi: stub.keys,
}));
vi.mock("@/features/miniapp/api/miniapp-endpoints", async (original) => ({
  ...(await original<typeof import("@/features/miniapp/api/miniapp-endpoints")>()),
  miniappEndpointsApi: stub.endpoints,
}));
vi.mock("@/features/miniapp/api/miniapp-console", async (original) => ({
  ...(await original<typeof import("@/features/miniapp/api/miniapp-console")>()),
  miniappConsoleApi: stub.console,
}));
vi.mock("@/features/miniapp/api/miniapp", async (original) => ({
  ...(await original<typeof import("@/features/miniapp/api/miniapp")>()),
  miniappApi: stub.miniapp,
}));
vi.mock("@/shell/api", () => ({ api: { getMe: stub.getMe }, apiBase: () => "http://localhost:8080/api/v1" }));

import { KeysTab, ipLines, keyActions } from "@/features/miniapp/dev/keys-tab";
import { WebhookEndpointsTab, endpointRights } from "@/features/miniapp/dev/webhook-endpoints-tab";
import { TestPaymentsTab } from "@/features/miniapp/dev/test-payments-tab";
import { RegisterSheet } from "@/features/miniapp/dev/register-sheet";
import { editorTabs } from "@/features/miniapp/dev/app-editor";
import { simulations } from "@/features/miniapp/sandbox";
import { resetAccess } from "@/shell/access";

const DEVELOPER = ["miniapp.read", "miniapp.manage", "miniapp.develop"];

const CATALOGUE: KeyCatalogue = {
  scopes: [
    { scope: "payments:read", live_only: false, label: { mn: "Төлбөр унших", en: "Read payments" }, description: { mn: "GET", en: "GET" } },
    { scope: "payments:write", live_only: false, label: { mn: "Төлбөр", en: "Payments" }, description: { mn: "POST", en: "POST" } },
    { scope: "terminals:write", live_only: true, label: { mn: "Терминал", en: "Terminals" }, description: { mn: "POST", en: "POST" } },
  ],
  presets: [
    {
      id: "checkout_server",
      label: { mn: "Checkout сервер", en: "Checkout server" },
      scopes: ["payments:read", "payments:write"],
      test_scopes: ["payments:read", "payments:write"],
    },
  ],
  limits: { keys_per_environment: 20, allowed_ips: 20, name_length: 60, default_overlap_seconds: 86_400, max_overlap_seconds: 604_800 },
  live_keys_available: false,
  ip_allowlist_available: false,
};

const KEY: ApiKey = {
  id: "11111111-1111-4111-8111-111111111111",
  object: "api_key",
  name: "checkout",
  environment: "test",
  client_id: "gk_test_AAAAAAAAAAAAAAAAAAAA",
  secret_hint: "9xQz",
  scopes: ["payments:read", "payments:write"],
  allowed_ips: [],
  legacy: false,
  status: "active",
  created_by: { user_id: "dev-1", name: "Бат" },
  created_at: "2026-10-27T03:00:00Z",
  expires_at: null,
  last_used_at: null,
  last_used_ip: null,
  revoked_at: null,
  revoke_reason: null,
  rolled_from: null,
  rolled_to: null,
};

const SECRET = "gks_test_s3cr3tS3cr3tS3cr3tS3cr3tS3cr3tS3cr3tS3c_AbC123";

const ENDPOINT: WebhookEndpoint = {
  id: "we_aaaaaaaaaaaaaaaaaaaaaaaa",
  object: "webhook_endpoint",
  environment: "live",
  livemode: true,
  url: "https://shop.example.mn/hook",
  description: "",
  event_types: [],
  status: "active",
  disabled_reason: null,
  legacy: false,
  previous_secret_until: null,
  failing_since: null,
  last_success_at: null,
  deliveries_24h: { delivered: 9, failing: 1 },
  created_at: "2026-10-27T03:00:00Z",
  updated_at: "2026-10-27T03:00:00Z",
};

const INTENT: PaymentIntent = {
  id: "pi_test_qr",
  object: "payment_intent",
  status: "requires_confirmation",
  amount: 10_000,
  currency: "MNT",
  description: "Кофе",
  reference: null,
  user_ref: "",
  livemode: false,
  capture_method: "automatic",
  refunded_amount: 0,
  failure_code: null,
  expires_at: "2099-01-01T00:00:00Z",
  capture_before: null,
  confirmed_at: null,
  created_at: "2026-10-27T03:00:00Z",
  metadata: {},
  presentment: "qr",
  claimed_at: null,
};

function as(permissions: string[]) {
  resetAccess();
  stub.getMe.mockResolvedValue({ id: "dev-1", is_admin: false, permissions });
}

beforeEach(() => {
  vi.clearAllMocks();
  as(DEVELOPER);
  stub.keys.catalogue.mockResolvedValue(CATALOGUE);
  stub.keys.list.mockResolvedValue({ data: [KEY], next_cursor: null });
  stub.console.deliveries.mockResolvedValue({ items: [] });
  stub.console.testUsers.mockResolvedValue({
    items: [{ user_id: "u-2", note: "", added_by: null, created_at: "", name: "Сараа", email: "saraa@shop.mn" }],
    limit: 50,
  });
  stub.console.terminals.mockResolvedValue({ data: [] });
});

test("a key is listed by name, hint and scopes; its secret is never on the page", async () => {
  render(<KeysTab app={APP} manage reload={vi.fn()} />);
  expect(await screen.findByText("checkout")).toBeDefined();
  expect(screen.getByText("miniapp.keys.hint {hint=9xQz}")).toBeDefined();
  expect(screen.getByText("payments:write")).toBeDefined();
  expect(document.body.textContent).not.toMatch(/gks_/);
  expect(stub.keys.list).toHaveBeenCalledWith(APP.id, expect.objectContaining({ environment: "test", include_revoked: false }));
});

test("a new test key from a preset shows its secret once, with the .env lines and a file, and then never again", async () => {
  stub.keys.create.mockResolvedValue({
    ...KEY,
    id: "22222222-2222-4222-8222-222222222222",
    name: "vending",
    client_secret: SECRET,
    notice: "",
  });
  render(<KeysTab app={APP} manage reload={vi.fn()} />);
  fireEvent.click(await screen.findByRole("button", { name: "miniapp.keys.create" }));

  const sheet = await screen.findByRole("dialog");
  fireEvent.change(within(sheet).getByLabelText("miniapp.keys.name"), { target: { value: "vending" } });
  // A live-only scope cannot be given to a test key.
  expect((within(sheet).getByRole("checkbox", { name: /terminals:write/ }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(within(sheet).getByRole("button", { name: "miniapp.keys.create" }));

  await waitFor(() =>
    expect(stub.keys.create).toHaveBeenCalledWith(APP.id, { name: "vending", environment: "test", preset: "checkout_server" }),
  );
  expect((await screen.findByTestId("miniapp-secret")).textContent).toBe(SECRET);
  expect(screen.getByRole("button", { name: `miniapp.secret.download {file=${APP.slug}-test.env}` })).toBeDefined();
  expect(screen.getByText(/GEREGE_CLIENT_SECRET=gks_test_/)).toBeDefined();

  fireEvent.click(screen.getByRole("checkbox", { name: /miniapp\.secret\.saved/ }));
  fireEvent.click(screen.getByRole("button", { name: "miniapp.secret.done" }));
  await waitFor(() => expect(document.body.textContent).not.toMatch(/gks_test_s3cr3t/));
  expect(screen.getByText("vending")).toBeDefined();
});

test("a hand-picked scope is sent as scopes, not as the preset it started from", async () => {
  stub.keys.create.mockResolvedValue({ ...KEY, client_secret: SECRET, notice: "" });
  render(<KeysTab app={APP} manage reload={vi.fn()} />);
  fireEvent.click(await screen.findByRole("button", { name: "miniapp.keys.create" }));
  const sheet = await screen.findByRole("dialog");
  fireEvent.change(within(sheet).getByLabelText("miniapp.keys.name"), { target: { value: "bi" } });
  fireEvent.click(within(sheet).getByRole("checkbox", { name: /payments:write/ }));
  fireEvent.click(within(sheet).getByRole("button", { name: "miniapp.keys.create" }));
  await waitFor(() =>
    expect(stub.keys.create).toHaveBeenCalledWith(APP.id, { name: "bi", environment: "test", scopes: ["payments:read"] }),
  );
});

test("live keys wait for the fresh sign-in: no create, and the default key's live secret is offered instead", async () => {
  as([...DEVELOPER, "miniapp.keys.live"]);
  render(<KeysTab app={APP} manage reload={vi.fn()} />);
  await screen.findByText("checkout");
  fireEvent.click(screen.getByRole("button", { name: "miniapp.environment.live" }));

  expect(await screen.findByText("miniapp.keys.live_unavailable_title")).toBeDefined();
  await waitFor(() => expect((screen.getByRole("button", { name: "miniapp.keys.create" }) as HTMLButtonElement).disabled).toBe(true));
  expect(screen.getByText("miniapp.keys.default_title")).toBeDefined();
  expect(screen.getAllByRole("button", { name: "miniapp.credentials.issue" }).length).toBeGreaterThan(0);
});

test("a developer without miniapp.develop sees the keys and is told whose right it is", async () => {
  as(["miniapp.read", "miniapp.manage"]);
  render(<KeysTab app={APP} manage reload={vi.fn()} />);
  await screen.findByText("checkout");
  expect(screen.queryByRole("button", { name: "miniapp.keys.create" })).toBeNull();
  expect(screen.queryByRole("button", { name: /miniapp.keys.revoke_for/ })).toBeNull();
  expect(await screen.findByText("miniapp.keys.need_develop")).toBeDefined();
});

test("revoking needs a reason and takes the key off the list", async () => {
  stub.keys.revoke.mockResolvedValue({ ...KEY, status: "revoked", revoked_at: "2026-10-27T04:00:00Z", revoke_reason: "алдагдсан" });
  render(<KeysTab app={APP} manage reload={vi.fn()} />);
  fireEvent.click(await screen.findByRole("button", { name: "miniapp.keys.revoke_for {name=checkout}" }));
  const sheet = await screen.findByRole("dialog");
  const confirm = within(sheet).getByRole("button", { name: "miniapp.keys.revoke" }) as HTMLButtonElement;
  expect(confirm.disabled).toBe(true);
  fireEvent.change(within(sheet).getByLabelText(/miniapp.keys.revoke_reason/), { target: { value: "алдагдсан" } });
  fireEvent.click(confirm);
  await waitFor(() => expect(stub.keys.revoke).toHaveBeenCalledWith(APP.id, KEY.id, "алдагдсан"));
  await waitFor(() => expect(screen.queryByText("checkout")).toBeNull());
});

test("an older module's 404 is the app's one pair of credentials, as before", async () => {
  stub.keys.catalogue.mockRejectedValue(refusal(404, { error: "not found" }));
  stub.keys.list.mockRejectedValue(refusal(404, { error: "not found" }));
  render(<KeysTab app={APP} manage reload={vi.fn()} />);
  expect(await screen.findByText("miniapp.credentials.live_title")).toBeDefined();
});

test("a key's row offers only what it can still do, and an allowlist is read line by line", () => {
  expect(keyActions(KEY)).toEqual({ edit: true, roll: true, revoke: true });
  expect(keyActions({ ...KEY, rolled_to: "x" })).toEqual({ edit: false, roll: false, revoke: true });
  expect(keyActions({ ...KEY, status: "revoked" })).toEqual({ edit: false, roll: false, revoke: false });
  expect(ipLines(" 203.0.113.7\n203.0.113.0/24, 203.0.113.7\n\n")).toEqual(["203.0.113.7", "203.0.113.0/24"]);
});

test("a live endpoint's address and secret are miniapp.keys.live's; its filter is the developer's", () => {
  const has = (codes: string[]) => (code: string) => codes.includes(code);
  expect(endpointRights(ENDPOINT, has(DEVELOPER), true)).toEqual({ edit: true, address: false, rotate: false, test: true, remove: false });
  expect(endpointRights(ENDPOINT, has([...DEVELOPER, "miniapp.keys.live"]), true).rotate).toBe(true);
  expect(endpointRights({ environment: "test" }, has(DEVELOPER), true).rotate).toBe(true);
  expect(endpointRights({ environment: "test" }, has(DEVELOPER), false).edit).toBe(false);
});

test("an endpoint is added with its event filter and answers with its secret once", async () => {
  stub.endpoints.list.mockResolvedValue({ data: [], next_cursor: null });
  stub.endpoints.create.mockResolvedValue({
    endpoint: { ...ENDPOINT, environment: "test", livemode: false },
    webhook_secret: "whsec_testsecret",
    notice: "",
  });
  render(<WebhookEndpointsTab app={APP} manage reload={vi.fn()} />);
  fireEvent.click(await screen.findByRole("button", { name: "miniapp.endpoints.add" }));
  const sheet = await screen.findByRole("dialog");
  fireEvent.change(within(sheet).getByLabelText("miniapp.field.webhook_url"), { target: { value: "https://shop.example.mn/hook" } });
  fireEvent.click(within(sheet).getByRole("checkbox", { name: "payment_intent.succeeded" }));
  fireEvent.click(within(sheet).getByRole("button", { name: "miniapp.endpoints.add" }));

  await waitFor(() =>
    expect(stub.endpoints.create).toHaveBeenCalledWith(APP.id, {
      url: "https://shop.example.mn/hook",
      environment: "test",
      description: "",
      event_types: ["payment_intent.succeeded"],
    }),
  );
  expect((await screen.findByTestId("miniapp-secret")).textContent).toBe("whsec_testsecret");
  expect(screen.getByText(/GEREGE_WEBHOOK_SECRET=whsec_testsecret/)).toBeDefined();
});

test("an endpoint's test send says how it went; an older module's 404 is the single webhook", async () => {
  as([...DEVELOPER, "miniapp.keys.live"]);
  stub.endpoints.list.mockResolvedValue({ data: [ENDPOINT], next_cursor: null });
  stub.endpoints.test.mockResolvedValue({
    event_id: "evt_1",
    endpoint_id: ENDPOINT.id,
    ok: false,
    status_code: 500,
    error: "HTTP 500",
    duration_ms: 40,
    delivery: {},
  });
  const { unmount } = render(<WebhookEndpointsTab app={{ ...APP, review_status: "approved" }} manage reload={vi.fn()} />);
  expect(await screen.findByText("miniapp.endpoints.success_rate {rate=90}")).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: `miniapp.endpoints.test_for {url=${ENDPOINT.url}}` }));
  expect(await screen.findByText("miniapp.deliveries.test_failed")).toBeDefined();
  unmount();

  stub.endpoints.list.mockRejectedValue(refusal(404, { error: "not found" }));
  render(<WebhookEndpointsTab app={APP} manage reload={vi.fn()} />);
  expect(await screen.findByText("miniapp.webhook.title")).toBeDefined();
});

test("a claimless test payment shows its link as a QR, and a tester's claim is played from here", async () => {
  stub.console.testIntents.mockResolvedValue({ items: [] });
  stub.console.createTestIntent.mockResolvedValue({ ...INTENT, pay_url: "https://pay.example.mn/pay/tok" });
  stub.console.simulate.mockResolvedValue({ ...INTENT, claimed_at: "2026-10-27T03:01:00Z" });
  render(<TestPaymentsTab app={{ ...APP, kind: "merchant", scopes: ["profile.basic", "payments"] }} manage />);
  await screen.findByText("miniapp.test_payments.empty");

  fireEvent.change(screen.getByLabelText("miniapp.test_payments.description"), { target: { value: "Кофе" } });
  fireEvent.click(screen.getByRole("button", { name: "miniapp.test_payments.create" }));
  await waitFor(() =>
    expect(stub.console.createTestIntent).toHaveBeenCalledWith(APP.id, expect.objectContaining({ presentment: "qr", amount: 10_000 })),
  );
  expect((await screen.findByTestId("qr")).getAttribute("data-value")).toBe("https://pay.example.mn/pay/tok");

  // The QR sheet closes like any other; the row behind it keeps a way back to it.
  fireEvent.keyDown(document.activeElement || document.body, { key: "Escape" });
  await waitFor(() => expect(screen.queryByTestId("qr")).toBeNull());
  expect(screen.getByRole("button", { name: "miniapp.sandbox.show_qr_for {id=pi_test_qr}" })).toBeDefined();
  fireEvent.click(await screen.findByRole("button", { name: "miniapp.sandbox.claim_for {id=pi_test_qr}" }));
  await waitFor(() => expect(stub.console.simulate).toHaveBeenCalledWith(APP.id, "pi_test_qr", "claim", undefined));
  expect(await screen.findByRole("button", { name: "miniapp.sandbox.confirm_for {id=pi_test_qr}" })).toBeDefined();
});

test("the simulations offered are the ones the module would take", () => {
  expect(simulations(INTENT)).toEqual(["claim", "expire"]);
  expect(simulations({ ...INTENT, claimed_at: "x" })).toEqual(["confirm", "decline", "expire"]);
  expect(simulations({ ...INTENT, presentment: "app" })).toEqual(["decline", "expire"]);
  expect(simulations({ ...INTENT, status: "requires_capture", claimed_at: "x" })).toEqual(["expire"]);
  expect(simulations({ ...INTENT, status: "succeeded", claimed_at: "x" })).toEqual([]);
});

test("a merchant registers without an entry URL, and has terminals rather than a manifest", async () => {
  stub.miniapp.register.mockResolvedValue({ ...APP, kind: "merchant" });
  render(<RegisterSheet open onOpenChange={vi.fn()} onRegistered={vi.fn()} />);
  fireEvent.click(screen.getByRole("radio", { name: /miniapp.kind.merchant/ }));
  expect(screen.queryByLabelText("miniapp.field.entry_url")).toBeNull();
  fireEvent.change(screen.getByLabelText("miniapp.field.slug"), { target: { value: "vend" } });
  fireEvent.change(screen.getByLabelText("miniapp.field.name"), { target: { value: "Вендинг" } });
  fireEvent.click(screen.getByRole("button", { name: "miniapp.register.submit" }));
  await waitFor(() => expect(stub.miniapp.register).toHaveBeenCalledWith(expect.objectContaining({ slug: "vend", kind: "merchant" })));
  expect(stub.miniapp.register.mock.calls[0][0]).not.toHaveProperty("entry_url");

  expect(editorTabs({ kind: "merchant", scopes: ["profile.basic", "payments"] })).toEqual([
    "settings",
    "keys",
    "endpoints",
    "terminals",
    "sub_merchants",
    "settlements",
    "sandbox",
    "analytics",
    "audit",
    "go_live",
  ]);
  expect(editorTabs({ scopes: ["profile.basic"] })).toEqual([
    "settings",
    "manifest",
    "keys",
    "endpoints",
    "sandbox",
    "analytics",
    "audit",
    "go_live",
  ]);
});
