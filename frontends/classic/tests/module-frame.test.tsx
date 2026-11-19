/**
 * A compiled module's own page in the shell (src/shell/module-frame): the
 * frame only ever points under /r/, carries the context in its query, and is
 * told of a change of language or theme by a message to our own origin
 * rather than by a reload. docs/SHELL_CONTRACT.md, "Module pages".
 */

import { expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const theme = vi.hoisted(() => ({ resolvedMode: "light" as "light" | "dark" }));
vi.mock("@/shared/i18n", () => import("./helpers/i18n"));
vi.mock("@/shell/theme", () => ({ useTheme: () => theme }));
const search = vi.hoisted(() => ({ query: "" }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(search.query) }));

import ModuleFrame from "@/shell/module-frame";
import { contextMessage, framePagePath, frameSrc } from "@/shell/module-frame-context";

test("a frame path is a plain path under /r/, with the app root keeping its slash", () => {
  expect(framePagePath(["units"])).toBe("/r/units/");
  expect(framePagePath(["units", "list"])).toBe("/r/units/list");
  expect(framePagePath(["me", "units"])).toBe("/r/me/units/");
  expect(framePagePath(["cp", "units", "audit"])).toBe("/r/cp/units/audit");
  for (const bad of [
    [],
    ["me"],
    ["units", ".."],
    ["..", "api"],
    ["units", "a%2F..%2Fb"],
    ["units", "x?y"],
    ["https:", "", "evil.example"],
  ]) {
    expect(framePagePath(bad)).toBeNull();
  }
});

test("the address and the message carry the same context", () => {
  const context = { tenant: "t-1", lang: "mn", theme: "dark" as const };
  expect(frameSrc("/r/units/", context)).toBe("/r/units/?tenant=t-1&lang=mn&theme=dark");
  // The page's own query goes through, so a link can open a page at one item; the
  // shell's own parameters are the shell's: ws is dropped, the context wins.
  expect(frameSrc("/r/units/", context, new URLSearchParams("c=42&ws=w-1&tenant=evil"))).toBe(
    "/r/units/?c=42&tenant=t-1&lang=mn&theme=dark",
  );
  expect(contextMessage(context)).toEqual({ type: "nexus:context", tenant: "t-1", lang: "mn", theme: "dark" });
});

test("the frame is told the context on load and again on change, without a reload", () => {
  theme.resolvedMode = "light";
  const { rerender } = render(<ModuleFrame segments={["units", "list"]} tenant="t-1" />);
  const frame = screen.getByTitle("units / list") as HTMLIFrameElement;
  expect(frame.getAttribute("src")).toBe("/r/units/list?tenant=t-1&lang=mn&theme=light");

  const post = vi.spyOn(frame.contentWindow!, "postMessage");
  fireEvent.load(frame);
  expect(post).toHaveBeenLastCalledWith({ type: "nexus:context", tenant: "t-1", lang: "mn", theme: "light" }, location.origin);

  theme.resolvedMode = "dark";
  rerender(<ModuleFrame segments={["units", "list"]} tenant="t-1" />);
  expect(post).toHaveBeenLastCalledWith({ type: "nexus:context", tenant: "t-1", lang: "mn", theme: "dark" }, location.origin);
  expect(frame.getAttribute("src")).toBe("/r/units/list?tenant=t-1&lang=mn&theme=light");
});

test("a path that is not a plain page is not framed", () => {
  render(<ModuleFrame segments={["units", ".."]} tenant="t-1" />);
  expect(document.querySelector("iframe")).toBeNull();
  expect(screen.getByText("web.miniapp.not_found")).toBeTruthy();
});

test("the screen's query reaches the framed page", () => {
  theme.resolvedMode = "light";
  search.query = "c=42&ws=w-1";
  render(<ModuleFrame segments={["messenger"]} tenant="t-1" />);
  expect(screen.getByTitle("messenger").getAttribute("src")).toBe("/r/messenger/?c=42&tenant=t-1&lang=mn&theme=light");
  search.query = "";
});
