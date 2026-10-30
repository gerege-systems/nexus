import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "vitest";

import { kebab, planMoves, rewriteSpecifiers } from "../scripts/move-files.mjs";

// A small tree: files exist only for planMoves; rewriteSpecifiers is told
// which files existed before the move.
function tree(files) {
  const root = mkdtempSync(join(tmpdir(), "move-files-"));
  for (const file of files) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), "");
  }
  return root;
}

const before = { "@/": "" };
const after = { "@/": "src/" };

function rewrite(source, fileFrom, moves, files, aliases = { before, after }) {
  const fileTo = moves.find((m) => m.from === fileFrom)?.to ?? fileFrom;
  return rewriteSpecifiers(source, fileFrom, fileTo, moves, {
    oldFiles: new Set(files),
    aliasBefore: aliases.before,
    aliasAfter: aliases.after,
  });
}

test("names become kebab-case", () => {
  assert.equal(kebab("PersonHomeV2.tsx"), "person-home-v2.tsx");
  assert.equal(kebab("EIDLogin.tsx"), "eid-login.tsx");
  assert.equal(kebab("useResource.ts"), "use-resource.ts");
  assert.equal(kebab("icons.generated.ts"), "icons.generated.ts");
  assert.equal(kebab("sso-clients.ts"), "sso-clients.ts");
});

test("an alias import of a moved file follows it", () => {
  const files = ["components/home/PersonHome.tsx", "app/page.tsx"];
  const moves = [{ from: "components/home/PersonHome.tsx", to: "src/features/home/person-home.tsx" }];
  const out = rewrite(`import { PersonHome } from "@/components/home/PersonHome";`, "app/page.tsx", moves, files);
  assert.equal(out, `import { PersonHome } from "@/features/home/person-home";`);
});

test("a relative import inside a moved file still resolves", () => {
  const files = ["components/home/PersonHomeMobile.tsx", "components/home/PersonHomeV2.tsx"];
  const moves = [
    { from: "components/home/PersonHomeMobile.tsx", to: "src/features/home/person-home-mobile.tsx" },
    { from: "components/home/PersonHomeV2.tsx", to: "src/features/home/person-home-v2.tsx" },
  ];
  const out = rewrite(`import { PersonHomeV2 } from "./PersonHomeV2";`, "components/home/PersonHomeMobile.tsx", moves, files);
  assert.equal(out, `import { PersonHomeV2 } from "./person-home-v2";`);
});

test("a relative import of an unmoved file from a moved one is re-pointed", () => {
  const files = ["components/line/Screen.tsx", "lib/x.ts"];
  const moves = [{ from: "components/line/Screen.tsx", to: "src/features/line/screens/screen.tsx" }];
  const out = rewrite(`import { x } from "../../lib/x";`, "components/line/Screen.tsx", moves, files);
  assert.equal(out, `import { x } from "../../../../lib/x";`);
});

test("vi.mock and dynamic import specifiers are rewritten", () => {
  const files = ["lib/api/client.ts", "tests/a.test.ts", "components/AICopilot.tsx"];
  const moves = [
    { from: "lib/api/client.ts", to: "src/shared/api/client.ts" },
    { from: "components/AICopilot.tsx", to: "src/features/ai/ai-copilot.tsx" },
  ];
  const source = `vi.mock("@/lib/api/client", () => ({}));\nconst C = dynamic(() => import("@/components/AICopilot"));`;
  const out = rewrite(source, "tests/a.test.ts", moves, files);
  assert.equal(out, `vi.mock("@/shared/api/client", () => ({}));\nconst C = dynamic(() => import("@/features/ai/ai-copilot"));`);
});

test("a CSS @import relative to a moved stylesheet is re-pointed", () => {
  const files = ["app/globals.css", "app/fonts.css", "components/line/line.css"];
  const moves = [
    { from: "app/globals.css", to: "src/app/globals.css" },
    { from: "app/fonts.css", to: "src/app/fonts.css" },
  ];
  assert.equal(rewrite(`@import "./fonts.css";`, "app/globals.css", moves, files), `@import "./fonts.css";`);
  assert.equal(
    rewrite(`@import "../components/line/line.css";`, "app/globals.css", moves, files),
    `@import "../../components/line/line.css";`,
  );
});

test("an extension written in the specifier is kept", () => {
  const files = ["lib/safeReturnPath.mjs", "proxy.ts"];
  const moves = [{ from: "lib/safeReturnPath.mjs", to: "src/shared/safe-return-path.mjs" }];
  const out = rewrite(`import { safe } from "@/lib/safeReturnPath.mjs";`, "proxy.ts", moves, files);
  assert.equal(out, `import { safe } from "@/shared/safe-return-path.mjs";`);
});

