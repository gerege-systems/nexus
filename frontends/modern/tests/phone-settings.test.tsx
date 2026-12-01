/**
 * A phone's «Тохиргоо» tab (shell/phone-settings), as iOS's Settings: the workspace's places as rows,
 * searched; under them the account — the workspace, the notifications with the unread count, signing out.
 */

import { expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({ getMyUnreadCount: vi.fn(async () => ({ unread: 3 })), updatePreferences: vi.fn() }));

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/navigation", () => ({ usePathname: () => "/account/services" }));
vi.mock("@/shell/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shell/api")>()),
  api,
}));

import { PhoneSettings } from "@/shell/phone-settings";

const account = (onSwitchWorkspace = vi.fn(), onLogout = vi.fn()) => ({
  user: { name: "Цэнддорж Эрдэнэбат", email: "a@example.test" },
  workspace: { name: "Демо ХХК", role: "Админ" },
  onSwitchWorkspace,
  onLogout,
});

test("«Тохиргоо» lists every place as a row, and the search narrows them", async () => {
  const user = userEvent.setup();
  render(
    <PhoneSettings
      groups={[
        {
          heading: "Хувь хүн",
          items: [
            { href: "/account/dashboard", label: "Самбар", icon: <i />, on: false },
            { href: "/account/services", label: "Үйлчилгээ", icon: <i />, on: true },
          ],
        },
        { heading: "Миний тохиргоо", items: [{ href: "/account/settings/storage", label: "Файлын сан", icon: <i />, on: false }] },
      ]}
      account={account()}
    />,
  );
  const hrefs = () => screen.getAllByRole("link").map((a) => a.getAttribute("href"));
  // The account's notifications row comes last, under the places.
  expect(hrefs()).toEqual(["/account/dashboard", "/account/services", "/account/settings/storage", "/account/messages/notifications"]);
  expect(screen.getByRole("link", { name: /Үйлчилгээ/ }).getAttribute("aria-current")).toBe("page");
  await user.type(screen.getByRole("searchbox"), "файл");
  expect(hrefs()).toEqual(["/account/settings/storage"]);
});

test("under the places, the account: the workspace, notifications with the count, and signing out", async () => {
  const user = userEvent.setup();
  const onSwitch = vi.fn();
  const onLogout = vi.fn();
  render(<PhoneSettings groups={[]} account={account(onSwitch, onLogout)} />);
  const bell = screen.getByRole("link", { name: /web.notifications.title/ });
  expect(bell.getAttribute("href")).toBe("/account/messages/notifications");
  await waitFor(() => expect(bell.textContent).toContain("3"));
  await user.click(screen.getByRole("button", { name: /Демо ХХК/ }));
  expect(onSwitch).toHaveBeenCalledOnce();
  await user.click(screen.getByRole("button", { name: "web.action.logout" }));
  expect(onLogout).toHaveBeenCalledOnce();
});

test("the language is a row of the group that holds «Харагдах байдал», wherever that group stands", () => {
  render(
    <PhoneSettings
      groups={[
        { heading: "Миний тохиргоо", items: [{ href: "/account/settings/appearance", label: "Харагдах байдал", icon: <i />, on: false }] },
        { heading: "Апп", items: [{ href: "/apps/x", label: "X", icon: <i />, on: false }] },
      ]}
      account={account()}
    />,
  );
  const language = screen.getByLabelText("base.field.language");
  const look = screen.getByRole("link", { name: "Харагдах байдал" });
  expect(language.closest("ul")).toBe(look.closest("ul"));
});
