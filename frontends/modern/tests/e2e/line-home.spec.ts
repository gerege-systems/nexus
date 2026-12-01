import { expect, test, type Browser, type Page, type Route } from "@playwright/test";

/**
 * Төхөөрөмжийн шугамын нүүр, жинхэнэ хөтөч дээр.
 *
 * Энд шалгаж байгаа зүйлс нь бүгд jsdom-ийн хариулж ЧАДАХГҮЙ зүйлс:
 *
 *   1. Routing — шугам (UA эсвэл дэд домэйн) дээр `/` нь шугамын дэлгэц, хаяг
 *      `/` хэвээр (`proxy.ts` rewrite). Энэ нь ямар ч компонентоос асууж
 *      болдоггүй, routing-ийн баримт.
 *   2. Киоск хүнийг нуугдмал харуулах — бүтэн регистр, и-мэйл DOM-д ч байхгүй.
 *
 * API нь хуудсан дотор stub-даг (`page.route`) — энэ бол frontend-ийн тест.
 */

const PROFILE = {
  id: "6f1c2d84-3b91-4a7e-9c02-1d5a8e7b4f30",
  name: "Цэнддорж Эрдэнэбат",
  email: "person@example.test",
  created_at: "2026-01-14T09:12:00Z",
  is_admin: true,
  organisations: [{ id: "t1", name: "Гэрэгэ Системс", slug: "gerege-systems" }],
  home: { id: "h1", name: "Миний муж", slug: "person" },
  active_sessions: 3,
  identities: [
    {
      kind: "eid",
      provider: "e-ID Mongolia",
      subject: "111949212017",
      linked_at: "2026-01-14T09:12:00Z",
      last_seen_at: "2026-09-04T00:42:00Z",
      issuer: "https://eid.gov.mn",
    },
  ],
};

const ME = {
  id: PROFILE.id,
  tenant_id: "t1",
  tenant_name: "Гэрэгэ Системс",
  workspace_kind: "organisation",
  name: PROFILE.name,
  email: PROFILE.email,
  is_admin: true,
  permissions: ["apps.read", "access.manage"],
};

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

async function signedIn(page: Page) {
  await page.route("**/api/v1/profile", (route) => json(route, PROFILE));
  await page.route("**/api/v1/auth/me", (route) => json(route, ME));
}

/**
 * Native бүрхүүл шиг UA-тай хуудас — шугамыг тэр тэмдэгт хэлнэ (`src/shell/device-line.ts`).
 * Нийтийн гарал (`localhost`) дээр: `baseURL`-ийн admin host дээр native клиент ажилладаггүй.
 */
async function shellPage(browser: Browser, baseURL: string | undefined, line: string) {
  const context = await browser.newContext({
    baseURL: `http://localhost:${new URL(baseURL!).port}`,
    userAgent: `Mozilla/5.0 AppleWebKit/605.1.15 GeregeShell/${line}`,
  });
  return context.newPage();
}

test("/edge/<шугам> хаяг `/` руу очно", async ({ browser, baseURL }) => {
  const page = await shellPage(browser, baseURL, "kiosk");
  await signedIn(page);

  await page.goto("/edge/kiosk");

  await expect(page).toHaveURL(/\/$/);
});

test("киоск хүнийг нуугдмал харуулна", async ({ browser, baseURL }) => {
  const page = await shellPage(browser, baseURL, "kiosk");
  await signedIn(page);

  await page.goto("/");

  await expect(page.getByText("11••••••••17")).toBeVisible();
  const text = await page.locator("body").innerText();
  expect(text).not.toContain(PROFILE.identities[0].subject);
  expect(text).not.toContain(PROFILE.email);
});

test("хөтөч дэд домэйноор шугамаа авна, /login нээлттэй", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL: `http://kiosk.localhost:${new URL(baseURL!).port}` });
  const page = await context.newPage();
  await page.route("**/api/v1/auth/me", (route) => json(route, { error: "unauthorized" }, 401));

  await page.goto("/");
  await expect(page.getByText("Эхлэхийн тулд хүрнэ үү")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);

  await page.goto("/login");
  await expect(page).toHaveURL(/\/login$/);
});
