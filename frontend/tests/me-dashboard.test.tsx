/**
 * /account/dashboard — хүний нэвтэрсний дараах гэр (src/features/home).
 *
 * Санхүүгийн тоймын бүтэц: бүртгэлийн картууд, сүүлийн үйлдэл, мэдэгдэл.
 * Хуучин самбарын зүйлс (статистик, сүүлийн үйлдэл, нууц үг, e-ID) шинэ
 * байршилдаа үлдсэн эсэхийг ч шалгана. Таних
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
  getMe: vi.fn(),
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
    getMe: stub.getMe,
    askToJoin: vi.fn(),
    searchDirectory: vi.fn(),
    switchTenant: vi.fn(),
    getMyRepresentations: stub.getMyRepresentations,
    // The profile tab's LeaveSection lists what this person founded.
    foundedOrganisations: vi.fn(async () => ({ organisations: [] })),
    // The profile tab shows the e-ID record when e-ID is linked (the old «Миний e-ID» tab).
    eidPerson: vi.fn(async () => {
      throw Object.assign(new Error("not found"), { status: 404 });
    }),
    foundOrganisation: vi.fn(),
    // The board lists the person's apps from the menu.
    getMenus: vi.fn(async () => [
      {
        id: "docs",
        app_id: "mn.document.app",
        app_name: "Баримт бичиг",
        label: "Баримт",
        path: "/apps/document/my",
        icon: "file",
        order: 1,
      },
    ]),
    // OrganisationsSection asks for the person's sandbox organisation.
    mySandbox: stub.mySandbox,
    openSandbox: stub.openSandbox,
  },
  apiBase: () => "http://localhost:8080/api/v1",
}));
beforeEach(() => {
  nav.search = "";
});
import MyDashboardPage from "@/app/(account)/account/(home)/dashboard/page";
import ProfilePage from "@/app/(account)/account/(home)/profile/page";
import { MyOrganisations } from "@/features/profile/account-screens";
import { Notifications } from "@/features/home/notifications";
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
  app: "signing",
  kind: "signed",
  title: "Баримтад гарын үсэг зурлаа",
  body: "Гэрээ №12",
  link: "/signing",
  created_at: "2026-10-22T01:00:00Z",
  read_at: null,
};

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
  stub.getMyRepresentations.mockResolvedValue({ representations: [] });
});

test("профайл e-ID-ийн бүртгэлийг (гэрчилгээ, төлөөлөл) харуулахгүй — тэр нь e-ID-ийн платформынх", async () => {
  render(<ProfilePage />);
  expect(await screen.findByRole("heading", { name: "Миний мэдээлэл" })).toBeDefined();
  expect(screen.queryByText("me.view.representations_title")).toBeNull();
});

test("Нүүр: мэндчилгээ, хийх зүйл; нэвтрэлтийн тохиргоогүй", async () => {
  render(<MyDashboardPage />);

  expect(await screen.findByRole("heading", { name: /Сайн байна уу, Батболд/ })).toBeDefined();
  // «Аюулгүй байдал» хасагдсан: passkey, 2FA-ийн сануулга, хамгаалалтын карт алга.
  expect(screen.queryByText("Passkey нэмэх")).toBeNull();
  expect(screen.queryByText("Нээлттэй session")).toBeNull();
  // «Гарын үсэг зурах» opens the signing service, not «Үйл явдал».
  expect(screen.getByRole("link", { name: /Гарын үсэг зурах/ }).getAttribute("href")).toBe("/account/sign");
  // A person has no App Store: nothing to add an app from.
  expect(screen.queryByRole("link", { name: /Апп нэмэх|Апп Дэлгүүр/ })).toBeNull();
});

test("мэдэгдэл дарахад уншсан болгож, холбоос руу нь очно", async () => {
  // Мэдэгдэл «Мессеж»-ийн «Мэдэгдэл» табад (features/home/notifications).
  render(<Notifications />);
  fireEvent.click(await screen.findByRole("button", { name: /Баримтад гарын үсэг зурлаа/ }));
  expect(stub.markNotificationRead).toHaveBeenCalledWith("n-1");
  // Picked, it opens on the right; its link is a button there.
  fireEvent.click(await screen.findByRole("button", { name: "web.requests.open" }));
  expect(push).toHaveBeenCalledWith("/signing");
});

test("Профайл ба e-ID: байгууллага, хувийн тохиргоо, нэвтрэх аргын картгүй", async () => {
  render(<ProfilePage />);
  expect(await screen.findByRole("heading", { name: "Миний мэдээлэл" })).toBeDefined();
  // The organisations and signing in are «Миний тохиргоо»'s screens now (features/profile/account-screens).
  expect(screen.queryByText("Гэрэгэ")).toBeNull();
  expect(screen.queryByRole("heading", { name: "web.settings.prefs.title" })).toBeNull();
  expect(screen.queryByRole("heading", { name: "profile.credentials.title" })).toBeNull();
});

test("sandbox-гүй хүнд «Хувийн байгууллага нээх»: нээгээд тийш нь шилжинэ", async () => {
  const user = userEvent.setup();
  const assign = vi.fn();
  vi.stubGlobal("location", { ...window.location, assign });
  stub.openSandbox.mockResolvedValue({ workspace_id: "t-sbx", workspace_name: "Батболд", slug: "sbx-abcdefghij" });
  const { api } = await import("@/shell/api");
  render(<MyOrganisations />);
  const panel = document.body;
  await user.click(await within(panel).findByRole("button", { name: "me.action.found_sandbox" }));
  await waitFor(() => expect(api.switchTenant).toHaveBeenCalledWith("t-sbx"));
  expect(stub.openSandbox).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(assign).toHaveBeenCalledWith("/"));
  vi.unstubAllGlobals();
});

test("sandbox-тай бол жагсаалтад slug-аараа, нээх товч дахин үүсгэхгүй", async () => {
  stub.profile.mockResolvedValue({
    ...PROFILE,
    organisations: [...PROFILE.organisations, { id: "t-sbx", name: "Батболд", slug: "sbx-abcdefghij" }],
  });
  stub.mySandbox.mockResolvedValue({ workspace_id: "t-sbx", workspace_name: "Батболд", slug: "sbx-abcdefghij" });
  render(<MyOrganisations />);
  const panel = document.body;
  expect(await within(panel).findByText("sbx-abcdefghij")).toBeDefined();
  expect(await within(panel).findByRole("button", { name: "me.action.open_sandbox" })).toBeDefined();
  expect(within(panel).queryByRole("button", { name: "me.action.found_sandbox" })).toBeNull();
  expect(stub.openSandbox).not.toHaveBeenCalled();
});

test("Нүүрийн «Үйл явдал»: сүүлийн үйлдлүүд", async () => {
  const user = userEvent.setup();
  render(<MyDashboardPage />);
  await user.click(await screen.findByRole("tab", { name: "Үйл явдал" }));
  expect(await screen.findByText("auth.login_success")).toBeDefined();
});

test("шууд шинэчлэлт: нэг минутын дараа үйл явдлыг дахин уншина, алдааг дуугүй өнгөрөөнө", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    render(<MyDashboardPage />);
    await screen.findByRole("heading", { name: /Сайн байна уу, Батболд/ });
    expect(stub.profileDashboard).toHaveBeenCalledTimes(1);
    stub.profileDashboard.mockRejectedValueOnce(new Error("blip"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(stub.profileDashboard).toHaveBeenCalledTimes(2);
    // Тасалдсан poll хуудсыг унагаахгүй.
    expect(screen.getByRole("heading", { name: /Сайн байна уу, Батболд/ })).toBeDefined();
  } finally {
    vi.useRealTimers();
  }
});
