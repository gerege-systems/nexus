/**
 * The hero's call to action, which depends on who is looking.
 *
 * A visitor's hero button visits the platform: the link to /login. On a
 * deployment that signs people in itself, the header's and the closing band's
 * eID buttons open eID Mongolia's own dialog right here (the widget is mounted
 * in the hero without its button); until the widget has loaded they open the
 * sign-in card instead. A visitor on a federated
 * deployment gets a plain link to /login, never a card that would answer 403;
 * somebody signed in gets a way into the platform.
 */

import { expect, test, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
const access = vi.hoisted(() => ({ me: null as null | { id: string } }));
vi.mock("@/shell/access", () => ({ useAccess: () => access, resetAccess: () => {} }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
const eid = vi.hoisted(() => ({ open: null as null | (() => void) }));
vi.mock("@/features/auth/eid-widget", async () => {
  const { useEffect } = await import("react");
  function EIDWidgetMock({ hidden, onReady }: { hidden?: boolean; onReady?: (open: () => void) => void }) {
    useEffect(() => {
      if (eid.open) onReady?.(eid.open);
    }, [onReady]);
    return hidden ? null : <button type="button">auth.signin.eid</button>;
  }
  return { default: EIDWidgetMock };
});

import Hero from "@/features/landing/hero";
import { START_EVENT } from "@/shared/landing";
import { DEFAULT_LANDING_MEDIA } from "@/features/landing/landing-media";

test("the hero's button visits the platform: the link to /login", () => {
  access.me = null;
  render(<Hero localSignIn usernameLogin />);
  expect(screen.getByRole("link", { name: /website\.action\.visit_platform/ }).getAttribute("href")).toBe("/login");
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("the header's and the closing band's eID buttons open eID's own dialog once the widget is ready", () => {
  access.me = null;
  const open = vi.fn();
  eid.open = open;
  render(<Hero localSignIn usernameLogin />);
  let followed = true;
  act(() => {
    followed = window.dispatchEvent(new Event(START_EVENT, { cancelable: true }));
  });
  // Cancelled: the caller does not also follow its link.
  expect(followed).toBe(false);
  expect(open).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("dialog")).toBeNull();
  eid.open = null;
});

test("before the widget has loaded they open the card: eID, and the password when it is on", () => {
  access.me = null;
  render(<Hero localSignIn usernameLogin />);
  act(() => {
    window.dispatchEvent(new Event(START_EVENT, { cancelable: true }));
  });
  expect(screen.getByRole("dialog")).toBeTruthy();
  expect(screen.getByRole("button", { name: /auth\.signin\.eid/ })).toBeTruthy();
  expect(screen.getByLabelText(/auth\.field\.login/)).toBeTruthy();
  expect(screen.getByLabelText(/auth\.field\.password/)).toBeTruthy();
});

test("the header's Get started opens the same card, and is told so", () => {
  access.me = null;
  render(<Hero localSignIn usernameLogin={false} />);

  let followed = true;
  act(() => {
    followed = window.dispatchEvent(new Event(START_EVENT, { cancelable: true }));
  });

  // Cancelled: the caller does not also follow its link.
  expect(followed).toBe(false);
  expect(screen.getByRole("dialog")).toBeTruthy();
});

test("signed in: into the platform, no sign-in card, and the header's event is not taken", () => {
  access.me = { id: "u1" };
  render(<Hero localSignIn usernameLogin />);
  expect(screen.getByRole("link", { name: /website\.action\.open_platform/ }).getAttribute("href")).toBe("/apps");
  expect(screen.queryByRole("link", { name: /website\.action\.visit_platform/ })).toBeNull();
  expect(window.dispatchEvent(new Event(START_EVENT, { cancelable: true }))).toBe(true);
});

test("federated: a link to /login that opens nothing here", () => {
  access.me = null;
  render(<Hero localSignIn={false} usernameLogin />);
  const start = screen.getByRole("link", { name: /website\.action\.visit_platform/ });
  expect(start.getAttribute("href")).toBe("/login");
  expect(screen.queryByRole("button", { name: /auth\.signin\.eid/ })).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(window.dispatchEvent(new Event(START_EVENT, { cancelable: true }))).toBe(true);
});

test("the hero picture reserves its box and is the page's priority image", () => {
  access.me = null;
  const { container } = render(<Hero localSignIn usernameLogin image={DEFAULT_LANDING_MEDIA.hero} />);
  const img = container.querySelector(".lx-hero__visual img");
  expect(img?.getAttribute("width")).toBe(String(DEFAULT_LANDING_MEDIA.hero!.width));
  expect(img?.getAttribute("height")).toBe(String(DEFAULT_LANDING_MEDIA.hero!.height));
  expect(img?.getAttribute("loading")).toBe("eager");
  expect(img?.getAttribute("alt")).toBe("website.media.hero_alt");
  expect(container.querySelector('.lx-hero__visual source[type="image/avif"]')).not.toBeNull();
});
