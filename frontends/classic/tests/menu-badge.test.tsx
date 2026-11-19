/**
 * An app's menu badge (src/shell/menu-badge): the shell reads each distinct
 * MenuDefinition.badge path on the live stream and shows its {count} — nothing at
 * zero, 99+ past 99.
 */

import { afterEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { CountBadge, useBadgeCounts } from "@/shell/menu-badge";
import { FakeEventSource, liveSay } from "./helpers/live";

const counts: Record<string, number> = { "/api/v1/a/unread": 5, "/api/v1/b/unread": 120, "/api/v1/c/unread": 0 };
const fetch = vi.fn(async (url: string) => Response.json({ count: counts[url] }));

afterEach(() => {
  vi.unstubAllGlobals();
  fetch.mockClear();
});

function Rows({ badges }: { badges: string[] }) {
  const got = useBadgeCounts(badges);
  return (
    <ul>
      {badges.map((badge, i) => (
        <li key={i} data-testid={`row-${i}`}>
          <CountBadge count={got[badge]} />
        </li>
      ))}
    </ul>
  );
}

test("a row shows its count, 99+ past 99, and nothing at zero", async () => {
  vi.stubGlobal("fetch", fetch);
  render(<Rows badges={["/api/v1/a/unread", "/api/v1/b/unread", "/api/v1/c/unread"]} />);
  await waitFor(() => expect(screen.getByTestId("row-0").textContent).toBe("5"));
  await waitFor(() => expect(screen.getByTestId("row-1").textContent).toBe("99+"));
  expect(screen.getByTestId("row-2").textContent).toBe("");
});

test("two rows naming one badge fetch it once", async () => {
  vi.stubGlobal("fetch", fetch);
  render(<Rows badges={["/api/v1/a/unread", "/api/v1/a/unread"]} />);
  await waitFor(() => expect(screen.getByTestId("row-1").textContent).toBe("5"));
  expect(screen.getByTestId("row-0").textContent).toBe("5");
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("a badge that is not an /api/ path is never fetched", async () => {
  vi.stubGlobal("fetch", fetch);
  render(<Rows badges={["https://evil.example/x", "/api/v1/a/unread"]} />);
  await waitFor(() => expect(screen.getByTestId("row-1").textContent).toBe("5"));
  expect(fetch).toHaveBeenCalledTimes(1);
});

test("the count refreshes when the tab becomes visible", async () => {
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("EventSource", FakeEventSource);
  render(<Rows badges={["/api/v1/a/unread"]} />);
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  document.dispatchEvent(new Event("visibilitychange"));
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
});

test("the count refreshes when the live stream says something changed", async () => {
  vi.stubGlobal("fetch", fetch);
  vi.stubGlobal("EventSource", FakeEventSource);
  render(<Rows badges={["/api/v1/a/unread"]} />);
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  liveSay("notifications");
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
});
