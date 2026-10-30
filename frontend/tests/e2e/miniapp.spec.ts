import { expect, test, type BrowserContext, type Page, type Route } from "@playwright/test";

/**
 * The mini app platform (app/module/miniapp) in a real browser.
 *
 * What jsdom cannot answer: that the developer console is drawn in the
 * deployment's colour once the cascade has run; that a new secret is held on
 * screen until the developer says it is saved, Escape or not; that a PATCH really
 * carries `version` and only the changed field; and that "Open" leaves this
 * page for a new browsing context with the launch code on the entry URL and no
 * way back to the shell (`window.opener` is null over there).
 *
 * Served on plain `localhost`, as line-home.spec.ts explains. The API is
 * stubbed in the page; the mini app's own origin is stubbed in the context so
 * the popup has somewhere to land. The build's brand is the default, so the
 * accent expected is DEFAULT_BRAND's #1869eb.
 */

const DEVELOPER = {
  id: "6f1c2d84-3b91-4a7e-9c02-1d5a8e7b4f30",
  name: "Цэнддорж Эрдэнэбат",
  email: "dev@example.test",
  tenant_id: "t-dev",
  tenant_name: "Дэлгүүр ХХК",
  workspace_kind: "organisation",
  is_admin: false,
  permissions: ["miniapp.read", "miniapp.manage"],
};

const APP = {
  id: "0b8a3c2e-1f4d-4a6b-9c7e-2d5f8a1b3c4d",
  slug: "shop",
  name: "Дэлгүүр",
  subtitle: "Өдөр бүрийн бараа, хүргэлттэй",
  icon_url: "",
  accent_color: "#E4572E",
  category: "shopping",
  entry_url: "https://shop.example.test/",
  allowed_origins: ["https://shop.example.test"],
  scopes: ["profile.basic", "profile.email"],
  channels: ["ios", "android", "web"],
  bridge_methods: null,
  external_urls: [],
  manifest_url: null,
  manifest_checked_at: null,
  manifest_version: null,
  privacy_url: "https://shop.example.test/privacy",
  terms_url: null,
  support_url: null,
  developer_name: "Дэлгүүр ХХК",
  developer_email: "dev@shop.example.test",
  verification_token: "omas-verify=abcdefghijklmnop1234",
  status: "draft",
  review_status: "draft",
  review_note: null,
  submitted_at: null,
  reviewed_at: null,
  live_client_id: "mapp_abcdefgh12345678",
  test_client_id: "mapp_test_abcdefgh12345678",
  has_live_secret: false,
  has_test_secret: true,
  webhook_url: null,
  has_webhook_secret: false,
  version: 3,
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-21T00:00:00Z",
};

const PUBLIC_APP = {
  slug: "shop",
  name: "Дэлгүүр",
  subtitle: "Өдөр бүрийн бараа, хүргэлттэй",
  icon_url: "",
  accent_color: "#E4572E",
  category: "shopping",
  developer_name: "Дэлгүүр ХХК",
  status: "active",
  channels: ["ios", "android", "web"],
  scopes: ["profile.basic", "profile.email"],
  consent_scopes: ["profile.email"],
  privacy_url: "https://shop.example.test/privacy",
  terms_url: "https://shop.example.test/terms",
  support_url: "mailto:help@shop.example.test",
  testing: false,
  connected: false,
  granted_scopes: [],
};

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

const origin = (baseURL: string | undefined) => `http://localhost:${new URL(baseURL!).port}`;

