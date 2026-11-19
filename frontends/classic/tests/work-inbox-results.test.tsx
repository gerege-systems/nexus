/**
 * Work's «Ирсэн хүсэлт» and «Үр дүн» (src/features/work/{inbox,results}.tsx).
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
vi.mock("@/shell/api", () => ({
  api: {
    getMyNotifications: vi.fn(async () => ({
      items: [
        {
          id: "1",
          app: "org",
          sender: "Demo Corporation",
          kind: "ask.join",
          title: "Байгууллагад нэгдэх",
          body: "Регистр таарч байна",
          link: "/join/1",
          created_at: "2026-11-03T08:00:00Z",
          read_at: null,
        },
        { id: "2", app: "x", kind: "news", title: "Мэдээ", body: "", link: "", created_at: "2026-11-03T08:00:00Z", read_at: null },
      ],
    })),
    markNotificationRead: vi.fn(async () => {}),
    workPages: vi.fn(async () => ({
      items: [
        {
          id: "p",
          task_id: "t",
          title: "Ангилал",
          kind: "table",
          visibility: "private",
          share_token: "",
          created_at: "",
          updated_at: "2026-11-03T08:00:00Z",
        },
      ],
    })),
    workTasks: vi.fn(async () => ({ items: [{ id: "t", title: "Хүсэлтүүдийг нэгтгэх" }] })),
  },
}));
vi.mock("@/features/received/api", () => ({ receivedApi: { list: vi.fn(async () => ({ items: [] })) } }));

import { WorkInbox } from "@/features/work/inbox";
import { WorkResults, tableToCSV } from "@/features/work/results";

test("only what asks something is a request; it opens where it is decided, or goes to the agent", async () => {
  render(<WorkInbox />);
  expect(await screen.findAllByText("Байгууллагад нэгдэх")).toHaveLength(2);
  expect(screen.queryByText("Мэдээ")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: /work.inbox.open/ }));
  expect(push).toHaveBeenCalledWith("/join/1");
  await userEvent.click(screen.getByRole("button", { name: "work.inbox.filter_all" }));
  await userEvent.click(screen.getByRole("button", { name: /work.inbox.delegate$/ }));
  expect(push.mock.calls.at(-1)![0]).toMatch(/^\/work\?ask=/);
});

test("a kept table is a result of its task, downloaded as CSV", async () => {
  render(<WorkResults />);
  expect(await screen.findByText("Ангилал")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Хүсэлтүүдийг нэгтгэх" }).getAttribute("href")).toBe("/work/t/t");
  expect(screen.getByText("CSV")).toBeTruthy();
  expect(tableToCSV('| Хүсэлт | Төрөл |\n|---|---|\n| 1 | "Нэгдэх" |')).toBe('"Хүсэлт","Төрөл"\n"1","""Нэгдэх"""');
});
