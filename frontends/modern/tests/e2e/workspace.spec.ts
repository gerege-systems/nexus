import { expect, test, type Page, type Route } from "@playwright/test";

/**
 * The product, from the door to a second organisation, in a real browser.
 *
 * Sign in with a password → land in the shell → switch organisation from the
 * sidebar's organisation card. Each step is a hand-off jsdom cannot make: `router.push` into a
 * layout that asks /auth/me for itself, a Radix menu opened with a real
 * pointer, and a switch that ends in a full page load.
 *
 * The product is served on plain `localhost` — the configured
 * `CONTROL_PLANE_HOST` (admin.localhost) serves only /cp — so the URLs are
 * explicit, as in line-home.spec.ts. The API is stubbed in the page.
 */

const TENANTS = [
  { id: "t1", name: "Гэрэгэ Системс", slug: "gerege-systems", kind: "organisation" },
  { id: "t2", name: "Хоёрдугаар ХХК", slug: "second", kind: "organisation" },
];

const PERSON = {
  id: "6f1c2d84-3b91-4a7e-9c02-1d5a8e7b4f30",
  name: "Цэнддорж Эрдэнэбат",
  email: "admin@example.test",
};

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

async function stubApi(page: Page) {
  const state = { signedIn: false, tenant: TENANTS[0], switchedTo: "" };

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/v1/, "");
    const method = request.method();

    // Both ways in switched on in the console, so the card is the username
    // form with e-ID as a button under it (the username one is off by default).
    if (path === "/auth/sso/config")
      return json(route, { enabled: false, local_login: true, google: { enabled: false }, eid_login: true, username_login: true });
    if (path === "/auth/login" && method === "POST") {
      state.signedIn = true;
      return json(route, { expires_at: "2026-09-14T00:00:00Z", user: PERSON });
    }
    if (!state.signedIn) return json(route, { error: "unauthorized" }, 401);

    if (path === "/auth/me") {
      return json(route, {
        ...PERSON,
        tenant_id: state.tenant.id,
        tenant_name: state.tenant.name,
        tenant_slug: state.tenant.slug,
        workspace_kind: "organisation",
        is_admin: true,
        permissions: ["apps.read", "access.manage"],
      });
    }
    if (path === "/auth/tenants") return json(route, { current: state.tenant.id, tenants: TENANTS, active: [state.tenant.id] });
    if (path === "/auth/switch-tenant" && method === "POST") {
      const body = request.postDataJSON() as { tenant_id: string };
      state.switchedTo = body.tenant_id;
      state.tenant = TENANTS.find((tenant) => tenant.id === body.tenant_id) ?? state.tenant;
      return json(route, { tenant_id: body.tenant_id, switched: true });
    }
    if (path === "/menus") return json(route, []);
    if (path === "/profile") {
      return json(route, {
        ...PERSON,
        created_at: "2026-01-14T09:12:00Z",
        is_admin: true,
        organisations: TENANTS.map(({ id, name, slug }) => ({ id, name, slug })),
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

test("a password sign-in reaches the shell, and the bar's account control switches organisation", async ({ page, baseURL }) => {
  const port = new URL(baseURL!).port;
  const state = await stubApi(page);

  await page.goto(`http://localhost:${port}/login?next=${encodeURIComponent("/profile")}`);

  // The password form is the card; e-ID is a button under it.
  await page.getByLabel("Нэвтрэх нэр эсвэл и-мэйл").fill(PERSON.email);
  await page.getByLabel("Нууц үг", { exact: true }).fill("correct-horse-battery-staple");
  await page.getByRole("button", { name: "Нэвтрэх", exact: true }).click();

  // Into the shell, which names the organisation the session is in.
  // /profile is the old address of the home; next.config redirects it to /me/dashboard.
  await expect(page).toHaveURL(/\/account\/dashboard$/);
  // The bar's one account control names where the session stands and lists the workspaces to work in
  // (portals/me/board/account-switch, esign's): the person's own first, then each organisation.
  await page.goto(`http://localhost:${port}/org/dashboard`);
  await expect(page).toHaveURL(new RegExp(`/org/${TENANTS[0].slug}/dashboard$`));
  const card = page.locator("[data-board-head] button[aria-haspopup=menu]").last();
  await expect(card).toBeVisible();
  await card.click();

  // Picking one asks the server, and the page reloads into it.
  const switched = page.waitForRequest((request) => request.url().endsWith("/auth/switch-tenant") && request.method() === "POST");
  await page.getByRole("menuitem", { name: new RegExp(TENANTS[1].name) }).click();
  expect((await switched).postDataJSON()).toEqual({ tenant_id: "t2" });

  // A workspace opens on its first row: an organisation's «Нүүр», at its address.
  await expect(page).toHaveURL(new RegExp(`/org/${TENANTS[1].slug}/dashboard$`));
  expect(state.switchedTo).toBe("t2");
});
