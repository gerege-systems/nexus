import { expect, test } from "@playwright/test";

/**
 * The public site in a real browser: every page draws its one heading, and on
 * a 375px phone nothing scrolls sideways — what a redesign breaks without a
 * unit test noticing.
 *
 * Served on plain `localhost`, as line-home.spec.ts explains: the base URL is
 * the console's host, where the public site is not served.
 */
const PAGES = ["/", "/subsystems", "/identity", "/security", "/applications", "/console", "/architecture", "/developers", "/login"];

for (const path of PAGES) {
  test(`${path} draws one heading and fits a phone`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      baseURL: `http://localhost:${new URL(baseURL!).port}`,
      viewport: { width: 375, height: 800 },
    });
    const page = await context.newPage();
    // The sign-in form asks the API what it may offer; nobody is there.
    await page.route("**/api/v1/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    await page.goto(path);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await context.close();
  });
}
