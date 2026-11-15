import { expect, test } from "vitest";

import { ownsPath } from "@/features/board/board-shell";

// The core's board draws /board and under it; every other path is the shell's (a distribution names more).
test("the core's board owns /board and nothing else", () => {
  for (const p of ["/board", "/board/", "/board/org", "/board/settings/profile"]) expect(ownsPath(p)).toBe(true);
  for (const p of ["/", "/boards", "/account/messages", "/home", "/settings"]) expect(ownsPath(p)).toBe(false);
});
