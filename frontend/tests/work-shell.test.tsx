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
vi.mock("@/shell/api", () => ({ api: { listPersonApps: vi.fn(async () => [{ installed: true, enabled: true }]) } }));
vi.mock("@/shell/user-menu", () => ({ default: () => <span>user-menu</span> }));
vi.mock("@/shell/notification-bell", () => ({ default: () => <span>bell</span> }));
vi.mock("@/shell/tenant-choices", () => ({ useTenants: () => ({ tenants: [], switchTo: vi.fn() }) }));

import { WorkShell } from "@/shell/work-shell";

test("the frame's rows", async () => {
  render(
    <WorkShell user={{ name: "Эрдэнэбат" }} onLogout={vi.fn()} search={null} top={null}>
      <p>page</p>
    </WorkShell>,
  );
  const newTask = screen.getAllByRole("link", { name: /home.work.new/ })[0];
  expect(newTask.getAttribute("href")).toBe("/work");
  expect(newTask.getAttribute("aria-current")).toBe("page");
  expect(screen.getAllByRole("link", { name: /home.work.dashboard/ })[0].getAttribute("href")).toBe("/account/dashboard");
  expect(screen.getAllByRole("link", { name: /home.work.connections/ })[0].getAttribute("href")).toBe("/apps");
  expect(await screen.findByText("1")).toBeTruthy();
  expect(screen.getByText("page")).toBeTruthy();
});
