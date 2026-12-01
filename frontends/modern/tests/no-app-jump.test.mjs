// THE RULE (docs/FRONTEND_MODERN.md; the owner, 2026-11-26: «eID апп руу шууд үсэрнэ … заавал хаанаас үсэрсэн тэндээ буцаж
// ирнэ»): a press goes STRAIGHT to e-ID's app and the app returns to the page that left. The jump is made in ONE way
// only — openEidApp (src/shared/eid-app.ts; appHref in the standalone widget) — which picks the address that opens
// the app in that browser. What this test forbids is every other script navigation to e-ID's link: the raw CA link
// loads ca.eidmongolia.mn/dl in Chrome on an iPhone, whose script raises «This site is trying to open another
// application — Allow / Don't allow». That screen must never be reached.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { test } from "vitest";

const root = join(import.meta.dirname, "..");
const walk = (dir) =>
  readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(posix.join(dir, e.name)) : [posix.join(dir, e.name)],
  );
const files = [
  ...["src/features/esign", "src/features/auth", "src/app", "src/shared"]
    .flatMap(walk)
    .filter((f) => /\.(tsx?|mjs|js)$/.test(f) && !f.includes("/i18n/")),
  "public/eid-login.js",
];

// A navigation made by code — an assignment to a location, assign(), replace(), open() — whose target is e-ID's link.
const JUMP =
  /(?:location(?:\.href)?\s*=(?!=)|location\.(?:assign|replace)\s*\(|window\.open\s*\()[^\n;]*(?:device_?link|deviceLink|eidLink|app_?link)/i;

// The files that hold e-ID's link (in a variable of any name: have, link, url, handoff): no navigation by script
// at all there, but to the few targets known not to be it — the page a sign-in returns to (2026-11-26).
const HOLDERS = ["src/features/auth/eid-login.tsx", "src/features/esign/sign-form.tsx", "public/eid-login.js"];
const NAV = /location(?:\.href)?\s*=(?!=)|location\.(?:assign|replace)\s*\(|window\.open\s*\(/;
const SAFE = /location\.assign\(\s*(?:returnTo|d\.next|nextRef\.current)\s*\)|location\.href = appHref\(session\.device_link\)/;
// A safe target is taken out of the line first: an unsafe navigation beside it on the same line is still caught.
const navigates = (line) => NAV.test(line.replace(new RegExp(SAFE.source, "g"), ""));

test("the only script jump to e-ID is openEidApp / appHref — never the CA's raw link", () => {
  const found = [];
  for (const f of files) {
    readFileSync(join(root, f), "utf8")
      .split("\n")
      .forEach((line, n) => {
        if (/^\s*(\/\/|\*|\/\*)/.test(line)) return; // a comment may name what is forbidden
        if ((JUMP.test(line) && navigates(line)) || (HOLDERS.includes(f) && navigates(line)))
          found.push(`${f}:${n + 1}: ${line.trim().slice(0, 120)}`);
      });
  }
  assert.deepEqual(found, []);
});

test("the pattern does catch a jump", () => {
  assert.ok(JUMP.test("if (phone) window.location.href = session.device_link;"));
  assert.ok(JUMP.test("location.assign(r.device_link)"));
  assert.ok(!JUMP.test("<a href={start.device_link}>"));
  assert.ok(!JUMP.test("window.location.assign(d.next);"));
  // Whatever the link's variable is called, a file that holds it does not navigate by script.
  assert.ok(navigates("useEffect(() => { if (have) location.href = have; });"));
  assert.ok(navigates("window.location.assign(r.url)"));
  assert.ok(navigates("window.open(link)"));
  assert.ok(!navigates("else window.location.assign(returnTo);"));
  assert.ok(!navigates("if (location.href === x) return;"));
  assert.ok(navigates("if (done) window.location.assign(returnTo); else location.href = have;"));
  // The widget's one jump goes through appHref; the raw link beside it would still be caught.
  assert.ok(!navigates("if (phone) window.location.href = appHref(session.device_link);"));
  assert.ok(navigates("window.location.href = session.device_link;"));
});
