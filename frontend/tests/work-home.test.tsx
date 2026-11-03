/**
 * /account/dashboard in the «Work» design (src/features/work, theme
 * `dashboard: "v3"`): a task box that hands the task to the assistant
 * (POST /ai/chat), what is waiting, ideas, and the task itself once it runs.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
const chatAI = vi.hoisted(() => vi.fn());
vi.mock("@/shell/api", () => ({ api: { chatAI } }));

import { WorkHome } from "@/features/work/work-home";
import type { PersonHomeData } from "@/features/home/use-person-home";

function data(over: Partial<PersonHomeData> = {}): PersonHomeData {
  return {
    profile: { name: "Эрдэнэбат", email: "e@example.test", identities: [] } as unknown as PersonHomeData["profile"],
    error: "",
    apps: [],
    dashboard: null,
    dashboardError: "",
    notifications: [],
    setProfile: vi.fn(),
    setNotifications: vi.fn(),
    load: vi.fn(),
    refresh: vi.fn(),
    ...over,
  };
}

beforeEach(() => {
  chatAI.mockReset();
});

test("greets by name and offers the task box and ideas", () => {
  render(<WorkHome home={data()} />);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("home.view.greeting");
  expect(screen.getByLabelText("home.work.task_label")).toBeTruthy();
  expect(screen.getByRole("button", { name: "home.work.idea.inbox" })).toBeTruthy();
});

test("a task goes to the assistant and the page becomes that task", async () => {
  chatAI.mockResolvedValue({ answer: "", reply: "Бэлэн боллоо", steps: [{ tool: "list_requests" }] });
  render(<WorkHome home={data()} />);
  await userEvent.type(screen.getByLabelText("home.work.task_label"), "Хүсэлтүүдийг нэгтгэ{Enter}");
  await waitFor(() => expect(screen.getByText("Бэлэн боллоо")).toBeTruthy());
  expect(chatAI).toHaveBeenCalledWith(expect.objectContaining({ prompt: "Хүсэлтүүдийг нэгтгэ", history: [] }));
  await userEvent.click(screen.getByRole("button", { name: /home.work.steps/ }));
  expect(screen.getByText("list_requests")).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "home.work.new" }));
  expect(screen.getByRole("button", { name: "home.work.idea.inbox" })).toBeTruthy();
});

test("a failure is shown as the assistant's answer, not a blank", async () => {
  chatAI.mockImplementation(async () => {
    throw new Error("Туслах түр ажиллахгүй байна");
  });
  render(<WorkHome home={data()} />);
  await userEvent.click(screen.getByRole("button", { name: "home.work.idea.brief" }));
  expect(await screen.findByText("Туслах түр ажиллахгүй байна")).toBeTruthy();
  expect(screen.getByText("home.work.failed")).toBeTruthy();
  expect(screen.queryByText("home.work.done")).toBeNull();
});

test("unread notifications are what is waiting", () => {
  const n = { id: "1", app: "x", kind: "k", title: "Гэрээ батлах", body: "", link: "/account/requests", created_at: "", read_at: null };
  render(<WorkHome home={data({ notifications: [n] })} />);
  expect(screen.getByText("Гэрээ батлах")).toBeTruthy();
  expect(screen.getByText("home.work.waiting {n=1}")).toBeTruthy();
});
