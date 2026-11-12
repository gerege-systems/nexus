/**
 * The phone bar's account menu: who, two links, signing out — nothing else.
 *
 * On a phone the bar's right end used to be the bell. It is the account now,
 * a short menu: the person's name and address, «Мэдэгдэл» (with the unread
 * count the bell showed), «Тохиргоо» and «Гарах». «Профайл» left in 1.133.1:
 * it and «Тохиргоо» had become one screen.
 */

import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({ getMyUnreadCount: vi.fn(async () => ({ unread: 3 })) }));

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/navigation", () => ({ usePathname: () => "/account/settings" }));
vi.mock("@/shell/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shell/api")>()),
  api,
}));

import { PhoneAccountMenu } from "@/shell/phone-account-menu";

beforeEach(() => api.getMyUnreadCount.mockResolvedValue({ unread: 3 }));

test("the bell carries the unread count; the menu is the name, the workspace, settings and signing out", async () => {
  const onLogout = vi.fn();
  const user = userEvent.setup();
  render(
    <PhoneAccountMenu
      user={{ name: "Цэнддорж Эрдэнэбат", email: "a@example.test" }}
      workspace={{ name: "Демо ХХК", role: "Админ" }}
      settings="/account/settings"
      onLogout={onLogout}
    />,
  );

  const bell = await screen.findByRole("link", { name: /web.notifications/ });
  expect(bell.getAttribute("href")).toBe("/account/messages/notifications");
  await waitFor(() => expect(bell.textContent).toContain("3"));
  const trigger = screen.getByRole("button", { name: "Цэнддорж Эрдэнэбат" });
  expect(trigger.textContent).toContain("ЦЭ");

  await user.click(trigger);
  const menu = await screen.findByRole("menu");
  expect(within(menu).getByText("Цэнддорж Эрдэнэбат")).toBeTruthy();
  // The address heads the menu and stands under «Гарах», as the account it leaves.
  expect(within(menu).getAllByText("a@example.test")).toHaveLength(2);

  expect(within(menu).getByText("Демо ХХК")).toBeTruthy();
  const items = within(menu).getAllByRole("menuitem");
  const links = items.filter((item) => item.getAttribute("href"));
  expect(links.map((item) => item.getAttribute("href"))).toEqual(["/account/settings"]);

  await user.click(items.find((item) => item.getAttribute("aria-label") === "web.action.logout")!);
  expect(onLogout).toHaveBeenCalledOnce();
});

test("nothing unread: no count on the bell", async () => {
  api.getMyUnreadCount.mockResolvedValue({ unread: 0 });
  const user = userEvent.setup();
  render(
    <PhoneAccountMenu
      user={{ email: "only@example.test" }}
      workspace={{ name: "Гэр", role: "" }}
      settings="/settings/general"
      onLogout={() => {}}
    />,
  );
  const bell = await screen.findByRole("link", { name: /web.notifications/ });
  expect(bell.textContent).not.toMatch(/\d/);
  await user.click(screen.getByRole("button", { name: "only@example.test" }));
  const links = within(await screen.findByRole("menu"))
    .getAllByRole("menuitem")
    .filter((item) => item.getAttribute("href"));
  expect(links[0].getAttribute("href")).toBe("/settings/general");
});
