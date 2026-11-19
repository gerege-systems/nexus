/**
 * The menu icon map (src/shell/icons.generated.ts): the common icons an app's
 * menu asks for draw themselves even when this tree never sees the Go menu
 * that names them, and the map stays bounded.
 */

import { expect, test } from "vitest";
import { render } from "@testing-library/react";
import { MenuIcon } from "@/shell/icons";
import { ICONS } from "@/shell/icons.generated";

// What an education distribution's menus asked for and got the fallback box:
// its Go menus are not read by the generator, so these come from the common set.
const fromADistributionsMenus = ["graduation-cap", "book-open", "calendar", "user", "user-plus", "calendar-clock"];

// Each entry is a static import into the signed-in shell's chunk. The ceiling
// is what keeps "add the icons apps use" from becoming "add every icon".
const CEILING = 150;

/** The markup MenuIcon draws for a name. */
function drawn(name: string): string {
  const { container, unmount } = render(<MenuIcon name={name} />);
  const html = container.innerHTML;
  unmount();
  return html;
}

test("the common icons a distribution's menu declares are drawn, not the fallback", () => {
  const fallback = drawn("no-such-icon-anywhere");
  expect(fallback).toContain("<svg");
  for (const name of fromADistributionsMenus) {
    expect(ICONS[name], name).toBeDefined();
    expect(drawn(name), name).not.toEqual(fallback);
  }
});

test("every entry of the map is a lucide icon, and the map is bounded", () => {
  const names = Object.keys(ICONS);
  expect(names.filter((name) => !ICONS[name])).toEqual([]);
  expect(names.length).toBeLessThanOrEqual(CEILING);
  expect([...names].sort()).toEqual(names);
});
