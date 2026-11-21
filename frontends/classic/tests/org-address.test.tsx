/**
 * An /org/<id>/… address against the organisation the session stands in (portals/org/organisation/org-address,
 * docs/PORTALS.md step 7): its own — the screen; none — the session's id put in; another — an offer to move,
 * never a move on its own, and a refusal that does not say whether the organisation exists.
 */

import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const HERE = "aaaaaaaa-0000-4000-8000-000000000001";
const OTHER = "bbbbbbbb-0000-4000-8000-000000000002";

const nav = vi.hoisted(() => ({ pathname: "", replace: vi.fn() }));
const session = vi.hoisted(() => ({ kind: "organisation", failed: "" }));
const switchTo = vi.hoisted(() => vi.fn());

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname, useRouter: () => ({ replace: nav.replace }) }));
vi.mock("@/shell/access", () => ({
  useAccess: () => ({ ready: true, me: { tenant_id: HERE, workspace_kind: session.kind } }),
}));
vi.mock("@/shell/tenant-choices", () => ({
  useTenants: () => ({ tenants: [{ id: HERE }, { id: OTHER }], switching: false, failed: session.failed, switchTo }),
}));

import { OrgAddress } from "@/portals/org/organisation/org-address";

const page = <p>the screen</p>;

test("the session's own organisation: the screen", () => {
  nav.pathname = `/org/${HERE}/settings/access`;
  render(<OrgAddress org={HERE}>{page}</OrgAddress>);
  expect(screen.getByText("the screen")).toBeTruthy();
});

test("no organisation named: the session's id goes in, the rest of the address kept", () => {
  nav.pathname = "/org/_/settings/access";
  nav.replace.mockClear();
  render(<OrgAddress org="_">{page}</OrgAddress>);
  expect(nav.replace).toHaveBeenCalledWith("/org/aaaaaaaa/settings/access");
  expect(screen.queryByText("the screen")).toBeNull();
});

test("another organisation: an offer to move there, and no move until it is taken", async () => {
  const user = userEvent.setup();
  nav.pathname = "/org/bbbbbbbb/dashboard";
  switchTo.mockClear();
  render(<OrgAddress org="bbbbbbbb">{page}</OrgAddress>);
  expect(screen.queryByText("the screen")).toBeNull();
  expect(switchTo).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: /web.org_link.switch/ }));
  expect(switchTo).toHaveBeenCalledWith(OTHER, true);
  expect(screen.getByRole("link", { name: "web.org_link.stay" }).getAttribute("href")).toBe("/dashboard");
});

test("the address's short id is the session's own organisation", () => {
  nav.pathname = "/org/aaaaaaaa/settings/access";
  render(<OrgAddress org="aaaaaaaa">{page}</OrgAddress>);
  expect(screen.getByText("the screen")).toBeTruthy();
});

test("a short id that is none of the person's organisations: refused, nothing to move to", () => {
  nav.pathname = "/org/cccccccc/dashboard";
  render(<OrgAddress org="cccccccc">{page}</OrgAddress>);
  expect(screen.getByRole("alert").textContent).toBe("web.org_link.denied");
  expect((screen.getByRole("button", { name: /web.org_link.switch/ }) as HTMLButtonElement).disabled).toBe(true);
});

test("a refused move says the same for an organisation that is not yours and one that is not there", () => {
  nav.pathname = `/org/${OTHER}/dashboard`;
  session.failed = "no membership in that tenant";
  render(<OrgAddress org={OTHER}>{page}</OrgAddress>);
  expect(screen.getByRole("alert").textContent).toBe("web.org_link.denied");
  session.failed = "";
});

test("from home, an organisation's address is an offer too", () => {
  nav.pathname = `/org/${HERE}/dashboard`;
  session.kind = "personal";
  render(<OrgAddress org={HERE}>{page}</OrgAddress>);
  expect(screen.queryByText("the screen")).toBeNull();
  expect(screen.getByRole("button", { name: /web.org_link.switch/ })).toBeTruthy();
  session.kind = "organisation";
});
