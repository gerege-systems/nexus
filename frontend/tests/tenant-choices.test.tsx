/**
 * Changing workspace from the header menu.
 *
 * Two different acts share one menu: moving to another organisation (new rows
 * are written there) and reading another one alongside the current one. They
 * call two different endpoints, and the second must always keep the current
 * workspace in the set — a session reading across nothing is not a session.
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
  const { choices, activeIDs, switching, failed, switchTo, toggleActive } = useTenants(true);
  return (
    <DropdownMenu open>
      <DropdownMenuTrigger>open</DropdownMenuTrigger>
      <DropdownMenuContent>
        <TenantChoices
          current={current}
          tenants={choices}
          activeIDs={activeIDs}
          switching={switching}
          failed={failed}
          onChoose={(id) => void switchTo(id)}
          onStay={() => {}}
          onToggleActive={(id) => void toggleActive(id, current)}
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
  await waitFor(() => expect(navigation.assign).toHaveBeenCalledWith("/account/requests"));
});

test("choosing the current organisation asks the server nothing", async () => {
  api.getTenants.mockResolvedValue({ current: "t1", tenants: TENANTS, active: ["t1"] });
  const person = userEvent.setup();
  render(<Switcher current="t1" />);

  await person.click(await screen.findByRole("menuitem", { name: /Гэрэгэ Системс/ }));

  expect(api.switchTenant).not.toHaveBeenCalled();
});

test("ticking read-alongside adds the organisation and keeps the current one", async () => {
  api.getTenants.mockResolvedValue({ current: "t1", tenants: TENANTS, active: ["t1"] });
  const person = userEvent.setup();
  render(<Switcher current="t1" />);

  const box = await screen.findByRole("menuitemcheckbox", { name: /Хоёрдугаар ХХК/ });
  expect(box.getAttribute("aria-checked")).toBe("false");
  await person.click(box);

  await waitFor(() => expect(api.setActiveTenants).toHaveBeenCalledWith(["t1", "t2"]));
  expect(api.switchTenant).not.toHaveBeenCalled();
  await waitFor(() => expect(navigation.reload).toHaveBeenCalled());
});

test("unticking read-alongside drops that organisation, never the current one", async () => {
  api.getTenants.mockResolvedValue({ current: "t1", tenants: TENANTS, active: ["t1", "t2"] });
  const person = userEvent.setup();
  render(<Switcher current="t1" />);

  const box = await screen.findByRole("menuitemcheckbox", { name: /Хоёрдугаар ХХК/ });
  await waitFor(() => expect(box.getAttribute("aria-checked")).toBe("true"));
  await person.click(box);

  await waitFor(() => expect(api.setActiveTenants).toHaveBeenCalledWith(["t1"]));
});

test("the home is called «Хувийн гэр», not the person's own name", async () => {
  api.getTenants.mockResolvedValue({
    current: "h1",
    tenants: [{ id: "h1", name: "Отгонбаяр Баярсайхан", slug: "home-abc", kind: "personal" }, ...TENANTS],
    active: ["h1"],
  });
  render(<Switcher current="h1" />);

  const home = await screen.findByRole("menuitem", { name: /web\.label\.my_home/ });
  expect(home.textContent).not.toContain("Отгонбаяр Баярсайхан");
  expect(home.textContent).not.toContain("home-abc");
  // An organisation still shows its name and its slug.
  expect((await screen.findByRole("menuitem", { name: /Хоёрдугаар ХХК/ })).textContent).toContain("second");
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

test("an organisation eID lists but nobody registered is offered too; choosing it registers it, then goes in", async () => {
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
