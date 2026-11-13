/**
 * Work's «Холболт» (src/features/work/connectors.tsx): the market grouped by
 * kind; a public service connects at once, an OAuth one sends the person to
 * sign in, and the desktop's own wait for the app.
 */
import { beforeEach, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
const api = vi.hoisted(() => ({
  workConnectors: vi.fn(),
  connectWorkConnector: vi.fn(),
  addWorkConnector: vi.fn(),
  updateWorkConnector: vi.fn(),
  removeWorkConnector: vi.fn(),
}));
vi.mock("@/shell/api", () => ({ api }));
// Token Hub's row is the workspace's connectors' (features/integrations), tested there.
vi.mock("@/features/integrations/connections", () => ({ Connections: () => null, useMayConnect: () => false }));

import { WorkConnectors } from "@/features/work/connectors";

const item = (id: string, name: string, category: string, auth: string) => ({
  id: `catalog:${id}`,
  kind: "catalog",
  category,
  auth,
  name,
  description: name,
  installed: false,
  connected: false,
  enabled: false,
});

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset());
  api.workConnectors.mockResolvedValue({
    items: [
      item("browser", "Browser", "system", "desktop"),
      item("deepwiki", "DeepWiki", "knowledge", "none"),
      item("linear", "Linear", "project", "oauth"),
    ],
  });
});

test("a service connects from its card; the desktop's own wait for the app", async () => {
  api.connectWorkConnector.mockResolvedValue({ status: "connected" });
  render(<WorkConnectors />);
  expect(await screen.findByText("work.connectors.cat.system")).toBeTruthy();
  expect(screen.getByText("work.connectors.desktop")).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "work.connectors.connect: DeepWiki" }));
  expect(api.connectWorkConnector).toHaveBeenCalledWith("catalog:deepwiki", `${window.location.origin}/work/connectors/callback`);
});
