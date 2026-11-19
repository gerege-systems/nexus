/**
 * «Work»'s own frame (src/shell/work-shell.tsx, /work): its rows lead to
 * screens that exist, «Шинэ ажил» is /work, and the workspace's dashboard is
 * one row away.
 */
import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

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
    workProjects: vi.fn(async () => ({ items: [{ id: "p1", name: "Тайлангууд", folder: null, created_at: "" }] })),
    workTasks: vi.fn(async () => ({
      items: [
        { id: "a", title: "Сарын тайлан", status: "done", pinned: true, project_id: "p1" },
        { id: "b", title: "Хүсэлтүүдийг нэгтгэх", status: "running", pinned: false },
      ],
    })),
  },
}));
vi.mock("@/shell/work-user-menu", () => ({ WorkUserMenu: () => <span>user-menu</span> }));
vi.mock("@/shell/theme", () => ({ useTheme: () => ({ canvas: "grey" }) }));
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

test("a project holds its tasks; the rest folds away; a new project is a dialog away", async () => {
  render(<WorkShell user={{ name: "Эрдэнэбат" }} onLogout={vi.fn()} top={null} />);
  const project = await screen.findAllByRole("link", { name: "Тайлангууд" });
  expect(project[0].getAttribute("href")).toBe("/work?project=p1");
  expect(screen.getAllByRole("link", { name: "Сарын тайлан" })[0].getAttribute("href")).toBe("/work/t/a");
  expect(screen.getAllByRole("region", { name: "home.work.chats" }).length).toBeGreaterThan(0);
  // «Ажил ба чат» folds away.
  await userEvent.click(screen.getAllByRole("button", { name: "home.work.chats" })[0]);
  expect(screen.queryAllByRole("link", { name: "Хүсэлтүүдийг нэгтгэх" })).toHaveLength(0);
  await userEvent.click(screen.getAllByRole("button", { name: "home.work.project.new_title" })[0]);
  expect(await screen.findByRole("dialog", { name: "home.work.project.new_title" })).toBeTruthy();
});

test("the sidebar's edge widens it, and the width is kept", async () => {
  localStorage.removeItem("gerege_work_sidebar_width");
  render(<WorkShell user={{ name: "Эрдэнэбат" }} onLogout={vi.fn()} top={null} />);
  const edge = screen.getByRole("separator", { name: "home.work.resize" });
  edge.focus();
  await userEvent.keyboard("{ArrowRight}");
  expect(edge.getAttribute("aria-valuenow")).toBe("296");
  expect(localStorage.getItem("gerege_work_sidebar_width")).toBe("296");
});

test("the desktop app is Work alone: no way back to the dashboard", async () => {
  Object.assign(window, { GeregeShell: { formFactor: "desktop", platform: "macos", version: "1" } });
  render(<WorkShell user={{ name: "Эрдэнэбат" }} onLogout={vi.fn()} top={null} />);
  await screen.findAllByRole("link", { name: /home.work.new/ });
  expect(screen.queryByRole("link", { name: "home.work.dashboard" })).toBeNull();
  delete (window as { GeregeShell?: unknown }).GeregeShell;
});
