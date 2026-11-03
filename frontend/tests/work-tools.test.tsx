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
    items: [{ id: "builtin:report", builtin: "report", name: "Тайлан", instructions: "Товч", enabled: false, by: "nexus" }],
  });
  api.workAPIKeys.mockResolvedValue({ items: [] });
});

test("a skill is switched on from its row", async () => {
  render(<WorkSkills />);
  await userEvent.click(await screen.findByRole("switch", { name: "Тайлан" }));
  expect(api.updateWorkSkill).toHaveBeenCalledWith("builtin:report", { enabled: true });
  await waitFor(() => expect(api.workSkills).toHaveBeenCalledTimes(2));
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
