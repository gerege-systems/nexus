/**
 * Changing workspace from the header menu.
 *
 * In sections: the person's home (⌘1), the organisations (⌘2…), and the
 * organisations they asked to join, still waiting.
 */

import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const api = vi.hoisted(() => ({
  getTenants: vi.fn(),
  switchTenant: vi.fn(async () => ({ tenant_id: "t2", switched: true })),
  setActiveTenants: vi.fn(async () => ({ active: [] as string[] })),
  getMyRepresentations: vi.fn(async () => ({ representations: [] as unknown[] })),
  foundOrganisation: vi.fn(async () => ({ workspace_id: "t3", workspace_name: "Туршилт ХХК" })),
  getMyItems: vi.fn(async () => ({ items: [] as unknown[] })),
  // The new workspace's menu, read after the switch to land on its nearest row (shell/switch-landing).
  getMenus: vi.fn(async () => [{ path: "/organisation/dashboard" }, { path: "/account/partners" }]),
}));

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("@/shell/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shell/api")>()),
  api,
}));

import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@gerege-systems/ui";
import { TenantChoices, forgetTenants, useTenants } from "@/shell/tenant-choices";

const TENANTS = [
  { id: "t1", name: "Гэрэгэ Системс", slug: "gerege-systems", kind: "organisation" },
  { id: "t2", name: "Хоёрдугаар ХХК", slug: "second", kind: "organisation" },
];

/** The header's switcher, without the rest of the shell. */
function Switcher({ current }: { current: string }) {
  const { choices, asks, switching, failed, switchTo } = useTenants(true);
  return (
    <DropdownMenu open>
      <DropdownMenuTrigger>open</DropdownMenuTrigger>
      <DropdownMenuContent>
        <TenantChoices
          current={current}
          tenants={choices}
          asks={asks}
          switching={switching}
          failed={failed}
          onChoose={(id) => void switchTo(id)}
          onStay={() => {}}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

let navigation: { assign: ReturnType<typeof vi.fn>; reload: ReturnType<typeof vi.fn> };

beforeEach(() => {
  forgetTenants();
  navigation = { assign: vi.fn(), reload: vi.fn() };
  // jsdom cannot navigate; the switch ends in a full load, which is what is watched.
  vi.stubGlobal("location", { ...window.location, ...navigation });
});

test("choosing another organisation switches the session to it, then reloads into it", async () => {
  api.getTenants.mockResolvedValue({ current: "t1", tenants: TENANTS, active: ["t1"] });
  const person = userEvent.setup();
  render(<Switcher current="t1" />);

  await person.click(await screen.findByRole("menuitem", { name: /Хоёрдугаар ХХК/ }));

  await waitFor(() => expect(api.switchTenant).toHaveBeenCalledWith("t2"));
  expect(api.setActiveTenants).not.toHaveBeenCalled();
  await waitFor(() => expect(navigation.assign).toHaveBeenCalledWith("/organisation/dashboard"));
});

test("choosing the current organisation asks the server nothing", async () => {
  api.getTenants.mockResolvedValue({ current: "t1", tenants: TENANTS, active: ["t1"] });
  const person = userEvent.setup();
  render(<Switcher current="t1" />);

  await person.click(await screen.findByRole("menuitem", { name: /Гэрэгэ Системс/ }));

  expect(api.switchTenant).not.toHaveBeenCalled();
});

test("the home leads as «Миний гэр» (⌘1), the organisations follow, a pending ask is listed", async () => {
  api.getTenants.mockResolvedValue({
    current: "t1",
    tenants: [{ id: "h1", name: "Отгонбаяр Баярсайхан", slug: "home-abc", kind: "personal" }, ...TENANTS],
    active: ["t1"],
  });
  api.getMyItems.mockResolvedValueOnce({
    items: [
      { id: "i1", code: "join_request", status: "PENDING", provider: "Монгол Ачаа ХХК" },
      { id: "i2", code: "join_request", status: "ACCEPTED", provider: "Хуучин ХХК" },
    ],
  });
  render(<Switcher current="t1" />);

  const home = await screen.findByRole("menuitem", { name: /web\.label\.my_home/ });
  expect(home.textContent).not.toContain("Отгонбаяр");
  expect(home.textContent).toContain("⌘1");
  expect((await screen.findByRole("menuitem", { name: /Хоёрдугаар ХХК/ })).textContent).toContain("⌘3");
  expect(await screen.findByText("Монгол Ачаа ХХК")).toBeTruthy();
  expect(screen.queryByText("Хуучин ХХК")).toBeNull();
  expect(screen.queryByRole("menuitemcheckbox")).toBeNull();
});

test("⌘2… chooses an organisation while the menu is open", async () => {
  api.getTenants.mockResolvedValue({ current: "t1", tenants: TENANTS, active: ["t1"] });
  const person = userEvent.setup();
  render(<Switcher current="t1" />);
  await screen.findByRole("menuitem", { name: /Хоёрдугаар ХХК/ });

  await person.keyboard("{Meta>}3{/Meta}");

  await waitFor(() => expect(api.switchTenant).toHaveBeenCalledWith("t2"));
});

test("a refused switch says why and stays put", async () => {
  api.getTenants.mockResolvedValue({ current: "t1", tenants: TENANTS, active: ["t1"] });
  api.switchTenant.mockRejectedValueOnce(Object.assign(new Error("forbidden"), { status: 403 }));
  const person = userEvent.setup();
  render(<Switcher current="t1" />);

  await person.click(await screen.findByRole("menuitem", { name: /Хоёрдугаар ХХК/ }));

  // A title, then the reason itself.
  expect((await screen.findByRole("alert")).textContent).toContain("base.error.forbidden");
  expect(navigation.assign).not.toHaveBeenCalled();
});

test("an organisation e-ID lists but nobody registered is offered too; choosing it registers it, then goes in", async () => {
  api.getTenants.mockResolvedValue({ current: "t1", tenants: TENANTS, active: ["t1"] });
  api.getMyRepresentations.mockResolvedValueOnce({
    representations: [
      { register: "1234567", name: "Демо ХХК", can_found: false, registered: true },
      { register: "7654321", name: "Туршилт ХХК", can_found: true, registered: false },
    ],
  });
  const person = userEvent.setup();
  render(<Switcher current="t1" />);

  expect(screen.queryByRole("menuitem", { name: /Демо ХХК/ })).toBeNull();
  await person.click(await screen.findByRole("menuitem", { name: /Туршилт ХХК/ }));

  await waitFor(() => expect(api.foundOrganisation).toHaveBeenCalledWith("7654321", ""));
  await waitFor(() => expect(api.switchTenant).toHaveBeenCalledWith("t3"));
});
