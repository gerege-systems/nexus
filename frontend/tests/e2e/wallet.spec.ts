import { expect, test, type Page, type Route } from "@playwright/test";

/**
 * The wallet (app/module/bank) in a real browser.
 *
 * What jsdom cannot answer: that the accent really is the deployment's colour
 * once the cascade has run (a custom property declared on :root does not
 * follow --accent into a subtree on its own — app/app-screens.css restates
 * them), that a sheet opened over another pushes it back while a person who
 * asked for less motion gets no movement at all, and that a transfer leaves
 * with its Idempotency-Key header.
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
  workspace_kind: "home",
  is_admin: false,
  permissions: [],
};

const ACCOUNT = {
  id: "acc-1",
  external_customer_id: ME.id,
  holder_name: "Батболд Дорж",
  name: "Үндсэн данс",
  account_number: "100101234567",
  iban: "MN120001000100101234",
  currency: "MNT",
  balance: 1284305,
  balances: { ledger: 1284305, held: 0, available: 1284305 },
  status: "active",
  created_at: "2026-01-14T09:12:00Z",
};

const RECIPIENT = { iban: "MN980005000500987654", account_number: "500987654321", holder_name: "Д*** С***" };

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

async function stubWallet(page: Page) {
  const transfers: { key: string | null; body: unknown }[] = [];
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/v1/, "");
    if (path === "/auth/me") return json(route, ME);
    if (path === "/menus") return json(route, []);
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
    if (path === "/bank/me/resolve") return json(route, RECIPIENT);
    if (path === "/bank/me/transfers" && request.method() === "POST") {
      transfers.push({ key: request.headers()["idempotency-key"] ?? null, body: request.postDataJSON() });
      return json(
        route,
        {
          entry_id: "e-1",
          reference: "GW-0001",
          amount: 25000,
          fee: 100,
          from: { iban: ACCOUNT.iban, name: ACCOUNT.holder_name },
          to: { iban: RECIPIENT.iban, name: RECIPIENT.holder_name },
          description: "",
          balance_after: 1259205,
          created_at: "2026-10-22T05:00:00Z",
        },
        201,
      );
    }
    return json(route, { items: [], apps: [], tenants: [], notices: [] });
  });
  return transfers;
}

test("the wallet is drawn in the deployment's colour", async ({ page, baseURL }) => {
  await stubWallet(page);
  await page.goto(`http://localhost:${new URL(baseURL!).port}/module/bank`);

  await expect(page.getByText(/1\s284\s305₮/).first()).toBeVisible();
  const receive = page.getByRole("button", { name: "Хүлээн авах" });
  await expect(receive).toBeVisible();
  // #1869eb, the default brand colour, as the browser resolved it.
  await expect(receive).toHaveCSS("background-color", "rgb(24, 105, 235)");
});

test("a sheet opened over another pushes it back, and the transfer carries its key", async ({ page, baseURL }) => {
  const transfers = await stubWallet(page);
  await page.goto(`http://localhost:${new URL(baseURL!).port}/module/bank`);

  await page.getByRole("button", { name: "Илгээх" }).click();
  await page.getByLabel("Хүлээн авагч", { exact: true }).fill(RECIPIENT.iban);
  await page.getByRole("button", { name: "Шалгах" }).click();
  await expect(page.getByText(RECIPIENT.holder_name)).toBeVisible();
  await page.getByLabel("Дүн", { exact: true }).fill("25000");
  await page.getByRole("button", { name: "Үргэлжлүүлэх" }).click();

  const sheets = page.locator(".stacked-sheet");
  await expect(sheets).toHaveCount(2);
  await expect(sheets.first()).toHaveAttribute("data-behind", "1");
  await expect(sheets.last()).toHaveAttribute("data-behind", "0");
  // The one beneath has stepped back: a real transform, not just an attribute.
  await expect.poll(() => sheets.first().evaluate((el) => getComputedStyle(el).transform)).not.toBe("none");
  await expect(page.locator("[data-sheet-host]")).toHaveAttribute("data-receded", "true");

  await sheets.last().getByRole("button", { name: "Илгээх" }).click();
  await expect(page.getByText("GW-0001")).toBeVisible();
  expect(transfers).toHaveLength(1);
  expect(transfers[0].key).toMatch(/^.{8,128}$/);
  expect(transfers[0].body).toEqual({ from_account_id: "acc-1", to: RECIPIENT.iban, amount: 25000 });
});

test("with reduced motion the sheet beneath stays where it is", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await stubWallet(page);
  await page.goto(`http://localhost:${new URL(baseURL!).port}/module/bank`);

  await page.getByRole("button", { name: "Илгээх" }).click();
  await page.getByLabel("Хүлээн авагч", { exact: true }).fill(RECIPIENT.iban);
  await page.getByRole("button", { name: "Шалгах" }).click();
  await page.getByLabel("Дүн", { exact: true }).fill("25000");
  await page.getByRole("button", { name: "Үргэлжлүүлэх" }).click();

  const beneath = page.locator('.stacked-sheet[data-behind="1"]');
  await expect(beneath).toHaveCount(1);
  expect(await beneath.evaluate((el) => getComputedStyle(el).transform)).toBe("none");
  await context.close();
});
