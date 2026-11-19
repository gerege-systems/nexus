/**
 * The deployment's pasted theme CSS (src/shell/brand-theme.ts) is written into
 * a <style> element: a closing style tag inside it would end the element and
 * turn the rest into markup. A paste that holds one is refused whole — cutting
 * the match out once left `<</style/style>` as `</style>`.
 */
import { expect, test, vi } from "vitest";

import { brandThemeFromEnv } from "@/shell/brand-theme";

const TOKENS = ":root { --accent: #1d3fbf; }\n.dark { --accent: #8aa2ff; }";
const SCRIPT = "<script>alert(1)</script>";
// Harmless: an opening tag in a comment, a child combinator, a slash that closes nothing.
const LOOKALIKES = ".a > .b { color: red; } /* <style> opens */ .c::after { content: '< b / style'; }";

// A fresh env object each time: only process.env itself is cached.
const applied = (pasted: string) => brandThemeFromEnv({ NODE_ENV: "test", BRAND_THEME_CSS: pasted }).css;

test.each([
  ["a closing tag", `${TOKENS}</style>${SCRIPT}`],
  ["a nested one, which a single cut would leave standing", `${TOKENS}<</style/style>${SCRIPT}`],
  ["one nested twice", `${TOKENS}<<</style/style/style>${SCRIPT}`],
  ["mixed case", `${TOKENS}</StYlE>${SCRIPT}`],
  ["upper case, nested", `${TOKENS}<</STYLE/style>${SCRIPT}`],
  ["whitespace inside the tag", `${TOKENS}< / style >${SCRIPT}`],
  ["a newline and a tab inside the tag", `${TOKENS}</\n\tstyle>${SCRIPT}`],
  ["nothing else at all", "</style"],
])("a theme with %s is refused whole", (_name, pasted) => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(applied(pasted)).toBe("");
  expect(warn).toHaveBeenCalledTimes(1);
});

test.each([
  ["a token block", TOKENS, TOKENS],
  ["a token block with space around it", `\n  ${TOKENS}\n`, TOKENS],
  ["what only looks like one", LOOKALIKES, LOOKALIKES],
  ["nothing", "", ""],
])("%s is applied as it is", (_name, pasted, kept) => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(applied(pasted)).toBe(kept);
  expect(warn).not.toHaveBeenCalled();
});
