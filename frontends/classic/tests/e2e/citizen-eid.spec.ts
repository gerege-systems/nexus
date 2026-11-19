import { expect, test, type Page, type Route } from "@playwright/test";

/**
 * A citizen signs in with e-ID by QR, in a real browser (audit №33).
 *
 * The journey: press the one e-ID button, see the QR code and the
 * verification number, keep waiting while e-ID says the approval is pending,
 * and land where the sign-in was headed once it says COMPLETE. The parts only
 * a browser can answer are the hand-offs — a lazily loaded QR renderer, a
 * one-at-a-time long-poll loop, and a `window.location.assign` into a layout
 * that asks /auth/me for itself.
 *
 * The API is stubbed in the page, as in the other specs: what the backend does
 * with the e-ID approval (the signature check, the flow token, provisioning) is
 * Go's to test, against a real database.
 */

const PERSON = {
  id: "8b2e5a10-4c7d-4f3e-a1b9-2d6c0e9f7a51",
  name: "Бат-Эрдэнэ Дорж",
  email: "12345678@geid.mn",
};

const SESSION = {
  session_id: "eid-session-1",
  device_link_url: "https://rp.eidmongolia.mn/link/eid-session-1",
  verification_code: "4821",
  flow_token: "flow-token-1",
};

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

async function stubApi(page: Page) {
  const state = { signedIn: false, polls: 0, polledWith: [] as string[] };

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/v1/, "");
    const method = request.method();

    // e-ID only: the card is the e-ID one, with no password tab beside it.
    if (path === "/auth/sso/config") {
      return json(route, { enabled: false, local_login: false, google: { enabled: false }, eid_login: true, username_login: false });
    }
    if (path === "/auth/eid/start" && method === "POST") {
      return json(route, { ...SESSION, expires_at: new Date(Date.now() + 5 * 60_000).toISOString() });
    }
    if (path === "/auth/eid/poll" && method === "POST") {
      state.polledWith.push((request.postDataJSON() as { session_id: string }).session_id);
      // Pending twice, as a citizen reaching for their phone is, then approved.
      if (++state.polls < 3) return json(route, { state: "RUNNING" });
      state.signedIn = true;
      return json(route, { state: "COMPLETE" });
    }
    if (!state.signedIn) return json(route, { error: "unauthorized" }, 401);

    if (path === "/auth/me") {
      return json(route, {
        ...PERSON,
        tenant_id: "h1",
        tenant_name: "Миний муж",
        workspace_kind: "person",
        is_admin: false,
        permissions: [],
      });
    }
    if (path === "/auth/tenants") return json(route, { current: "h1", tenants: [], active: ["h1"] });
    if (path === "/menus") return json(route, []);
    if (path === "/profile") {
      return json(route, {
        ...PERSON,
        created_at: "2026-09-01T09:00:00Z",
        is_admin: false,
        organisations: [],
        home: { id: "h1", name: "Миний муж", slug: "person" },
        active_sessions: 1,
        identities: [],
      });
    }
    // Any other screen the shell reaches, in a shape that renders empty.
    return json(route, { items: [], apps: [], tenants: [], notices: [] });
  });

  return state;
}

test("a citizen signs in by e-ID QR and lands where the sign-in was headed", async ({ page, baseURL }) => {
  const port = new URL(baseURL!).port;
  const state = await stubApi(page);

  await page.goto(`http://localhost:${port}/login?next=${encodeURIComponent("/account/dashboard")}`);

  const started = page.waitForRequest((request) => request.url().endsWith("/auth/eid/start") && request.method() === "POST");
  // One e-ID button (the e-ID login widget); pressed, its dialog draws the QR code straight away.
  await page.getByRole("button", { name: "e-ID Mongolia", exact: true }).click();
  await started;

  // The code to scan and the number to compare on the phone.
  await expect(page.locator(".eidw-qr svg")).toBeVisible();
  // A box per digit; the screen reader reads the code whole (.eidw-sr).
  await expect(page.locator(".eidw-digits")).toHaveText(SESSION.verification_code);

  // Approved on the phone: the browser follows the sign-in.
  await expect(page).toHaveURL(/\/account\/dashboard$/);
  expect(state.polls).toBe(3);
  expect(new Set(state.polledWith)).toEqual(new Set([SESSION.session_id]));
});
