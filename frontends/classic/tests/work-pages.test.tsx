/**
 * Work's «Миний хуудсууд» (src/features/work/pages.tsx): a card per page,
 * «Засуулах» hands it to the agent, and an empty list still offers a new one.
 */
import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
const api = vi.hoisted(() => ({ workPages: vi.fn(), updateWorkPage: vi.fn(), deleteWorkPage: vi.fn() }));
vi.mock("@/shell/api", () => ({ api }));

import { WorkPages } from "@/features/work/pages";

test("a page's card hands it to the agent to revise", async () => {
  api.workPages.mockResolvedValue({
    items: [
      {
        id: "p",
        task_id: null,
        title: "Хүсэлтийн самбар",
        visibility: "private",
        share_token: "x",
        created_at: "",
        updated_at: new Date().toISOString(),
      },
    ],
  });
  render(<WorkPages />);
  expect(await screen.findAllByText("Хүсэлтийн самбар")).not.toHaveLength(0);
  await userEvent.click(screen.getByRole("button", { name: "work.pages.revise" }));
  expect(push.mock.calls.at(-1)![0]).toMatch(/^\/work\?ask=/);
});

test("with no page yet, a new one is still one click away", async () => {
  api.workPages.mockResolvedValue({ items: [] });
  render(<WorkPages />);
  expect(await screen.findByText("work.pages.none")).toBeTruthy();
  expect(screen.getAllByRole("button", { name: /work.pages.new/ })).toHaveLength(2);
});
