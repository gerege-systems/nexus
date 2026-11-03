/**
 * «Work»'s own frame (src/shell/work-shell.tsx, /work): its rows lead to
 * screens that exist, «Шинэ ажил» is /work, and the workspace's dashboard is
 * one row away.
 */
import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/navigation", () => ({ usePathname: () => "/work", useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/shell/api", () => ({
  WORK_TASKS_CHANGED: "gerege:work-tasks-changed",
  api: {
    workConnectors: vi.fn(async () => ({ items: [{ installed: true }, { installed: false }] })),
    getMyNotifications: vi.fn(async () => ({
      items: [{ id: "n", app: "x", kind: "ask", title: "Нэгдэх", body: "", link: "", created_at: "", read_at: null }],
    })),
    workTasks: vi.fn(async () => ({
      items: [
        { id: "a", title: "Сарын тайлан", status: "done", pinned: true },
        { id: "b", title: "Хүсэлтүүдийг нэгтгэх", status: "running", pinned: false },
      ],
    })),
  },
}));
vi.mock("@/shell/work-user-menu", () => ({ WorkUserMenu: () => <span>user-menu</span> }));
vi.mock("@/shell/tenant-choices", () => ({ useTenants: () => ({ tenants: [], switchTo: vi.fn() }) }));

import { WorkShell } from "@/shell/work-shell";

test("the frame's rows", async () => {
  render(
    <WorkShell user={{ name: "Эрдэнэбат" }} onLogout={vi.fn()} top={null}>
      <p>page</p>
    </WorkShell>,
  );
  const newTask = screen.getAllByRole("link", { name: /home.work.new/ })[0];
  expect(newTask.getAttribute("href")).toBe("/work");
  expect(newTask.getAttribute("aria-current")).toBe("page");
  expect(screen.getAllByRole("link", { name: /home.work.dashboard/ })[0].getAttribute("href")).toBe("/account/dashboard");
  expect(screen.getAllByRole("link", { name: /home.work.connections/ })[0].getAttribute("href")).toBe("/work/connectors");
  expect(await screen.findAllByText("1")).toHaveLength(2); // one connector, one request waiting
  expect(screen.getByText("page")).toBeTruthy();
});

test("the person's tasks, pinned first", async () => {
  render(<WorkShell user={{ name: "Эрдэнэбат" }} onLogout={vi.fn()} top={null} />);
  const kept = await screen.findAllByRole("link", { name: "Сарын тайлан" });
  expect(kept[0].getAttribute("href")).toBe("/work/t/a");
  expect(screen.getAllByRole("region", { name: "home.work.pinned_tasks" }).length).toBeGreaterThan(0);
  expect(screen.getAllByRole("button", { name: "home.work.unpin: Сарын тайлан" }).length).toBeGreaterThan(0);
  // A running task says so beside its title.
  expect(screen.getAllByText("home.work.filter.status.running").length).toBeGreaterThan(0);
});
