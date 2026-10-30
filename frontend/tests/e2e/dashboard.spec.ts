import { expect, test, type Page, type Route } from "@playwright/test";

/**
 * The person's home (/account/dashboard) in a real browser.
 *
 * What jsdom cannot answer: that a tab's panel slides in from the side it sits
 * on — and stays put for a person who asked for less motion — and that a
 * phone never scrolls the page sideways.
 *
 * Served on plain `localhost`, as line-home.spec.ts explains. The API is
 * stubbed in the page.
 */

const ME = {
  id: "6f1c2d84-3b91-4a7e-9c02-1d5a8e7b4f30",
  name: "Батболд Дорж",
  email: "person@example.test",
  tenant_id: "h1",
  tenant_name: "Миний муж",
  workspace_kind: "personal",
  is_admin: false,
  permissions: [],
};

const PROFILE = {
  id: ME.id,
  name: ME.name,
  email: ME.email,
  created_at: "2026-01-14T09:12:00Z",
  is_admin: false,
  has_password: true,
  organisations: [{ id: "t1", name: "Гэрэгэ Системс", slug: "gerege-systems" }],
  home: { id: "h1", name: "Миний муж", slug: "person" },
  active_sessions: 3,
  identities: [
    { kind: "eid", provider: "e-ID Mongolia", subject: "УБ99", linked_at: "2026-01-14T09:12:00Z", last_seen_at: "2026-09-04T00:42:00Z" },
  ],
};

const DASHBOARD = {
  account: { id: ME.id, name: ME.name, email: ME.email, created_at: PROFILE.created_at, workspace_kind: "personal" },
  last_login_at: "2026-10-22T01:00:00Z",
  eid_linked: true,
  actions_last_7_days: 4,
  activity: [
    { id: "a-1", action: "auth.login_success", target_type: "user", target_id: "", details: {}, created_at: "2026-10-22T01:00:00Z" },
  ],
};

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

/** Every request the page makes, by path. */
async function stubHome(page: Page, { apps }: { apps: unknown[] }) {
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1/, "");
    if (path === "/auth/me") return json(route, ME);
    if (path === "/menus") return json(route, []);
    if (path === "/profile") return json(route, PROFILE);
    if (path === "/profile/dashboard") return json(route, DASHBOARD);
    // The profile's cards are on the home's first tab now, so their reads get
    // answers of their own shape: the catch-all body below has no `passkeys`.
    if (path === "/profile/passkeys") return json(route, { passkeys: [] });
    if (path === "/profile/2fa") return json(route, { enabled: false, recovery_codes_remaining: 0 });
    if (path === "/profile/email") {
      return json(route, { email: "", invented: true, verified: false, pending: null, can_change: false, blocked: "mail_unavailable" });
    }
    if (path === "/me/notifications/email-kinds") return json(route, { kinds: [] });
    // The eID record is not what these tests are about: the CA answers as a
    // deployment without PKI_READ does.
    if (path.startsWith("/profile/eid/")) return json(route, { error: "eid_not_granted" }, 403);
    if (path === "/person/apps") return json(route, apps);
    if (path === "/me/notifications") return json(route, { items: [] });
    if (path === "/me/notifications/unread-count") return json(route, { unread: 0 });
    return json(route, { items: [], apps: [], tenants: [], notices: [] });
  });
}

// The panel shown; the one being left can stay in the DOM through its exit.
const activePanel = (page: Page) => page.locator('[role="tabpanel"][data-state="active"]');

const home = (baseURL: string | undefined) => `http://localhost:${new URL(baseURL!).port}/my/dashboard`;

test("the home is the account overview", async ({ page, baseURL }) => {
  await stubHome(page, { apps: [] });
  await page.goto(home(baseURL));

  await expect(page.getByRole("heading", { name: "Миний данс" })).toBeVisible();
  await expect(page.getByRole("heading", { name: `Сайн байна уу, ${ME.name}` })).toBeVisible();
  await expect(page.getByText("Нэвтэрсэн").first()).toBeVisible();
});

test("a tab's panel slides in from its side; with reduced motion it does not move", async ({ browser, page, baseURL }) => {
  await stubHome(page, { apps: [] });
  await page.goto(home(baseURL));
  await page.getByRole("tab", { name: "Үйл явдал" }).click();
  const panel = activePanel(page);
  await expect(panel).toHaveAttribute("data-direction", "forward");
  await expect.poll(() => panel.evaluate((el) => getComputedStyle(el).animationName)).toBe("motion-slide-from-end");
  await page.getByRole("tab", { name: "Профайл" }).click();
  await expect(activePanel(page)).toHaveAttribute("data-direction", "back");

  const context = await browser.newContext({ reducedMotion: "reduce" });
  const calm = await context.newPage();
  await stubHome(calm, { apps: [] });
  await calm.goto(home(baseURL));
  await calm.getByRole("tab", { name: "Үйл явдал" }).click();
  expect(await activePanel(calm).evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
  await context.close();
});

test("on a phone the page never scrolls sideways", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await stubHome(page, { apps: [] });
  await page.goto(home(baseURL));
  await expect(page.getByText(ME.name).first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  // Nor is anything cut off: the shell's panes hide their overflow, so a card
  // wider than the phone does not scroll the page — it loses its right side.
  // Only a row that scrolls sideways on purpose (the tabs) may run past.
  const cut = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    return [...document.querySelectorAll("main *")]
      .filter((el) => {
        if (el.getBoundingClientRect().right <= vw + 1) return false;
        for (let p = el.parentElement; p; p = p.parentElement) if (p.classList.contains("overflow-x-auto")) return false;
        return true;
      })
      .map((el) => `${el.tagName} ${el.className}`.slice(0, 80));
  });
  expect(cut).toEqual([]);
  await context.close();
});