async function stubApi(page: Page, options: { operator?: boolean; person?: boolean; layout?: unknown } = {}) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  let app = { ...APP };
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/v1/, "");
    const method = request.method();
    const body = request.postData() ? request.postDataJSON() : null;
    if (path.startsWith("/miniapp")) calls.push({ method, path, body });

    if (path === "/auth/me") {
      // "personal" is what /auth/me says for a home (internal/workspace/auth/me.go).
      // The stub said "home" while /apps/miniapp was a redirect for everybody;
      // the page now asks the kind, and a home is how the launcher is reached.
      return json(route, options.person ? { ...DEVELOPER, tenant_id: "h1", workspace_kind: "personal", permissions: [] } : DEVELOPER);
    }
    if (path === "/menus") return json(route, []);

    if (path === "/miniapp/dev/apps" && method === "GET") return json(route, { apps: [app] });
    if (path === `/miniapp/dev/apps/${APP.id}` && method === "GET") return json(route, app);
    if (path === `/miniapp/dev/apps/${APP.id}` && method === "PATCH") {
      const { version, ...patch } = body as Record<string, unknown>;
      if (version !== app.version) return json(route, { error: "conflict", code: "version_conflict", version: app.version }, 409);
      app = { ...app, ...patch, version: app.version + 1 };
      return json(route, app);
    }
    if (path === `/miniapp/dev/apps/${APP.id}/credentials` && method === "POST") {
      app = { ...app, has_live_secret: true, version: app.version + 1 };
      return json(
        route,
        { client_id: APP.live_client_id, client_secret: "mapp_sk_live_9f8e7d6c5b4a3210", environment: "live", notice: "" },
        201,
      );
    }
    if (path === `/miniapp/dev/apps/${APP.id}/audit`) return json(route, { entries: [] });
    // Named keys (the module's 1.8.0) on a deployment that cannot yet ask for
    // a fresh sign-in: the live secret still comes from the app's default key.
    if (path === "/miniapp/dev/key-scopes") {
      return json(route, {
        scopes: [
          { scope: "payments:read", live_only: false, label: { mn: "Төлбөр унших", en: "Read payments" }, description: { mn: "", en: "" } },
        ],
        presets: [],
        limits: { keys_per_environment: 20, allowed_ips: 20, name_length: 60, default_overlap_seconds: 86400, max_overlap_seconds: 604800 },
        live_keys_available: false,
        ip_allowlist_available: false,
      });
    }
    if (path === `/miniapp/dev/apps/${APP.id}/keys`) return json(route, { data: [], next_cursor: null });

    if (path.startsWith("/miniapp/review/apps")) {
      if (!options.operator) return json(route, { error: "mini app review belongs to the operator organisation" }, 403);
      return json(route, { apps: [{ ...app, tenant_id: "t-dev", review_status: "in_review", submitted_at: "2026-10-21T03:00:00Z" }] });
    }

    if (path === "/miniapp/apps") return json(route, { apps: [PUBLIC_APP] });
    if (path === "/miniapp/layout" && options.layout) return json(route, options.layout);
    if (path === "/miniapp/apps/shop/consent" && method === "POST")
      return json(route, { slug: "shop", granted_scopes: ["profile.email", "profile.basic"] });
    if (path === "/miniapp/apps/shop/launch" && method === "POST") {
      return json(route, {
        launch_code: "gml_e2e",
        url: "https://shop.example.test/?launch=gml_e2e",
        expires_at: "2026-10-22T05:01:00Z",
        bridge_methods: null,
        testing: false,
      });
    }
    return json(route, { items: [], apps: [], tenants: [], notices: [] });
  });
  return calls;
}

/** The mini app's own origin, so the popup lands on a page that reports whether it can reach its opener. */
async function stubMiniApp(context: BrowserContext) {
  await context.route("https://shop.example.test/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/html",
      body: "<!doctype html><title>shop</title><p id=opener></p><script>document.getElementById('opener').textContent=String(window.opener===null)</script>",
    }),
  );
}

