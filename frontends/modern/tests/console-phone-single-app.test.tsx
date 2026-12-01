/**
 * The developer site (one app, developer.*) on a phone.
 *
 * ConsolePhone's places along the bottom were the console's own screens
 * (/cp/operators, …) filtered to the ones the rail has: the developer site has
 * none, so its phone had no tabs. And its front page is "/" on its own host,
 * which the frame took for a screen below one and drew a back button over.
 */
import { expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

import { I18nProvider } from "@/shared/i18n";
import { ConsolePhone } from "@/portals/admin/console/console-phone";
import type { ConsoleApp } from "@/portals/admin/console/console";

Element.prototype.scrollTo = () => {}; // jsdom has none

const RAIL: ConsoleApp[] = [
  {
    id: "developer",
    label: "Developer",
    icon: <i />,
    sections: [
      { id: "start", items: [{ href: "/dev", exact: true, label: "Overview", icon: <i /> }] },
      {
        id: "integrate",
        items: [
          { href: "/dev/apps", exact: true, label: "Apps", icon: <i /> },
          { href: "/dev/apps/keys", label: "Keys", icon: <i /> },
        ],
      },
      { id: "account", items: [{ href: "/dev/workspace", label: "Workspace", icon: <i /> }] },
      { id: "reference", items: [{ href: "/dev/docs", label: "Docs", icon: <i /> }] },
    ],
  },
];

test("a one-app console has places along the bottom, and its front page no back button", () => {
  render(
    <I18nProvider>
      <ConsolePhone
        rail={RAIL}
        text={(_, key) => key}
        settingsId="settings"
        operator={{ name: "Dev", email: "dev@example.mn" }}
        role="auditor"
        onLogout={() => {}}
        inbox="/dev/inbox"
      >
        <h1>Hello, Dev</h1>
      </ConsolePhone>
    </I18nProvider>,
  );
  const hrefs = [...document.querySelectorAll("a")].map((a) => a.getAttribute("href"));
  for (const href of ["/dev", "/dev/apps", "/dev/workspace", "/dev/docs"]) expect(hrefs).toContain(href);
  expect(document.querySelector('a[href="/dev"][aria-current="page"]')).not.toBeNull();
  // No bar over the front page: no back button over it.
  expect(document.querySelector("header")).toBeNull();
  // The bell, in the «Цэс» tab's drawer, goes to the site's own inbox, not the console's /cp/inbox (not served on developer.*).
  fireEvent.click(screen.getByRole("button", { name: "Цэс нээх" }));
  const inMenu = [...document.querySelectorAll("a")].map((a) => a.getAttribute("href"));
  expect(inMenu).toContain("/dev/inbox");
  expect(inMenu).not.toContain("/cp/inbox");
});
