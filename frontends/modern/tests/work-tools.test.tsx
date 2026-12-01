import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

const api = vi.hoisted(() => ({
  workSkills: vi.fn(),
  updateWorkSkill: vi.fn(async () => ({})),
  addWorkSkill: vi.fn(async () => ({})),
  installWorkSkill: vi.fn(async () => {}),
  deleteWorkSkill: vi.fn(async () => {}),
  workAPIKeys: vi.fn(),
  makeWorkAPIKey: vi.fn(),
  revokeWorkAPIKey: vi.fn(async () => {}),
}));
vi.mock("@/shell/api", () => ({ api }));

import { WorkSkills } from "@/features/work/skills";
import { WorkAPIKeys } from "@/features/work/api-keys";

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockClear());
  api.workSkills.mockResolvedValue({
    items: [
      {
        id: "catalog:report",
        kind: "builtin",
        category: "nexus",
        name: "monthly-report",
        description: "Тайлан",
        instructions: "Товч",
        installed: true,
        enabled: false,
        installs: 0,
      },
      {
        id: "catalog:seo",
        kind: "market",
        category: "marketing",
        name: "seo",
        description: "SEO",
        instructions: "…",
        installed: false,
        enabled: false,
        installs: 3,
      },
    ],
  });
  api.workAPIKeys.mockResolvedValue({ items: [] });
});

test("a market skill is installed from its card", async () => {
  render(<WorkSkills />);
  await userEvent.click(await screen.findByRole("button", { name: "work.skills.install: seo" }));
  expect(api.installWorkSkill).toHaveBeenCalledWith("catalog:seo");
  await waitFor(() => expect(api.workSkills).toHaveBeenCalledTimes(2));
});

test("a built-in is switched on from its card", async () => {
  render(<WorkSkills />);
  await userEvent.click(await screen.findByRole("tab", { name: "work.skills.builtin" }));
  await userEvent.click(await screen.findByRole("switch", { name: "monthly-report" }));
  expect(api.updateWorkSkill).toHaveBeenCalledWith("catalog:report", { enabled: true });
});

test("a new API key is shown once", async () => {
  api.makeWorkAPIKey.mockResolvedValue({ id: "k1", name: "CRM", scope: "read", prefix: "nx_abcdefg", key: "nx_abcdefg_secret" });
  render(<WorkAPIKeys />);
  await userEvent.click(await screen.findByRole("button", { name: "work.keys.new" }));
  await userEvent.type(screen.getByLabelText("work.keys.name"), "CRM");
  await userEvent.click(screen.getAllByRole("button", { name: "work.keys.new" }).at(-1)!);
  expect(api.makeWorkAPIKey).toHaveBeenCalled();
  expect(await screen.findByText("nx_abcdefg_secret")).toBeTruthy();
});
