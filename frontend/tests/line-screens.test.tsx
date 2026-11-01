/**
 * The device lines' screens (src/features/line/).
 *
 * Two things can break and neither shows as an error: a desk or handheld that
 * stops reading the person's own data, and a public terminal (kiosk) that
 * shows more of a person than a stranger in the queue behind them should see.
 */
import { expect, test, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

const stub = vi.hoisted(() => ({
  line: "desktop",
  getMe: vi.fn(),
  profile: vi.fn(),
  empty: () => Promise.resolve(null),
  startEIDSignature: vi.fn(),
  tenants: vi.fn(() =>
    Promise.resolve({ current: "t-1", active: ["t-1"], tenants: [{ id: "t-1", name: "Гэрэгэ", slug: "gerege", kind: "organisation" }] }),
  ),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => `/edge/${stub.line}`,
}));
// The dictionary answers with its keys (tests/helpers/i18n.tsx says why).
vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("@/shared/i18n/apps/documents", () => ({}));
vi.mock("@/shared/brand-context", () => ({ useBrand: () => ({ name: "Gerege Nexus", eid: { name: "eID" } }) }));
vi.mock("@/shell/shell", () => ({ useShell: () => ({ shell: null }), getShell: () => null, invokeShell: vi.fn(), SHELL_METHODS: {} }));
vi.mock("@/shell/api", () => ({
  api: {
    getMe: stub.getMe,
    profile: stub.profile,
    getTenants: () => stub.tenants(),
    getMyUnreadCount: () => Promise.resolve({ unread: 2 }),
    getMyNotifications: () => Promise.resolve({ items: [] }),
    getDocuments: () =>
      Promise.resolve({
        documents: [
          { id: "d-1", title: "Гэрээ №118", doc_type: "contract", status: "PENDING_APPROVAL", signature_count: 1, required_signatures: 3 },
        ],
      }),
    getMenus: () => Promise.resolve([]),
    logout: () => Promise.resolve({ status: "ok" }),
    listPersonApps: () => Promise.resolve([]),
    getDocumentSteps: () => Promise.resolve([]),
    startEIDSignature: stub.startEIDSignature,
    pollEIDSignature: () => new Promise(() => {}),
  },
}));

import LineScreen from "@/features/line/line-screen";

const PERSON = {
  id: "u-1",
  name: "Батболд Дорж",
  email: "batbold@example.mn",
  created_at: "2026-01-05T00:00:00Z",
  is_admin: true,
  organisations: [{ id: "t-1", name: "Гэрэгэ", slug: "gerege" }],
  home: null,
  active_sessions: 2,
  identities: [
    {
      kind: "eid",
      provider: "e-ID Mongolia",
      subject: "УБ99112233",
      linked_at: "2026-02-01T00:00:00Z",
      last_seen_at: "2026-03-01T00:00:00Z",
    },
  ],
};
const SESSION = {
  id: "u-1",
  tenant_id: "t-1",
  tenant_name: "Гэрэгэ",
  name: "Батболд Дорж",
  email: "batbold@example.mn",
  is_admin: true,
  permissions: [],
};

test("ширээний шугам нэвтэрсэн хүний ажлыг өөрийнх нь өгөгдлөөр харуулна", async () => {
  stub.line = "desktop";
  stub.getMe.mockResolvedValue(SESSION);
  stub.profile.mockResolvedValue(PERSON);

  render(<LineScreen line={stub.line} />);

  expect(await screen.findByText("Гэрээ №118")).toBeDefined();
  expect(screen.getByText("1/3")).toBeDefined();
  expect(screen.getByText(/Батболд/)).toBeDefined();
});

test("киоск хүнийг нуугдмал харуулна — бүтэн регистр, и-мэйл гарахгүй", async () => {
  stub.line = "kiosk";
  stub.getMe.mockResolvedValue(SESSION);
  stub.profile.mockResolvedValue(PERSON);

  const { container } = render(<LineScreen line={stub.line} />);

  expect(await screen.findByText("УБ••••••33")).toBeDefined();
  expect(screen.getAllByText("Батболд Д.").length).toBeGreaterThan(0);
  expect(container.textContent).not.toContain("УБ99112233");
  expect(container.textContent).not.toContain("batbold@example.mn");
  expect(container.textContent).not.toContain("Батболд Дорж");
});

test("нэвтрээгүй үед дэлгэц зогсож, нэвтрэх товч өгнө", async () => {
  stub.line = "desktop";
  stub.getMe.mockRejectedValue(Object.assign(new Error("unauthorized"), { status: 401 }));

  render(<LineScreen line={stub.line} />);

  expect(await screen.findByText("line.action.sign_in_eid")).toBeDefined();
});

test("гар утасны шугам: хаягаар дэлгэцээ нээж, бүрхүүлийн таб руу шилжинэ, PIN2-ыг энд асуухгүй", async () => {
  stub.line = "mobile";
  stub.getMe.mockResolvedValue({ ...SESSION, permissions: ["documents.sign"] });
  stub.profile.mockResolvedValue({ ...PERSON, identities: [{ ...PERSON.identities[0], claims: { reg_number: "УБ99112233" } }] });
  stub.startEIDSignature.mockResolvedValue({ session_id: "s-1", verification_code: "4729", display_text: "Гэрээ" });
  window.history.replaceState(null, "", "/?v=doc&id=d-1");

  render(<LineScreen line={stub.line} />);

  // The board opens the signing sheet with a document that awaits this person.
  expect(await screen.findByRole("dialog", { name: "line.m.sign_action" })).toBeDefined();
  expect(screen.getByText("line.m.pin2_in_app")).toBeDefined();
  expect(document.querySelector("input[type=password]")).toBeNull();
  // The button is taken once the person has loaded: a reference held across
  // that render can be a node the sheet has already replaced. It is enabled
  // only once the sheet's own profile read has filled in the register — on a
  // slow runner that lands after the name, and a click before it does nothing.
  await screen.findByText("Батболд Д.");
  const sign = await waitFor(() => {
    const button = screen.getAllByRole("button", { name: /line.m.sign_action/ }).at(-1)!;
    expect(button.hasAttribute("disabled")).toBe(false);
    return button;
  });
  await act(async () => {
    fireEvent.click(sign);
  });
  await waitFor(() => expect(stub.startEIDSignature).toHaveBeenCalledWith("d-1", "УБ99112233"));
  expect(await screen.findByText("4")).toBeDefined();

  // The shell's bottom bar opens a view by event; the address follows it.
  act(() => {
    window.dispatchEvent(new CustomEvent("gerege:line-view", { detail: "documents" }));
  });
  expect(window.location.search).toBe("?v=documents");
  expect(await screen.findByText("line.m.awaiting")).toBeDefined();
});

test("платформын өөрийн цэс шугамын апп болж гарахгүй", async () => {
  const { appsFromMenus } = await import("@/features/line/use-line-data");
  const apps = appsFromMenus([
    { id: "p1", app_id: "nexus.platform", app_name: "Платформ", label: "Самбар", path: "/account/dashboard", icon: "gauge", order: 10 },
    { id: "d1", app_id: "documents", app_name: "Баримт", label: "Баримт", path: "/documents", icon: "file-text", order: 1 },
  ]);
  expect(apps.map((app) => app.name)).toEqual(["Баримт"]);
});
