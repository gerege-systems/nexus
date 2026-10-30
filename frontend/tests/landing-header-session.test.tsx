/**
 * The landing header's way in follows the session, not the cookie.
 *
 * A session that expired (idle, or past its twelve hours) leaves its cookie
 * behind, and a header that read the cookie offered "Open the platform" to a
 * visitor who was signed out. It asks the API now, as the hero does.
 */

import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
const access = vi.hoisted(() => ({ me: null as null | { id: string } }));
vi.mock("@/shell/access", () => ({ useAccess: () => access }));

import CallToAction from "@/features/landing/call-to-action";
import SiteHeader from "@/features/landing/site-header";

afterEach(cleanup);

test("a cookie with no session behind it still gets the eID sign-in", () => {
  access.me = null;
  render(
    <>
      <SiteHeader sections={["hero"]} signedIn />
      <CallToAction signedIn />
    </>,
  );
  expect(screen.queryByRole("link", { name: /website\.action\.open_platform/ })).toBeNull();
  expect(screen.getAllByRole("link", { name: /website\.home\.sign_in/ })).toHaveLength(2);
});

test("a live session gets the way into the platform", () => {
  access.me = { id: "u1" };
  render(
    <>
      <SiteHeader sections={["hero"]} signedIn />
      <CallToAction signedIn />
    </>,
  );
  expect(screen.getAllByRole("link", { name: /website\.action\.open_platform/ })).toHaveLength(2);
  expect(screen.queryByRole("link", { name: /website\.home\.sign_in/ })).toBeNull();
});
