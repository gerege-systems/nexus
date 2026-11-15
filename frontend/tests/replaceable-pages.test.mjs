// The pages a distribution may replace with its own design (docs/DISTRIBUTION.md,
// «Өөр загвартай хуудас»): its frontend/ is copied over the core's, so these
// files are an interface. A change to what they export breaks every
// distribution that replaced one; this test makes that a deliberate change.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "vitest";

const src = join(import.meta.dirname, "..", "src");
const read = (path) => readFileSync(join(src, path), "utf8");

// A sign-in page of a console app: the core hands it the sign-in form and the
// e-ID button (features/console/app-frame.tsx, Door), and it places them.
const DOORS = [
  "features/console/console-landing.tsx",
  "features/monitor/monitor-landing.tsx",
  "features/dwh/dwh-landing.tsx",
  "features/backups/backups-landing.tsx",
];

// eidOn (whether the console signs operators in with e-ID) is optional: a
// distribution's door that takes only { eid, form } still fits.
test("each console door is a default export taking { eid, form }", () => {
  for (const path of DOORS) {
    assert.match(read(path), /export default function \w+\(\{\s*eid,\s*form,?(\s*eidOn = false,?)?\s*\}/, path);
  }
  assert.match(
    read("features/console/app-frame.tsx"),
    /type Door = React\.ComponentType<\{ eid: React\.ReactNode; form: React\.ReactNode; eidOn\?: boolean \}>/,
  );
});

test("the landing page is a dynamic server page with a default export", () => {
  const page = read("app/page.tsx");
  assert.match(page, /export const dynamic = "force-dynamic"/);
  assert.match(page, /export default async function LandingPage\(/);
});

// «2 самбар» (/board): a distribution's dashboard in a frame of its own — the shell never wraps it.
// The shell steps aside for the board's own paths (/board, and what a distribution's board names in
// ownsPath): no workspace chrome, only the account (Focus's menu).
test("the shell steps aside for /board", () => {
  assert.match(
    read("shell/layout.tsx"),
    /if \(ownsPath\(pathname\)\)\s*return \(\s*<BoardAccount user=\{user\} onLogout=\{logout\}>\s*\{children\}\s*<\/BoardAccount>\s*\);/,
  );
  assert.match(
    read("features/board/board-shell.tsx"),
    /export function ownsPath\(pathname: string\): boolean \{\s*return \/\^\\\/board\(\\\/\|\$\)\/\.test\(pathname\);/,
  );
});
