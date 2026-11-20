import { expect, test } from "vitest";

import { ownsPath } from "@/portals/me/board/board-shell";

// The board draws /board and under it in a frame of its own; every other path is the shell's to frame.
test("the core's board owns /board and nothing else", () => {
  for (const p of ["/board", "/board/", "/board/org", "/board/settings/profile"]) expect(ownsPath(p)).toBe(true);
  for (const p of ["/", "/boards", "/account/messages", "/home", "/settings"]) expect(ownsPath(p)).toBe(false);
});