test("a directory index import stays a directory import", () => {
  const files = ["lib/i18n/index.tsx", "app/page.tsx"];
  const moves = [{ from: "lib/i18n/index.tsx", to: "src/shared/i18n/index.tsx" }];
  assert.equal(rewrite(`import { t } from "@/lib/i18n";`, "app/page.tsx", moves, files), `import { t } from "@/shared/i18n";`);
});

test("an alias still points at an unmoved file through a transition entry", () => {
  const files = ["components/Layout.tsx", "app/page.tsx"];
  const moves = [{ from: "app/page.tsx", to: "src/app/page.tsx" }];
  const aliases = { before, after: { "@/components/": "components/", "@/": "src/" } };
  const out = rewrite(`import Layout from "@/components/Layout";`, "app/page.tsx", moves, files, aliases);
  assert.equal(out, `import Layout from "@/components/Layout";`);
});

test("a case-insensitive collision is refused", () => {
  const root = tree(["a/X.tsx", "b/x.tsx"]);
  assert.throws(
    () =>
      planMoves(root, [
        ["a/X.tsx", "c/x.tsx"],
        ["b/x.tsx", "c/X.tsx"],
      ]),
    /collide/,
  );
  const root2 = tree(["a/Layout.tsx", "c/layout.tsx"]);
  assert.throws(() => planMoves(root2, [["a/Layout.tsx", "c/Layout.tsx"]]), /collide/);
});

test("a directory entry expands to its files, kebab-cased unless told not to", () => {
  const root = tree(["components/home/PersonHome.tsx", "components/home/parts/StatTile.tsx", "app/(account)/[slug]/page.tsx"]);
  assert.deepEqual(planMoves(root, [["components/home", "src/features/home"]]), [
    { from: "components/home/PersonHome.tsx", to: "src/features/home/person-home.tsx" },
    { from: "components/home/parts/StatTile.tsx", to: "src/features/home/parts/stat-tile.tsx" },
  ]);
  assert.deepEqual(planMoves(root, [["app", "src/app", { kebab: false }]]), [
    { from: "app/(account)/[slug]/page.tsx", to: "src/app/(account)/[slug]/page.tsx" },
  ]);
});

test("a CSS @source into node_modules from a moved stylesheet is re-pointed", () => {
  const root = tree(["node_modules/@gerege-systems/ui/dist-lib/index.js", "app/globals.css"]);
  const moves = [{ from: "app/globals.css", to: "src/app/globals.css" }];
  const out = rewriteSpecifiers(`@source '../node_modules/@gerege-systems/ui/dist-lib';`, "app/globals.css", "src/app/globals.css", moves, {
    oldFiles: new Set(["app/globals.css"]),
    aliasBefore: before,
    aliasAfter: after,
    root,
  });
  assert.equal(out, `@source '../../node_modules/@gerege-systems/ui/dist-lib';`);
});

test("two targets an import cannot tell apart are refused", () => {
  const root = tree(["lib/moduleFrame.ts", "components/ModuleFrame.tsx"]);
  assert.throws(
    () =>
      planMoves(root, [
        ["lib/moduleFrame.ts", "src/shell/module-frame.ts"],
        ["components/ModuleFrame.tsx", "src/shell/module-frame.tsx"],
      ]),
    /collide/,
  );
});

test("a relative path into a dot directory keeps its ./", () => {
  const root = tree([".next/types/routes.d.ts", "next-env.d.ts"]);
  const out = rewriteSpecifiers(`import "./.next/types/routes.d.ts";`, "next-env.d.ts", "next-env.d.ts", [], {
    oldFiles: new Set(["next-env.d.ts"]),
    aliasBefore: before,
    aliasAfter: after,
    root,
  });
  assert.equal(out, `import "./.next/types/routes.d.ts";`);
});

test("a directory import whose index moves out under another name names the file", () => {
  const files = ["src/shared/api/index.ts", "src/app/page.tsx"];
  const moves = [{ from: "src/shared/api/index.ts", to: "src/shell/api.ts" }];
  const out = rewrite(`import { api } from "@/shared/api";`, "src/app/page.tsx", moves, files, { before: after, after });
  assert.equal(out, `import { api } from "@/shell/api";`);
});

test("a move next to an untouched file with another extension is refused", () => {
  const root = tree(["lib/foo.ts", "src/shell/foo.tsx"]);
  assert.throws(() => planMoves(root, [["lib/foo.ts", "src/shell/foo.ts"]]), /collide/);
});
