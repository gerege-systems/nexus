/**
 * The device lines' screens (src/features/line/).
 *
 * What can break without showing as an error: a public terminal (kiosk) that
 * shows more of a person than a stranger in the queue behind them should see.
 */
import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const stub = vi.hoisted(() => ({
  line: "kiosk",
  getMe: vi.fn(),
  profile: vi.fn(),
  empty: () => Promise.resolve(null),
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

test("платформын өөрийн цэс шугамын апп болж гарахгүй", async () => {
  const { appsFromMenus } = await import("@/features/line/use-line-data");
  const apps = appsFromMenus([
    { id: "p1", app_id: "nexus.platform", app_name: "Платформ", label: "Самбар", path: "/account/dashboard", icon: "gauge", order: 10 },
    { id: "d1", app_id: "documents", app_name: "Баримт", label: "Баримт", path: "/documents", icon: "file-text", order: 1 },
  ]);
  expect(apps.map((app) => app.name)).toEqual(["Баримт"]);
});
