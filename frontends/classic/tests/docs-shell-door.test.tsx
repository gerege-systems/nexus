/**
 * The docs front page draws its own bar, so the shell stands aside for it —
 * at /docs, and at "/" on the docs host, where proxy.ts serves /docs without
 * changing the address. Read as a page, "/" was drawn inside the shell.
 */
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const nav = vi.hoisted(() => ({ path: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.path, useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/shared/brand-context", () => ({ useBrand: () => ({ name: "Gerege Nexus", logoUrl: "/logo.svg" }) }));

import DocsShell from "@/features/docs/docs-shell";

afterEach(cleanup);

for (const path of ["/", "/docs", "/docs/en"]) {
  test(`${path}: the front page alone, no shell around it`, () => {
    nav.path = path;
    const { container } = render(
      <DocsShell nav={[]} repo="gerege-systems/nexus">
        <p>front page</p>
      </DocsShell>,
    );
    expect(screen.getByText("front page")).toBeTruthy();
    expect(container.firstElementChild?.tagName).toBe("P");
  });
}

test("a document is drawn inside the shell", () => {
  nav.path = "/docs/architecture";
  const { container } = render(
    <DocsShell nav={[]} repo="gerege-systems/nexus">
      <p>a page</p>
    </DocsShell>,
  );
  expect(container.firstElementChild?.tagName).not.toBe("P");
});
