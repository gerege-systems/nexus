/**
 * «Work»'s account menu (src/shell/work-user-menu.tsx): the e-ID state on its
 * face, and the rows the design has that lead somewhere real.
 */
import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/shell/api", () => ({ api: { profileDashboard: vi.fn(async () => ({ eid_linked: true })) } }));
vi.mock("@/shell/theme", () => ({ useTheme: () => ({ mode: "light", updateTheme: vi.fn() }) }));
vi.mock("@/shell/tenant-choices", () => ({
  useTenants: () => ({ tenants: [{ id: "h", name: "Хувь хүн", slug: "h", kind: "personal" }], switchTo: vi.fn() }),
}));
vi.mock("@/shell/user-menu", () => ({ initialsOf: () => "ЭБ" }));

import { WorkUserMenu } from "@/shell/work-user-menu";

test("the menu names the e-ID and opens settings, usage and API keys", async () => {
  const onSettings = vi.fn();
  const onLogout = vi.fn();
  render(
    <WorkUserMenu user={{ name: "Эрдэнэбат", email: "e@example.test", tenant_id: "h" }} onLogout={onLogout} onSettings={onSettings} />,
  );
  expect(await screen.findByText("e-ID · work.menu.eid_verified")).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "work.menu.account" }));
  expect(screen.getByRole("menuitem", { name: /work.nav.usage/ }).getAttribute("href")).toBe("/work/usage");
  expect(screen.getByRole("menuitem", { name: /work.nav.api_keys/ }).getAttribute("href")).toBe("/work/api-keys");
  await userEvent.click(screen.getByRole("menuitem", { name: /work.nav.settings/ }));
  expect(onSettings).toHaveBeenCalled();
});
