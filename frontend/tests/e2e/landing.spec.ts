import { expect, test, type Browser, type Page } from "@playwright/test";

/**
 * The public landing page in a real browser.
 *
 * What jsdom cannot answer, and what a redesign breaks without a single unit
 * test noticing:
 *
 *   1. The hero draws the platform, there is one h1, and the menu jumps
 *      within the page.
 *   2. "Get started" — the hero's and the header's — opens the sign-in card in
 *      place, and Escape gives the page back.
 *   3. Nothing is wider than a phone: the first screen a visitor sees on a
 *      375px screen must not scroll sideways.
 *   4. Somebody who asked for less motion gets a page that does not move.
 *   5. The deployment's mounted directory gives out pictures, never its
 *      configuration.
 *
 * Served on plain `localhost`, as line-home.spec.ts explains: the base URL is
 * the console's host, where the landing page is not served. No API runs and
 * the build has no brand, so this is the platform's own default page — the
 * one every deployment starts from.
 */

async function landing(browser: Browser, baseURL: string | undefined, options: Parameters<Browser["newContext"]>[0] = {}) {
  const context = await browser.newContext({ baseURL: `http://localhost:${new URL(baseURL!).port}`, ...options });
  const page = await context.newPage();
  // The sign-in card asks the API what it may offer; nobody is there.
  await page.route("**/api/v1/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
  return page;
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

test("the hero draws the platform, under the page's one heading", async ({ browser, baseURL }) => {
  const page = await landing(browser, baseURL, { viewport: { width: 1440, height: 900 } });
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // One h1 on the page: the hero's.
  await expect(page.locator("h1")).toHaveCount(1);

  // With no picture of its own (LANDING_MEDIA_FILE) the hero draws the
  // platform: one process, three planes, the kernel, the database.
  await expect(page.locator(".lx-planes")).toBeVisible();
  await expect(page.locator(".lx-planes__three > *")).toHaveCount(3);

  // The menu jumps within the page.
  await page
    .locator(".lx-nav__links")
    .getByRole("link", { name: /Консол|Console/ })
    .click();
  await expect(page).toHaveURL(/#operator$/);
  await expect(page.locator("#operator table")).toBeVisible();
  // And the questions answer in place, one open at a time.
  await expect(page.locator("#faq details[open]")).toHaveCount(1);
});

test("the hero visits the platform, the header's eID button opens eID in place", async ({ browser, baseURL }) => {
  const page = await landing(browser, baseURL, { viewport: { width: 1280, height: 800 } });
  await page.goto("/");

  await expect(page.locator(".lx-hero__cta").getByRole("link", { name: /Платформд зочлох|Visit the platform/ })).toHaveAttribute(
    "href",
    "/login",
  );
  await page.locator(".lx-nav__actions").getByRole("link", { name: /eID/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.locator(".lx-nav__actions").getByRole("link", { name: /Эхлэх|Get started/ })).toHaveCount(0);
});

test("a phone gets the whole page without sideways scrolling, and a working menu", async ({ browser, baseURL }) => {
  const page = await landing(browser, baseURL, { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  await page.goto("/");

  expect(await overflow(page)).toBeLessThanOrEqual(0);

  const toggle = page.locator(".lx-nav__toggle");
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(page.locator("#lx-mobile-menu")).toBeVisible();
  // The language is reachable on a phone too.
  await expect(page.locator("#lx-mobile-menu").getByRole("group")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#lx-mobile-menu")).toBeHidden();
});

test("asking for less motion stops the page moving", async ({ browser, baseURL }) => {
  const page = await landing(browser, baseURL, { reducedMotion: "reduce" });
  await page.goto("/");

  const animation = await page.locator(".lx-planes").evaluate((el) => getComputedStyle(el).animationName);
  expect(animation).toBe("none");
});

test("the landing pictures are served, and the brand directory gives out no configuration", async ({ browser, baseURL }) => {
  const page = await landing(browser, baseURL);

  const picture = await page.request.get("/landing/hero-640.avif");
  expect(picture.status()).toBe(200);
  expect(picture.headers()["content-type"]).toBe("image/avif");

  // No BRAND_DIR in this build: everything under /brand is a 404, and so is
  // configuration in any deployment that has one (tests/landing-media.test.ts).
  for (const path of ["/brand/copy.json", "/brand/landing/media.json", "/brand/../package.json"]) {
    const response = await page.request.get(path);
    expect(response.status(), path).toBe(404);
  }
});
