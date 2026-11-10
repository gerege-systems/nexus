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

test("the face carries the unread count; the menu is the name, two links and signing out", async () => {
  const onLogout = vi.fn();
  const user = userEvent.setup();
  render(
    <PhoneAccountMenu user={{ name: "Цэнддорж Эрдэнэбат", email: "a@example.test" }} settings="/account/settings" onLogout={onLogout} />,
  );

  const trigger = await screen.findByRole("button", { name: /Цэнддорж Эрдэнэбат/ });
  await waitFor(() => expect(trigger.textContent).toContain("3"));
  expect(trigger.textContent).toContain("ЦЭ");

  await user.click(trigger);
  const menu = await screen.findByRole("menu");
  expect(within(menu).getByText("Цэнддорж Эрдэнэбат")).toBeTruthy();
  expect(within(menu).getByText("a@example.test")).toBeTruthy();

  const items = within(menu).getAllByRole("menuitem");
  expect(items.map((item) => item.getAttribute("href") ?? item.getAttribute("aria-label"))).toEqual([
    "/account/messages/notifications",
    "/account/settings",
    "web.action.logout",
  ]);
  expect(items[0].textContent).toContain("3");

  await user.click(items[2]);
  expect(onLogout).toHaveBeenCalledOnce();
});

test("nothing unread: no count on the face or the row", async () => {
  api.getMyUnreadCount.mockResolvedValue({ unread: 0 });
  const user = userEvent.setup();
  render(<PhoneAccountMenu user={{ email: "only@example.test" }} settings="/settings/general" onLogout={() => {}} />);
  const trigger = await screen.findByRole("button", { name: "only@example.test" });
  await user.click(trigger);
  const items = within(await screen.findByRole("menu")).getAllByRole("menuitem");
  expect(items[0].textContent).not.toMatch(/\d/);
  expect(items[1].getAttribute("href")).toBe("/settings/general");
});
