/**
 * The desktop app (UA `GeregeShell/desktop`) starts in the «Work» design
 * (theme `dashboard: "v3"`, drawn on v2's frame); a browser starts classic;
 * a stored choice wins over both.
 */
import { afterEach, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider, useDashboardDesign } from "@/shell/theme";

function Probe() {
  return <span data-testid="design">{useDashboardDesign()}</span>;
}

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.dashboard;
});

const as = (ua: string) => vi.spyOn(navigator, "userAgent", "get").mockReturnValue(ua);

test("the desktop line opens in Work", async () => {
  as("Mozilla/5.0 AppleWebKit/605.1.15 GeregeShell/desktop");
  render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>,
  );
  await waitFor(() => expect(screen.getByTestId("design").textContent).toBe("v3"));
  expect(document.documentElement.dataset.dashboard).toBe("v2");
});

test("a browser opens classic", async () => {
  as("Mozilla/5.0 AppleWebKit/605.1.15");
  render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>,
  );
  await waitFor(() => expect(screen.getByTestId("design").textContent).toBe("classic"));
  expect(document.documentElement.dataset.dashboard).toBeUndefined();
});

test("a stored choice wins on the desktop line too", async () => {
  as("Mozilla/5.0 GeregeShell/desktop");
  localStorage.setItem("gerege_theme", JSON.stringify({ dashboard: "v2" }));
  render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>,
  );
  await waitFor(() => expect(screen.getByTestId("design").textContent).toBe("v2"));
});
