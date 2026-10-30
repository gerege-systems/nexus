/**
 * /account/dashboard — хүний нэвтэрсний дараах гэр (src/features/home).
 *
 * Санхүүгийн тоймын бүтэц: хүн хэтэвч барьж байвал хэтэвчийн картууд,
 * үгүй бол бүртгэлийн картууд. Хамгийн чухал дүрэм нь GET /person/apps-ийг
 * эхэлж асуух — хэтэвчгүй суулгац /bank руу ганц ч хүсэлт илгээхгүй, 503 бол
 * тайван «асаагаагүй» мөр. Хуучин самбарын зүйлс (статистик, сүүлийн
 * үйлдэл, нууц үг, eID) шинэ байршилдаа үлдсэн эсэхийг ч шалгана. Таних
 * тэмдэг/байгууллагын хэсгүүд src/features/profile/*.tsx-д өөрийн туршилттай.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
const push = vi.fn();
// The home keeps its tab in the address (?tab=), so the router here is a tiny
// one: replace() changes the query and re-renders whoever reads it.
const nav = vi.hoisted(() => ({ search: "", listeners: new Set<() => void>() }));
vi.mock("next/navigation", async () => {
  const React = await import("react");
  return {
    useRouter: () => ({
      push,
      replace: (to: string) => {
        nav.search = to.startsWith("?") ? to.slice(1) : "";
        nav.listeners.forEach((l) => l());
      },
    }),
    usePathname: () => "/account/dashboard",
    useSearchParams: () => {
      const search = React.useSyncExternalStore(
        (l) => {
          nav.listeners.add(l);
          return () => {
            nav.listeners.delete(l);
          };
        },
        () => nav.search,
      );
      return React.useMemo(() => new URLSearchParams(search), [search]);
    },
  };
});

const stub = vi.hoisted(() => ({
  profile: vi.fn(),
  profileDashboard: vi.fn(),
  ssoConfig: vi.fn(),
  changePassword: vi.fn(),
  getMyItems: vi.fn(),
  listPersonApps: vi.fn(),
  getMyNotifications: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  installPersonApp: vi.fn(),
  getMe: vi.fn(),
  walletSummary: vi.fn(),
  walletAccounts: vi.fn(),
  walletTransactions: vi.fn(),
  walletProducts: vi.fn(),
  personMiniApps: vi.fn(),
  getMyRepresentations: vi.fn(),
  mySandbox: vi.fn(),
  openSandbox: vi.fn(),
}));

vi.mock("@/shell/api", () => ({
  api: {
    profile: stub.profile,
    profileDashboard: stub.profileDashboard,
    ssoConfig: stub.ssoConfig,
    changePassword: stub.changePassword,
    unlinkIdentity: vi.fn(),
    passkeys: vi.fn(async () => ({ passkeys: [] })),
    // The trail's middle column names organisations from the switcher's list.
    getTenants: vi.fn(async () => ({ tenants: [], active: [] })),
    getPreferences: vi.fn(async () => ({
      name: "Батболд",
      email: "",
      phone: "",
      locale: "mn",
      timezone: "Asia/Ulaanbaatar",
      organisation_locale: "",
      organisation_timezone: "",
    })),
    twoFactorStatus: vi.fn(async () => ({ enabled: false })),
    // The address row and the e-mail notifications card on the profile.
    profileEmail: vi.fn(async () => ({
      email: "",
      invented: true,
      verified: false,
      pending: null,
      can_change: false,
      blocked: "mail_unavailable",
    })),
    notificationEmailKinds: vi.fn(async () => ({ kinds: [] })),
    setNotificationEmail: vi.fn(async () => undefined),
    // OrganisationsSection asks for the caller's own join requests whenever
    // askToJoin is set, which the account tab always sets.
    getMyItems: stub.getMyItems,
    listPersonApps: stub.listPersonApps,
    getMyNotifications: stub.getMyNotifications,
    markNotificationRead: stub.markNotificationRead,
    markAllNotificationsRead: stub.markAllNotificationsRead,
    installPersonApp: stub.installPersonApp,
    getMe: stub.getMe,
    askToJoin: vi.fn(),
    searchDirectory: vi.fn(),
    switchTenant: vi.fn(),
    getMyRepresentations: stub.getMyRepresentations,
    // The profile tab's LeaveSection lists what this person founded.
    foundedOrganisations: vi.fn(async () => ({ organisations: [] })),
    // The profile tab shows the eID record when eID is linked (the old «Миний eID» tab).
    eidPerson: vi.fn(async () => {
      throw Object.assign(new Error("not found"), { status: 404 });
    }),
    foundOrganisation: vi.fn(),
    // OrganisationsSection asks for the person's sandbox organisation.
    mySandbox: stub.mySandbox,
    openSandbox: stub.openSandbox,
  },
  apiBase: () => "http://localhost:8080/api/v1",
}));
vi.mock("@/features/bank/api", () => ({
  bankApi: {
    walletSummary: stub.walletSummary,
    walletAccounts: stub.walletAccounts,
    walletTransactions: stub.walletTransactions,
    walletProducts: stub.walletProducts,
  },
}));
vi.mock("@/features/miniapp/api/miniapp", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/miniapp/api/miniapp")>()),
  miniappApi: { personApps: stub.personMiniApps },
}));

beforeEach(() => {
  nav.search = "";
});
import MyDashboardPage from "@/app/(account)/account/(home)/dashboard/page";
import { AccountSettings } from "@/features/profile/account-settings";
import { resetAccess } from "@/shell/access";

const PROFILE = {
  id: "u-1",
  name: "Батболд",
  email: "batbold@example.mn",
  created_at: "2026-01-05T00:00:00Z",
  // A password of their own, so the security card offers to change it (not set it).
  has_password: true,
  is_admin: false,
  organisations: [{ id: "t-1", name: "Гэрэгэ", slug: "gerege" }],
  home: null,
  active_sessions: 7,
  identities: [
    { kind: "eid", provider: "e-ID Mongolia", subject: "УБ99", linked_at: "2026-02-01T00:00:00Z", last_seen_at: "2026-03-01T00:00:00Z" },
  ],
};

const DASHBOARD = {
  account: { id: "u-1", name: "Батболд", email: "batbold@example.mn", created_at: "2026-01-05T00:00:00Z", workspace_kind: "organisation" },
  last_login_at: "2026-09-01T08:15:00Z",
  eid_linked: true,
  actions_last_7_days: 4,
  activity: [
    { id: "a-1", action: "auth.login_success", target_type: "user", target_id: "", details: {}, created_at: "2026-09-01T08:15:00Z" },
  ],
};

const NOTIFICATION = {
  id: "n-1",
  app: "bank",
  kind: "transfer",
  title: "Орлого орлоо",
  body: "50,000₮",
  link: "/apps/bank",
  created_at: "2026-10-22T01:00:00Z",
  read_at: null,
};

const WALLET_APP = {
  id: "mn.gerege.bank",
  slug: "bank",
  name: "Gerege Wallet",
  source: "catalog",
  runnable: true,
  installed: true,
  enabled: true,
};
const MINIAPP_APP = {
  id: "mn.gerege.miniapp",
  slug: "miniapp",
  name: "Mini апп",
  source: "catalog",
  runnable: true,
  installed: true,
  enabled: true,
};

const SUMMARY = {
  currency: "MNT",
  balance: 1284305,
  available: 1284305,
  held: 0,
  accounts_count: 1,
  month: { income: 1254000, expenses: 500000, net: 754000 },
  previous_month: { income: 1000000, expenses: 528000, net: 472000 },
  month_start: "2026-09-30T16:00:00Z",
  truncated: false,
};
const ACCOUNT = {
  id: "acc-1",
  external_customer_id: "u-1",
  holder_name: "Б. Батболд",
  name: "Үндсэн данс",
  account_number: "100101234567",
  iban: "MN120001000100101234",
  currency: "MNT",
  balance: 1284305,
  balances: { ledger: 1284305, held: 0, available: 1284305 },
  status: "active",
  created_at: "2026-01-01T00:00:00Z",
};
const failure = (status: number) => Object.assign(new Error("x"), { status });

beforeEach(() => {
  resetAccess();
  vi.clearAllMocks();
  stub.profile.mockResolvedValue(PROFILE);
  stub.profileDashboard.mockResolvedValue(DASHBOARD);
  stub.ssoConfig.mockResolvedValue({ google: { enabled: false } });
  stub.getMyItems.mockResolvedValue({ items: [] });
  stub.mySandbox.mockResolvedValue(null); // 204: no sandbox
  stub.listPersonApps.mockResolvedValue([]);
  stub.getMyNotifications.mockResolvedValue({ items: [NOTIFICATION] });
  stub.markNotificationRead.mockResolvedValue(undefined);
  stub.markAllNotificationsRead.mockResolvedValue(undefined);
  stub.getMe.mockResolvedValue({ id: "u-1", is_admin: false, name: "Батболд" });
  stub.walletSummary.mockResolvedValue(SUMMARY);
  stub.walletAccounts.mockResolvedValue({ accounts: [ACCOUNT] });
  stub.walletTransactions.mockResolvedValue({ data: [], next_before: null });
  stub.personMiniApps.mockResolvedValue({ apps: [] });
  stub.getMyRepresentations.mockResolvedValue({ representations: [] });
});

test("тойм дээр eID-тэй холбоотой байгууллагууд, ADMIN-д бүртгүүлэх товч", async () => {
  stub.getMyRepresentations.mockResolvedValue({
    representations: [
      { register: "1234567", name: "Гэрэгэ Системс ХХК", role: "Захирал", right_type: "ADMIN", can_found: true },
      { register: "7654321", name: "Нөгөө ХХК", role: "", right_type: "MANAGER", can_found: false },
      { register: "5555555", name: "Миний ХХК", role: "", right_type: "ADMIN", can_found: false, registered: true, workspace_id: "t-9" },
      { register: "6666666", name: "Бусдын ХХК", role: "", right_type: "ADMIN", can_found: false, registered: true },
    ],
  });
  const user = userEvent.setup();
  render(<MyDashboardPage />);
  expect(await screen.findByText("me.view.representations_title")).toBeDefined();
  expect(screen.getByText("Гэрэгэ Системс ХХК")).toBeDefined();
  expect(screen.getByText("Нөгөө ХХК")).toBeDefined();
  expect(screen.getAllByRole("button", { name: "me.action.open_organisation" })).toHaveLength(1);
  expect(screen.getByText(/me.message.already_registered/)).toBeDefined();
  const found = screen.getAllByRole("button", { name: "me.action.found" });
  expect(found).toHaveLength(1);
  await user.click(found[0]);
  expect(await screen.findByRole("dialog")).toBeDefined();
  expect((screen.getByRole("radio", { name: /Гэрэгэ Системс ХХК/ }) as HTMLInputElement).checked).toBe(true);
  expect((screen.getByLabelText("me.field.found_slug") as HTMLInputElement).value).toBe("1234567");
});

test("хэтэвчгүй бол бүртгэлийн картууд, сүүлийн үйлдэл, мэдэгдэл — /bank руу хүсэлтгүй", async () => {
  render(<MyDashboardPage />);

  expect(await screen.findByText("home.view.greeting {name=Батболд}")).toBeDefined();
  expect(screen.getByText(/batbold@example\.mn/)).toBeDefined();
  // Байгууллага, апп, нээлттэй session, 7 хоногийн үйлдэл — дөрвөн тоо.
  expect(screen.getByRole("heading", { name: "profile.stat.sessions" }).closest("div")?.parentElement?.textContent).toContain("7");
  expect(await screen.findByText("auth.login_success")).toBeDefined();
  expect(screen.getAllByText(/profile.dashboard.actions_7d/).length).toBeGreaterThan(0);
  // Хэтэвчгүй самбарт мөнгөний таб, хүсэлт хоёулаа байхгүй.
  expect(screen.queryByRole("tab", { name: "home.tab.transactions" })).toBeNull();
  expect(stub.walletSummary).not.toHaveBeenCalled();
  expect(stub.walletAccounts).not.toHaveBeenCalled();
  expect(stub.personMiniApps).not.toHaveBeenCalled();
});

test("аппын жагсаалт ирэхгүй бол хэтэвчгүй гэж үзэж, «Миний аппууд» гарахгүй", async () => {
  stub.listPersonApps.mockRejectedValue(new Error("boom"));
  render(<MyDashboardPage />);
  await screen.findByText("home.view.greeting {name=Батболд}");
  expect(screen.queryByRole("heading", { name: "profile.dashboard.apps" })).toBeNull();
  expect(stub.walletSummary).not.toHaveBeenCalled();
});

test("хэтэвч барьвал дээд хэсэг нь хэтэвчийн тойм, гүйлгээний таб нэмэгдэнэ", async () => {
  stub.listPersonApps.mockResolvedValue([WALLET_APP]);
  render(<MyDashboardPage />);

  expect((await screen.findAllByText("1 284 305₮")).length).toBeGreaterThan(0);
  expect(screen.getByRole("heading", { name: "bank.balance.total" })).toBeDefined();
  expect(screen.getByRole("heading", { name: "bank.stat.income" })).toBeDefined();
  expect(screen.getByRole("tab", { name: "home.tab.transactions" })).toBeDefined();
  expect(screen.getByText("home.view.subtitle_money")).toBeDefined();
  // Хэтэвч бүртгэлийн картын байрыг эзэлсэн.
  expect(screen.queryByRole("heading", { name: "home.account.title" })).toBeNull();
  // «Миний аппууд» хэтэвч рүү орох хаалгаа хадгална.
  const link = screen.getByRole("link", { name: /profile\.dashboard\.apps_open/ });
  expect(link.getAttribute("href")).toBe("/account/wallet");
});

test("хэтэвч 503 бол тайван «асаагаагүй» мөр, бүртгэлийн картууд хэвээр", async () => {
  stub.listPersonApps.mockResolvedValue([WALLET_APP]);
  stub.walletSummary.mockRejectedValue(failure(503));
  render(<MyDashboardPage />);

  expect(await screen.findByText("bank.state.off_title")).toBeDefined();
  expect(screen.getByRole("heading", { name: "home.account.title" })).toBeDefined();
  expect(screen.queryByRole("tab", { name: "home.tab.transactions" })).toBeNull();
  // Алдааны хайрцаг биш.
  expect(screen.queryByText("base.action.retry")).toBeNull();
});

test("хэтэвч 403 бол өөртөө идэвхжүүлэхийг санал болгоно", async () => {
  stub.listPersonApps.mockResolvedValue([WALLET_APP]);
  stub.walletSummary.mockRejectedValueOnce(failure(403));
  stub.installPersonApp.mockResolvedValue(undefined);
  render(<MyDashboardPage />);

  fireEvent.click(await screen.findByRole("button", { name: "bank.action.turn_on" }));
  await waitFor(() => expect(stub.installPersonApp).toHaveBeenCalledWith("bank"));
  expect((await screen.findAllByText("1 284 305₮")).length).toBeGreaterThan(0);
});

test("дүнг нуух нь хэтэвчийн дэлгэцтэй нэг тохиргоо", async () => {
  stub.listPersonApps.mockResolvedValue([WALLET_APP]);
  render(<MyDashboardPage />);
  fireEvent.click(await screen.findByRole("button", { name: "bank.balance.hide" }));
  expect(screen.queryByText("1 284 305₮")).toBeNull();
  expect(window.localStorage.getItem("gerege_wallet_hidden")).toBe("true");
  window.localStorage.removeItem("gerege_wallet_hidden");
});

test("mini апп барьвал жагсаалт гарч, апп дарахад sheet нээгдэнэ", async () => {
  stub.listPersonApps.mockResolvedValue([MINIAPP_APP]);
  stub.personMiniApps.mockResolvedValue({
    apps: [
      {
        slug: "taxi",
        name: "Такси",
        subtitle: "Хотын такси",
        icon_url: "",
        accent_color: "#ff6600",
        category: "transport",
        developer_name: "Taxi LLC",
        status: "active",
        channels: ["web"],
        scopes: ["profile.basic"],
        consent_scopes: [],
        privacy_url: null,
        terms_url: null,
        support_url: null,
        testing: false,
        connected: false,
        granted_scopes: [],
      },
    ],
  });
  render(<MyDashboardPage />);

  const tile = await screen.findByRole("button", { name: "miniapp.person.open_details {name=Такси}" });
  fireEvent.click(tile);
  expect(await screen.findByRole("dialog")).toBeDefined();
});

test("мини апп 503 бол хэсэг нь зүгээр л гарахгүй", async () => {
  stub.listPersonApps.mockResolvedValue([MINIAPP_APP]);
  stub.personMiniApps.mockRejectedValue(failure(503));
  render(<MyDashboardPage />);
  await screen.findByText("home.view.greeting {name=Батболд}");
  await waitFor(() => expect(stub.personMiniApps).toHaveBeenCalled());
  expect(screen.queryByText("miniapp.person.title")).toBeNull();
});

test("мэдэгдэл дарахад уншсан болгож, холбоос руу нь очно", async () => {
  const user = userEvent.setup();
  render(<MyDashboardPage />);
  // Мэдэгдэл «Үйл явдал» табад.
  await user.click(await screen.findByRole("tab", { name: /home.tab.activity/ }));
  fireEvent.click(await screen.findByRole("button", { name: /Орлого орлоо/ }));
  expect(stub.markNotificationRead).toHaveBeenCalledWith("n-1");
  expect(push).toHaveBeenCalledWith("/apps/bank");
});

test("нууц үг солих цонх хоёр талбар тохирохгүй бол сервер лүү юу ч илгээхгүй", async () => {
  // Нууц үг Тохиргооны «Бүртгэл» табад (features/profile/account-settings).
  render(<AccountSettings />);

  fireEvent.click(await screen.findByRole("button", { name: "profile.security.change_password" }));
  const [currentField, nextField, repeatField] = document.querySelectorAll('input[type="password"]');

  fireEvent.change(currentField, { target: { value: "old-password-1234" } });
  fireEvent.change(nextField, { target: { value: "new-password-5678" } });
  fireEvent.change(repeatField, { target: { value: "does-not-match" } });
  fireEvent.click(within(screen.getByRole("dialog")).getByText("base.action.save"));

  expect(await screen.findByText("auth.message.password_mismatch")).toBeDefined();
  expect(stub.changePassword).not.toHaveBeenCalled();
});

test("нууц үг солих цонх тохирсон утгуудаараа api.changePassword дуудна", async () => {
  stub.changePassword.mockResolvedValue({ status: "changed" });
  // Нууц үг Тохиргооны «Бүртгэл» табад (features/profile/account-settings).
  render(<AccountSettings />);

  fireEvent.click(await screen.findByRole("button", { name: "profile.security.change_password" }));
  const inputs = document.querySelectorAll('input[type="password"]') as NodeListOf<HTMLInputElement>;
  fireEvent.change(inputs[0], { target: { value: "old-password-1234" } });
  fireEvent.change(inputs[1], { target: { value: "new-password-5678" } });
  fireEvent.change(inputs[2], { target: { value: "new-password-5678" } });
  fireEvent.click(within(screen.getByRole("dialog")).getByText("base.action.save"));

  await waitFor(() => expect(stub.changePassword).toHaveBeenCalledWith("old-password-1234", "new-password-5678"));
  expect(await screen.findByText("profile.password.saved")).toBeDefined();
});

test("профайлын таб: байгууллага тэнд; нэвтрэх арга, таних тэмдгийн хэсэг үгүй — тэд Тохиргооны «Бүртгэл»-д", async () => {
  const user = userEvent.setup();
  render(<MyDashboardPage />);
  await user.click(await screen.findByRole("tab", { name: "home.tab.profile" }));

  const panel = await screen.findByRole("tabpanel");
  expect(within(panel).queryByRole("heading", { name: "profile.identities" })).toBeNull();
  expect(within(panel).queryByRole("heading", { name: "profile.credentials.title" })).toBeNull();
  expect(within(panel).getByText("Гэрэгэ")).toBeDefined();
});

test("Тохиргооны «Бүртгэл»: хувийн тохиргоо ба нэвтрэх арга", async () => {
  render(<AccountSettings />);
  expect(await screen.findByRole("heading", { name: "web.settings.prefs.title" })).toBeDefined();
  expect(await screen.findByRole("heading", { name: "profile.credentials.title" })).toBeDefined();
});

test("sandbox-гүй хүнд «Хувийн байгууллага нээх»: нээгээд тийш нь шилжинэ", async () => {
  const user = userEvent.setup();
  const assign = vi.fn();
  vi.stubGlobal("location", { ...window.location, assign });
  stub.openSandbox.mockResolvedValue({ workspace_id: "t-sbx", workspace_name: "Батболд", slug: "sbx-abcdefghij" });
  const { api } = await import("@/shell/api");
  render(<MyDashboardPage />);
  await user.click(await screen.findByRole("tab", { name: "home.tab.profile" }));

  const panel = await screen.findByRole("tabpanel");
  await user.click(await within(panel).findByRole("button", { name: "me.action.found_sandbox" }));
  await waitFor(() => expect(api.switchTenant).toHaveBeenCalledWith("t-sbx"));
  expect(stub.openSandbox).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(assign).toHaveBeenCalledWith("/"));
  vi.unstubAllGlobals();
});

test("sandbox-тай бол жагсаалтад slug-аараа, нээх товч дахин үүсгэхгүй", async () => {
  const user = userEvent.setup();
  stub.profile.mockResolvedValue({
    ...PROFILE,
    organisations: [...PROFILE.organisations, { id: "t-sbx", name: "Батболд", slug: "sbx-abcdefghij" }],
  });
  stub.mySandbox.mockResolvedValue({ workspace_id: "t-sbx", workspace_name: "Батболд", slug: "sbx-abcdefghij" });
  render(<MyDashboardPage />);
  await user.click(await screen.findByRole("tab", { name: "home.tab.profile" }));

  const panel = await screen.findByRole("tabpanel");
  expect(await within(panel).findByText("sbx-abcdefghij")).toBeDefined();
  expect(within(panel).queryByRole("button", { name: "me.action.found_sandbox" })).toBeNull();
  expect(within(panel).getByRole("button", { name: "me.action.open_sandbox" })).toBeDefined();
  expect(stub.openSandbox).not.toHaveBeenCalled();
});

test("үйл явдлын таб: бүх үйлдэл өдрөөрөө, мэдэгдэл хажууд", async () => {
  const user = userEvent.setup();
  render(<MyDashboardPage />);
  await user.click(await screen.findByRole("tab", { name: /home.tab.activity/ }));
  const panel = await screen.findByRole("tabpanel");
  expect(within(panel).getByText("auth.login_success")).toBeDefined();
  expect(within(panel).getByText(/core.dashboard.n_actions/)).toBeDefined();
  expect(within(panel).getByRole("heading", { name: "web.notifications.title" })).toBeDefined();
});

test("шууд шинэчлэлт: нэг минутын дараа үйл явдлыг дахин уншина, алдааг дуугүй өнгөрөөнө", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    render(<MyDashboardPage />);
    await screen.findByText("auth.login_success");
    expect(stub.profileDashboard).toHaveBeenCalledTimes(1);
    stub.profileDashboard.mockRejectedValueOnce(new Error("blip"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(stub.profileDashboard).toHaveBeenCalledTimes(2);
    // Тасалдсан poll өмнөх мөрүүдийг арилгахгүй.
    expect(screen.getByText("auth.login_success")).toBeDefined();
  } finally {
    vi.useRealTimers();
  }
});
