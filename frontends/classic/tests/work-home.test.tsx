/**
 * «Work» (/work, src/features/work): a task box that hands the task to the
 * assistant (POST /ai/chat), what is waiting, ideas, and the task itself once
 * it runs — each turn kept (/me/tasks), and a kept task reopened by its id.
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
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn() }) }));
const chatAI = vi.hoisted(() => vi.fn());
const tasks = vi.hoisted(() => ({
  startWorkTask: vi.fn(async (prompt: string) => ({ id: "t1", title: prompt })),
  keepWorkTurn: vi.fn(async () => ({})),
  workTask: vi.fn(),
  workSkills: vi.fn(async () => ({
    items: [{ id: "s1", name: "Тайлан", instructions: "Товч тайлан бич.", enabled: true, by: "nexus" }],
  })),
  keepWorkPage: vi.fn(async () => ({ id: "p1", visibility: "private", share_token: "tok" })),
  updateWorkPage: vi.fn(async () => ({ id: "p1", visibility: "link", share_token: "tok" })),
  workPage: vi.fn(),
}));
vi.mock("@/shell/api", () => ({ api: { chatAI, ...tasks } }));

import { WorkHome } from "@/features/work/work-home";
import type { PersonHomeData } from "@/portals/me/home/use-person-home";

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
  tasks.startWorkTask.mockClear();
  tasks.keepWorkTurn.mockClear();
  tasks.workTask.mockReset();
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

test("a failure with a known reason is worded for the person", async () => {
  chatAI.mockImplementation(async () => {
    throw Object.assign(new Error("Туслахын AI-ийн үлдэгдэл хүрэлцэхгүй байна."), { status: 502, code: "ai_balance" });
  });
  render(<WorkHome home={data()} />);
  await userEvent.click(screen.getByRole("button", { name: "home.work.idea.brief" }));
  expect(await screen.findByText("ai.error.balance")).toBeTruthy();
});

test("unread notifications are what is waiting", () => {
  const n = {
    id: "1",
    app: "x",
    kind: "k",
    title: "Гэрээ батлах",
    body: "",
    link: "/account/messages?f=requests",
    created_at: "",
    read_at: null,
  };
  render(<WorkHome home={data({ notifications: [n] })} />);
  expect(screen.getByText("Гэрээ батлах")).toBeTruthy();
  expect(screen.getByText("home.work.waiting {n=1}")).toBeTruthy();
});

test("the first turn starts a task, the answer is kept beside it", async () => {
  chatAI.mockResolvedValue({ answer: "", reply: "Бэлэн боллоо", steps: [{ tool: "list_requests" }] });
  render(<WorkHome home={data()} />);
  await userEvent.type(screen.getByLabelText("home.work.task_label"), "Хүсэлтүүдийг нэгтгэ{Enter}");
  await screen.findByText("Бэлэн боллоо");
  expect(tasks.startWorkTask).toHaveBeenCalledWith("Хүсэлтүүдийг нэгтгэ", undefined);
  await waitFor(() =>
    expect(tasks.keepWorkTurn).toHaveBeenCalledWith("t1", {
      role: "model",
      text: "Бэлэн боллоо",
      tools: ["list_requests"],
      degraded: false,
    }),
  );
  expect(window.location.pathname).toBe("/work/t/t1");
});

test("a kept task opens with its conversation, and an unanswered one can be asked again", async () => {
  tasks.workTask.mockResolvedValue({
    id: "t9",
    turns: [{ role: "user", text: "Тайлан бэлд", tools: [], degraded: false }],
  });
  chatAI.mockResolvedValue({ answer: "", reply: "Тайлан бэлэн" });
  render(<WorkHome home={data()} taskId="t9" />);
  expect(await screen.findByText("Тайлан бэлд", { selector: "li" })).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "home.work.retry" }));
  expect(await screen.findByText("Тайлан бэлэн")).toBeTruthy();
  expect(chatAI).toHaveBeenCalledWith(expect.objectContaining({ prompt: "Тайлан бэлд", history: [] }));
  expect(tasks.startWorkTask).not.toHaveBeenCalled();
});

test("a change on a connected service waits for the person's yes, and their no changes nothing", async () => {
  const call = { id: "c1", connector: "Mail", tool: "c_mail__send", args: { to: "boss@example.test" }, expires_at: "" };
  chatAI.mockResolvedValueOnce({ answer: "", reply: "Зөвшөөрөл хүлээж байна", confirm: call });
  chatAI.mockResolvedValueOnce({ answer: "", reply: "Илгээлээ" });
  render(<WorkHome home={data()} />);
  await userEvent.type(screen.getByLabelText("home.work.task_label"), "Даргад мэйл илгээ{Enter}");
  const card = await screen.findByRole("group", { name: "work.confirm.title" });
  expect(card.textContent).toContain("boss@example.test");
  expect(chatAI).toHaveBeenCalledTimes(1);

  await userEvent.click(screen.getByRole("button", { name: "work.confirm.run" }));
  expect(await screen.findByText("Илгээлээ")).toBeTruthy();
  expect(chatAI).toHaveBeenLastCalledWith(expect.objectContaining({ confirm: call }));
  expect(screen.queryByRole("group", { name: "work.confirm.title" })).toBeNull();

  chatAI.mockResolvedValueOnce({ answer: "", reply: "Дахин хүлээж байна", confirm: { ...call, id: "c2" } });
  await userEvent.type(screen.getByLabelText("home.work.task_label"), "Дахиад{Enter}");
  await userEvent.click(await screen.findByRole("button", { name: "work.confirm.cancel" }));
  expect(await screen.findByText("work.confirm.cancelled")).toBeTruthy();
  expect(chatAI).toHaveBeenCalledTimes(3);
});

test("a task that is not there says so", async () => {
  tasks.workTask.mockRejectedValue(new Error("not found"));
  render(<WorkHome home={data()} taskId="gone" />);
  expect(await screen.findByText("home.work.missing")).toBeTruthy();
});

test("«/» offers the skills, and the one picked goes before the words", async () => {
  chatAI.mockResolvedValue({ answer: "", reply: "Бэлэн" });
  render(<WorkHome home={data()} />);
  const box = screen.getByLabelText("home.work.task_label");
  await userEvent.type(box, "/Тай");
  await userEvent.click(await screen.findByRole("option", { name: /Тайлан/ }));
  await userEvent.type(box, "7 хоногийн{Enter}");
  await screen.findByText("Бэлэн");
  expect(tasks.startWorkTask).toHaveBeenCalledWith("/Тайлан 7 хоногийн", undefined);
  expect(chatAI).toHaveBeenCalledWith(expect.objectContaining({ prompt: "Товч тайлан бич.\n\n7 хоногийн" }));
});

test("an answer can be kept as a page", async () => {
  chatAI.mockResolvedValue({ answer: "", reply: "Бэлэн боллоо" });
  render(<WorkHome home={data()} />);
  await userEvent.type(screen.getByLabelText("home.work.task_label"), "Хураангуй{Enter}");
  await userEvent.click(await screen.findByRole("button", { name: "work.pages.keep" }));
  expect(tasks.keepWorkPage).toHaveBeenCalledWith({ title: "Хураангуй", body: "Бэлэн боллоо", task_id: "t1" });
  expect(await screen.findByText("work.pages.kept")).toBeTruthy();
});

test("an answer opens in the panel beside the conversation, and is shared from there", async () => {
  const writeText = vi.fn(async () => {});
  Object.assign(navigator, { clipboard: { writeText } });
  chatAI.mockResolvedValue({ answer: "", reply: "## Тойм\n\nБэлэн боллоо" });
  render(<WorkHome home={data()} />);
  await userEvent.type(screen.getByLabelText("home.work.task_label"), "Тойм{Enter}");
  await userEvent.click(await screen.findByRole("button", { name: "work.canvas.open" }));
  const panel = screen.getByRole("complementary", { name: "Тойм" });
  expect(panel.textContent).toContain("Бэлэн боллоо");
  await userEvent.click(screen.getByRole("button", { name: "work.canvas.share" }));
  expect(tasks.updateWorkPage).toHaveBeenCalledWith("p1", { visibility: "link" });
  expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/p/tok`);
  await userEvent.click(screen.getByRole("button", { name: "work.settings.close" }));
  expect(screen.queryByRole("complementary", { name: "Тойм" })).toBeNull();
});
