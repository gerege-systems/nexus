/**
 * The landing page's documentation link is the deployment's, or nothing.
 *
 * It used to fall back to the platform's own manual — a private repository —
 * so every deployment that had not written one sent its public visitors from
 * the front door to a login wall. Unset now means no link in the phone menu or
 * the footer; set, it is the deployment's address, in a new tab. The wide
 * header bar never carries it: it holds the page's own sections.
 */

import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
const brand = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("@/shared/brand-context", () => ({ useBrand: () => brand.value }));

import SiteFooter from "@/features/landing/site-footer";
import SiteHeader from "@/features/landing/site-header";
import { DEFAULT_BRAND } from "@/shared/brand";
import { brandFromEnv } from "@/shell/brand-env";

afterEach(cleanup);

const docs = () => screen.queryAllByRole("link", { name: /website\.menu\.docs/ });

test("unset, the deployment has no documentation address — not the platform's private one", () => {
  expect(brandFromEnv({} as NodeJS.ProcessEnv).docsUrl).toBe("");
  expect(DEFAULT_BRAND.docsUrl).toBe("");
  expect(brandFromEnv({ BRAND_DOCS_URL: "https://docs.example.test" } as unknown as NodeJS.ProcessEnv).docsUrl).toBe(
    "https://docs.example.test",
  );
});

test("without an address the header, its phone menu and the footer draw no docs link", () => {
  brand.value = { ...DEFAULT_BRAND, docsUrl: "" };
  render(
    <>
      <SiteHeader sections={["hero", "platform"]} />
      <SiteFooter sections={["hero", "platform"]} />
    </>,
  );
  fireEvent.click(screen.getByRole("button", { name: /website\.menu\.toggle/ }));
  expect(docs()).toHaveLength(0);
  // The rest of the menu is still there.
  expect(screen.getAllByRole("link", { name: /website\.menu\.platform/ }).length).toBeGreaterThan(0);
});

test("a deployment that names its manual gets it in the phone menu and the footer, opening in a new tab", () => {
  brand.value = { ...DEFAULT_BRAND, docsUrl: "https://docs.example.test" };
  render(
    <>
      <SiteHeader sections={["hero"]} />
      <SiteFooter sections={["hero"]} />
    </>,
  );
  expect(docs()).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: /website\.menu\.toggle/ }));
  const links = docs();
  expect(links).toHaveLength(2);
  for (const link of links) {
    expect(link.getAttribute("href")).toBe("https://docs.example.test");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  }
});

test("a deployment's home is a path on its own host, or the platform's defaults", () => {
  const home = (value?: string) =>
    brandFromEnv({ BRAND_HOME_PATH: value } as unknown as NodeJS.ProcessEnv).homeUrl;
  expect(home()).toBe("");
  expect(home(" /apps/frame/sso-clients ")).toBe("/apps/frame/sso-clients");
  expect(home("https://evil.example/")).toBe("");
  expect(home("//evil.example")).toBe("");
});
