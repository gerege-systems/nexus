import { expect, test, type Page, type Route } from "@playwright/test";

/**
 * The person's home (/account/dashboard) in a real browser.
 *
 * What jsdom cannot answer: that a deployment without the wallet really sends
 * nothing to /bank (the wallet's chunk is not even fetched), that the money
 * cards are drawn in the deployment's colour once the cascade has run, that a
 * sheet opened from the balance card makes the home recede, that a tab's
 * panel slides in from the side it sits on — and stays put for a person who
 * asked for less motion — and that a phone never scrolls the page sideways.
 *
 * Served on plain `localhost`, as line-home.spec.ts explains. The API is
 * stubbed in the page. The build's brand is the default (BRAND_THEME_COLOR
 * unset), so the accent expected is DEFAULT_BRAND's #1869eb.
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

const WALLET = {
  id: "mn.gerege.bank",
  slug: "bank",
  name: "Gerege Wallet",
  source: "catalog",
  runnable: true,
  installed: true,
  enabled: true,
};

const ACCOUNT = {
  id: "acc-1",
  external_customer_id: ME.id,
  holder_name: ME.name,
  name: "Үндсэн данс",
  account_number: "100101234567",
  iban: "MN120001000100101234",
  currency: "MNT",
  balance: 1284305,
  balances: { ledger: 1284305, held: 0, available: 1284305 },
  status: "active",
  created_at: "2026-01-14T09:12:00Z",
};

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

/** Every request the page makes, by path; the wallet's answers follow `wallet`. */
async function stubHome(page: Page, { apps, wallet = "ok" }: { apps: unknown[]; wallet?: "ok" | "off" }) {
  const seen: string[] = [];
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^.*\/api\/v1/, "");
    seen.push(path);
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
    if (path.startsWith("/bank/") && wallet === "off") return json(route, { error: "wallet is not enabled" }, 503);
    if (path === "/bank/me/summary") {
      return json(route, {
        currency: "MNT",
        balance: 1284305,
        available: 1284305,
        held: 0,
        accounts_count: 1,
        month: { income: 1254000, expenses: 500000, net: 754000 },
        previous_month: { income: 1000000, expenses: 528000, net: 472000 },
        month_start: "2026-09-30T16:00:00Z",
        truncated: false,
      });
    }
    if (path === "/bank/me/accounts") return json(route, { accounts: [ACCOUNT] });
    if (path.startsWith("/bank/me/accounts/acc-1/transactions")) return json(route, { data: [], next_before: null });
    return json(route, { items: [], apps: [], tenants: [], notices: [] });
  });
  return seen;
}

// The panel shown; the one being left can stay in the DOM through its exit.
const activePanel = (page: Page) => page.locator('[role="tabpanel"][data-state="active"]');

const home = (baseURL: string | undefined) => `http://localhost:${new URL(baseURL!).port}/my/dashboard`;

test("without the wallet the home is the account overview, and nothing asks /bank", async ({ page, baseURL }) => {
  const seen = await stubHome(page, { apps: [] });
  await page.goto(home(baseURL));

  await expect(page.getByRole("heading", { name: "Миний данс" })).toBeVisible();
  await expect(page.getByRole("heading", { name: `Сайн байна уу, ${ME.name}` })).toBeVisible();
  await expect(page.getByText("Нэвтэрсэн").first()).toBeVisible();
  await expect(page.getByRole("tab", { name: "Гүйлгээ" })).toHaveCount(0);
  expect(seen.filter((path) => path.startsWith("/bank"))).toEqual([]);
});

test("with the wallet the money cards are on top, in the deployment's colour", async ({ page, baseURL }) => {
  await stubHome(page, { apps: [WALLET] });
  await page.goto(home(baseURL));

  await expect(page.getByText(/1\s284\s305₮/).first()).toBeVisible();
  const receive = page.getByRole("button", { name: "Хүлээн авах" });
  await expect(receive).toHaveCSS("background-color", "rgb(24, 105, 235)");
  await expect(page.getByRole("tab", { name: "Гүйлгээ" })).toBeVisible();

  // A sheet from the balance card: the home steps back under it.
  await receive.click();
  await expect(page.locator(".stacked-sheet")).toHaveCount(1);
  await expect(page.locator("[data-sheet-host]")).toHaveAttribute("data-receded", "true");
});

test("a wallet that answers 503 is a calm note, not an error", async ({ page, baseURL }) => {
  await stubHome(page, { apps: [WALLET], wallet: "off" });
  await page.goto(home(baseURL));

  await expect(page.getByRole("heading", { name: "Миний данс" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Хэтэвч" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Дахин оролдох" })).toHaveCount(0);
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
  await stubHome(page, { apps: [WALLET] });
  await page.goto(home(baseURL));
  await expect(page.getByText(/1\s284\s305₮/).first()).toBeVisible();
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