test("the console is drawn in the deployment's colour, and a save carries its version and nothing else", async ({ page, baseURL }) => {
  const calls = await stubApi(page);
  await page.goto(`${origin(baseURL)}/module/miniapp/apps`);

  await expect(page.getByRole("heading", { name: "Mini апп-ууд" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Шинэ mini апп" })).toHaveCSS("background-color", "rgb(24, 105, 235)");

  await page.getByRole("link", { name: /Дэлгүүр/ }).click();
  await expect(page).toHaveURL(new RegExp(`/apps/miniapp/apps/${APP.id}$`));
  await page.getByLabel("Нэр", { exact: true }).fill("Дэлгүүр Плюс");
  await page.getByRole("button", { name: "Хадгалах" }).click();
  await expect(page.getByText("Хадгалагдлаа").first()).toBeVisible();

  const patch = calls.find((call) => call.method === "PATCH");
  expect(patch?.body).toEqual({ name: "Дэлгүүр Плюс", version: 3 });
});

test("a new secret arrives in a stacked sheet and stays until the developer says it is saved", async ({ page, baseURL }) => {
  await stubApi(page);
  await page.goto(`${origin(baseURL)}/module/miniapp/apps/${APP.id}`);

  await page.getByRole("tab", { name: "Түлхүүр" }).click();
  await page.getByRole("button", { name: "Secret үүсгэх" }).click();
  const sheets = page.locator(".stacked-sheet");
  await sheets.last().getByRole("button", { name: "Secret үүсгэх" }).click();

  const secret = page.getByTestId("miniapp-secret");
  await expect(secret).toHaveText("mapp_sk_live_9f8e7d6c5b4a3210");
  const done = page.getByRole("button", { name: "Хадгалсан, хаах" });
  await expect(done).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(secret).toBeVisible();

  await page.getByRole("checkbox", { name: /найдвартай газар хадгалсан/ }).click();
  await done.click();
  await expect(secret).toHaveCount(0);
  await expect(page.getByText("Secret бий").last()).toBeVisible();
});

test("the module's own address is the console in an organisation, not a person's launcher", async ({ page, baseURL }) => {
  await stubApi(page);
  await page.goto(`${origin(baseURL)}/module/miniapp`);
  await page.waitForURL(/\/apps\/miniapp\/apps$/);
});

test("another organisation is told the review queue is the operator's", async ({ page, baseURL }) => {
  await stubApi(page, { operator: false });
  await page.goto(`${origin(baseURL)}/module/miniapp/review`);
  await expect(page.getByText("Хяналт операторынх")).toBeVisible();
});

test("opening an app asks for consent in the shell, then opens it in a new context cut off from the shell", async ({
  page,
  context,
  baseURL,
}) => {
  const calls = await stubApi(page, { person: true });
  await stubMiniApp(context);
  await page.goto(`${origin(baseURL)}/module/miniapp`);

  await page.getByRole("button", { name: /Дэлгүүр-ийн дэлгэрэнгүй/ }).click();
  await page.getByRole("button", { name: "Дэлгүүр нээх" }).click();

  const sheets = page.locator(".stacked-sheet");
  await expect(sheets).toHaveCount(2);
  await expect(sheets.first()).toHaveAttribute("data-behind", "1");
  await expect(sheets.last().getByText("Таны имэйл хаяг")).toBeVisible();

  const popup = page.waitForEvent("popup");
  await sheets.last().getByRole("button", { name: "Зөвшөөрч нээх" }).click();
  const opened = await popup;
  await opened.waitForURL("https://shop.example.test/?launch=gml_e2e");
  await expect(opened.locator("#opener")).toHaveText("true");

  expect(calls.filter((call) => call.method === "POST").map((call) => call.path)).toEqual([
    "/miniapp/apps/shop/consent",
    "/miniapp/apps/shop/launch",
  ]);
  expect(calls.find((call) => call.path.endsWith("/consent"))?.body).toEqual({ scopes: ["profile.email"] });
});

test("a published home layout opens first, opens its apps, and the full list is still a tab away", async ({ page, baseURL }) => {
  await stubApi(page, {
    person: true,
    layout: {
      version: 4,
      default: false,
      sections: [
        { id: "featured", type: "featured", title: "Онцлох", apps: [PUBLIC_APP] },
        { id: "cats", type: "categories", title: "", categories: [{ category: "shopping", title: "Худалдаа", count: 1 }] },
      ],
    },
  });
  await page.goto(`${origin(baseURL)}/module/miniapp`);

  await expect(page.getByRole("tab", { name: "Нүүр" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: "Онцлох" })).toBeVisible();
  await page.getByRole("button", { name: /Дэлгүүр-ийн дэлгэрэнгүй/ }).click();
  await expect(page.locator(".stacked-sheet").getByRole("button", { name: "Дэлгүүр нээх" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("tab", { name: "Бүгд" }).click();
  await expect(page.getByRole("button", { name: /Дэлгүүр-ийн дэлгэрэнгүй/ })).toBeVisible();
});
