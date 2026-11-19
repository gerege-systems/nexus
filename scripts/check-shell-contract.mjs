#!/usr/bin/env node
/*
 * Nexus Template
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * The shell contract has one list of names, and everything else agrees with it.
 *
 *   node scripts/check-shell-contract.mjs           # verify (CI)
 *   node scripts/check-shell-contract.mjs --write   # re-render the §9 client table
 *
 * Until 2026-09-13 the contract lived in three places that had stopped agreeing:
 * `frontends/classic/src/shell/shell.ts` carried 18 capabilities and the document 9; the
 * document marked macOS "full" while no client defined `window.GeregeShell` at
 * all; it said `biometric.authenticate` was rejected on desktop while macOS
 * implemented it. Every one of those was prose, and prose is never red.
 *
 * So:
 *
 *   1. `frontends/classic/src/shell/shell.ts` is authoritative. The capability, method and event
 *      tables of docs/SHELL_CONTRACT.md must name exactly its values.
 *   2. Each native client declares what it advertises between
 *      `shell-manifest:begin <client>` / `shell-manifest:end` markers. Every name
 *      must exist in shell.ts, every method must appear as a string literal in the
 *      client's handler, and a capability is advertised iff one of its methods is.
 *   3. The per-client table in §9 is rendered from those manifests.
 *      `native-apps/shared/platform-matrix.json` repeats them next to each client's
 *      security and capability traits; its bridge lists must equal the manifests,
 *      and its rows the table in docs/native/SHELL_KIT.md.
 *   4. The TLS pin set is identical in tls_pins.json, Windows appsettings.json and
 *      the XOR-obfuscated Swift bytes.
 *   5. `native-apps/shared/gerege-shell-bridge.js` behaves: main frame and own
 *      origin only, frozen object, one settle per id, advertised events only.
 *
 * Exits non-zero on any disagreement.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DOC = "docs/SHELL_CONTRACT.md";
const read = (rel) => readFile(path.join(ROOT, rel), "utf8");
const problems = [];
const fail = (msg) => problems.push(msg);

// ── 1. shell.ts ─────────────────────────────────────────────────────────────
const shellTs = await read("frontends/classic/src/shell/shell.ts");
function constValues(name) {
  const m = shellTs.match(new RegExp(`export const ${name} = \\{([\\s\\S]*?)\\} as const;`));
  if (!m) throw new Error(`frontends/classic/src/shell/shell.ts: ${name} not found`);
  return [...m[1].matchAll(/^\s*[A-Z_]+:\s*"([^"]+)"/gm)].map((x) => x[1]);
}
const contract = {
  methods: new Set(constValues("SHELL_METHODS")),
  events: new Set(constValues("SHELL_EVENTS")),
  capabilities: new Set(constValues("SHELL_CAPABILITIES")),
};

/** Methods that need no capability (§7): lifecycle and a notification. */
const CAPABILITY_FREE = new Set(["auth.reLogin", "auth.lock", "menu.changed"]);
/** capability → the methods that exercise it. Capabilities without a method are never advertised. */
const CAPABILITY_METHODS = {
  biometric: ["biometric.authenticate"],
  "print.system": ["print.system"],
  "fs.save": ["fs.saveAs"],
  notify: ["notify.show"],
  badge: ["badge.set"],
  "external.open": ["external.open"],
  "shell.pane": ["shell.openPane"],
  scanner: ["scanner.start", "scanner.stop"],
  serial: ["serial.transact"],
  "camera.scan": ["camera.scan"],
  "device.identity": ["device.identity"],
  "kiosk.lockdown": ["kiosk.lockdown"],
  telemetry: ["telemetry.emit"],
  payments: ["payments.start"],
  saved: ["saved.put", "saved.remove", "saved.list"],
  "document.scan": ["document.scan"],
  "secure-store": [],
  "menu.native": [],
  nfc: [],
};
for (const cap of contract.capabilities) {
  if (!(cap in CAPABILITY_METHODS)) fail(`scripts/check-shell-contract.mjs: capability "${cap}" has no CAPABILITY_METHODS entry`);
}
for (const method of contract.methods) {
  const covered = CAPABILITY_FREE.has(method) || Object.values(CAPABILITY_METHODS).some((l) => l.includes(method));
  if (!covered) fail(`shell.ts: method "${method}" belongs to no capability — add it to CAPABILITY_METHODS or CAPABILITY_FREE`);
}

// ── 2. the document's tables ────────────────────────────────────────────────
let doc = await read(DOC);
function region(name) {
  const m = doc.match(new RegExp(`<!-- shell-contract:${name}:begin -->([\\s\\S]*?)<!-- shell-contract:${name}:end -->`));
  if (!m) throw new Error(`${DOC}: shell-contract:${name} markers not found`);
  return m[1];
}
/** Names in the first cell of every table row, plus `### \`name\`` headings. */
function namesIn(text) {
  const names = new Set();
  for (const line of text.split("\n")) {
    const heading = line.match(/^###\s+`([^`]+)`/);
    if (heading) names.add(heading[1]);
    const row = line.match(/^\|\s*([^|]+?)\s*\|/);
    if (row && !/^-+$/.test(row[1])) for (const n of row[1].matchAll(/`([^`]+)`/g)) names.add(n[1]);
  }
  return names;
}
function compare(label, documented, expected) {
  for (const n of expected) if (!documented.has(n)) fail(`${DOC} §${label}: "${n}" is in frontends/classic/src/shell/shell.ts but not documented`);
  for (const n of documented) if (!expected.has(n)) fail(`${DOC} §${label}: "${n}" is documented but not in frontends/classic/src/shell/shell.ts`);
}
compare("4 capabilities", namesIn(region("capabilities")), contract.capabilities);
compare("5 methods", namesIn(region("methods")), contract.methods);
compare("6 events", namesIn(region("events")), contract.events);

// ── 3. native manifests ─────────────────────────────────────────────────────
const clients = [
  { id: "macos", label: "macOS", manifest: "native-apps/shared/GeregeShellKit/Sources/GeregeShellKit/ShellBridge.swift", handler: "native-apps/desktop/macos/Features/Platform/PlatformView.swift" },
  { id: "ios", label: "iOS / iPadOS", manifest: "native-apps/shared/GeregeShellKit/Sources/GeregeShellKit/ShellBridge.swift", handler: "native-apps/mobile/ios/Features/Platform/MobilePlatformPage.swift" },
  { id: "android", label: "Android", manifest: "native-apps/mobile/android/app/src/main/kotlin/mn/gerege/nexus/shell/WorkAreaPolicy.kt", handler: "native-apps/mobile/android/app/src/main/kotlin/mn/gerege/nexus/shell/ShellBridge.kt" },
  { id: "windows", label: "Windows", manifest: "native-apps/desktop/windows/src/NexusDesktop.Presentation/Shell/WorkAreaPolicy.cs", handler: "native-apps/desktop/windows/src/NexusDesktop.Client/Views/Pages/PlatformPage.xaml.cs" },
];
for (const client of clients) {
  const text = await read(client.manifest);
  const block = text.match(new RegExp(`shell-manifest:begin ${client.id}\\n([\\s\\S]*?)shell-manifest:end`));
  if (!block) throw new Error(`${client.manifest}: shell-manifest:begin ${client.id} not found`);
  for (const key of ["methods", "events", "capabilities"]) {
    const line = block[1].split("\n").find((l) => new RegExp(`\\b${key}\\b\\s*[:=]`, "i").test(l));
    if (line === undefined) throw new Error(`${client.manifest} (${client.id}): no "${key}" line`);
    client[key] = [...line.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    for (const name of client[key]) {
      if (!contract[key].has(name)) fail(`${client.manifest} (${client.id}): ${key} "${name}" is not in frontends/classic/src/shell/shell.ts`);
    }
  }
  const handler = await read(client.handler);
  for (const method of client.methods) {
    if (!handler.includes(`"${method}"`)) fail(`${client.handler}: advertises "${method}" but never handles it`);
  }
  for (const [cap, methods] of Object.entries(CAPABILITY_METHODS)) {
    const handled = methods.some((m) => client.methods.includes(m));
    const advertised = client.capabilities.includes(cap);
    if (advertised && !handled) fail(`${client.label}: advertises capability "${cap}" without handling ${methods.join("/") || "any method"}`);
    if (handled && !advertised) fail(`${client.label}: handles ${methods.join("/")} but does not advertise "${cap}"`);
  }
}

// ── 3b. the platform matrix ─────────────────────────────────────────────────
// native-apps/shared/platform-matrix.json says, per client, what the bridge advertises and
// which security and capability traits the client has. Its bridge lists must be the manifests
// just parsed; its feature rows must be the rows of the table in docs/native/SHELL_KIT.md. What
// a feature row SAYS is not checkable from here — it is kept by whoever changes the client.
const MATRIX = "native-apps/shared/platform-matrix.json";
const MATRIX_DOC = "docs/native/SHELL_KIT.md";
const matrix = JSON.parse(await read(MATRIX));
const sameNames = (a, b) => Array.isArray(a) && [...a].sort().join() === [...b].sort().join();
const clientIds = clients.map((c) => c.id);
if (!sameNames(matrix.platforms, clientIds)) fail(`${MATRIX}: "platforms" must name exactly ${clientIds.join(", ")}`);
for (const client of clients) {
  for (const key of ["methods", "events", "capabilities"]) {
    if (!sameNames(matrix.bridge?.[client.id]?.[key], client[key])) {
      fail(`${MATRIX}: bridge.${client.id}.${key} differs from the shell-manifest in ${client.manifest}`);
    }
  }
}
const matrixTable = (await read(MATRIX_DOC)).match(/<!-- platform-matrix:begin -->([\s\S]*?)<!-- platform-matrix:end -->/);
if (!matrixTable) {
  fail(`${MATRIX_DOC}: platform-matrix markers not found`);
} else if (!Array.isArray(matrix.platforms) || !Array.isArray(matrix.features)) {
  fail(`${MATRIX}: "platforms" and "features" must be arrays`);
} else {
  // A row is `| \`key\` | label | <one cell per platform, in "platforms" order> |`.
  const documented = new Map();
  for (const line of matrixTable[1].split("\n")) {
    const cells = line.split("|").map((c) => c.trim());
    const name = (cells[1] ?? "").match(/^`([^`]+)`$/);
    if (name) documented.set(name[1], cells.slice(2, -1));
  }
  for (const feature of matrix.features) {
    const expected = [feature.label, ...matrix.platforms.map((p) => feature[p])];
    if (!expected.every((v) => typeof v === "string" && v.trim() !== "" && !v.includes("|"))) {
      fail(`${MATRIX}: feature "${feature.key}" needs a label and a value for every platform, none with "|"`);
      continue;
    }
    const wanted = expected.map((v) => v.trim()).join(" | ");
    const row = documented.get(feature.key);
    if (!row) fail(`${MATRIX_DOC}: the platform matrix has no row for \`${feature.key}\` — expected: ${wanted}`);
    else if (row.join(" | ") !== wanted) fail(`${MATRIX_DOC}: row \`${feature.key}\` differs from ${MATRIX} — expected: ${wanted}`);
    documented.delete(feature.key);
  }
  for (const key of documented.keys()) fail(`${MATRIX_DOC}: platform matrix row \`${key}\` is not in ${MATRIX}`);
}

const list = (names) => (names.length ? names.map((n) => `\`${n}\``).join(", ") : "—");
const rendered =
  "\n| Бүрхүүл | `platform` | Method | Event | Capability | Хэрэгжилт |\n| --- | --- | --- | --- | --- | --- |\n" +
  clients
    .map((c) => `| ${c.label} | \`${c.id}\` | ${list(c.methods)} | ${list(c.events)} | ${list(c.capabilities)} | [\`${path.basename(c.handler)}\`](../${c.handler}) |`)
    .join("\n") +
  "\n";
const current = region("clients");
if (current !== rendered) {
  if (process.argv.includes("--write")) {
    doc = doc.replace(
      /(<!-- shell-contract:clients:begin -->)[\s\S]*?(<!-- shell-contract:clients:end -->)/,
      (_, begin, end) => `${begin}${rendered}${end}`,
    );
    await writeFile(path.join(ROOT, DOC), doc);
    console.log(`${DOC}: §9 client table re-rendered`);
  } else {
    fail(`${DOC} §9: the client table is stale — run node scripts/check-shell-contract.mjs --write`);
  }
}

// ── 4. TLS pins ─────────────────────────────────────────────────────────────
const pins = JSON.parse(await read("native-apps/shared/tls_pins.json")).pins.map((p) => p.sha256);
const samePins = (label, other) => {
  if ([...other].sort().join() !== [...pins].sort().join()) fail(`${label}: pin set differs from native-apps/shared/tls_pins.json`);
};
const appsettings = JSON.parse(await read("native-apps/desktop/windows/src/NexusDesktop.Client/appsettings.json"));
samePins("Windows appsettings.json CertificateSpkiPins", appsettings.NexusDesktop.Backend.CertificateSpkiPins.map((p) => p.replace(/^sha256\//, "")));
const obfuscated = await read("native-apps/desktop/macos/Infrastructure/Security/Integrity/Obfuscated.swift");
const key = obfuscated.match(/private static let key: \[UInt8\] = \[([^\]]+)\]/)[1].split(",").map((h) => parseInt(h, 16));
const pinBlock = obfuscated.match(/static let pins: \[Obfuscated\] = \[([\s\S]*?)\n    \]/)[1];
samePins(
  "macOS/iOS Obfuscated.swift pins",
  [...pinBlock.matchAll(/Obfuscated\(\[([^\]]+)\]\)/g)].map((m) =>
    Buffer.from(m[1].split(",").map((h, i) => parseInt(h, 16) ^ key[i % key.length])).toString("utf8"),
  ),
);

// ── 5. the bridge script ────────────────────────────────────────────────────
const bridge = await read("native-apps/shared/gerege-shell-bridge.js");
const ORIGIN = "https://nexus.gerege.net";
function inject({ origin = ORIGIN, top = true, transport = "webkit", config = {} } = {}) {
  const posted = [];
  const g = { location: { origin }, crypto: globalThis.crypto, setTimeout };
  g.window = g;
  g.top = top ? g : {};
  if (transport === "webkit") g.webkit = { messageHandlers: { geregeShell: { postMessage: (m) => posted.push(m) } } };
  if (transport === "webview2") g.chrome = { webview: { postMessage: (m) => posted.push(m) } };
  if (transport === "android") g.geregeShellNative = { postMessage: (m) => posted.push(JSON.parse(m)) };
  const full = {
    version: "1.6", platform: "macos", formFactor: "desktop", origin: ORIGIN,
    methods: ["external.open", "device.identity"], events: ["shell:navigate"], capabilities: ["external.open"],
    ...config,
  };
  const source = bridge.replace("/*__GEREGE_SHELL_CONFIG__*/ null", JSON.stringify(full));
  const context = vm.createContext(g);
  vm.runInContext(source, context);
  return { g, posted, run: (code) => vm.runInContext(code, context) };
}
async function bridgeChecks() {
  const expect = (cond, msg) => { if (!cond) fail(`gerege-shell-bridge.js: ${msg}`); };

  expect(inject({ origin: "https://ca.gerege.mn" }).g.GeregeShell === undefined, "defined on a foreign origin");
  expect(inject({ top: false }).g.GeregeShell === undefined, "defined inside a subframe");
  expect(inject({ transport: "none" }).g.GeregeShell === undefined, "defined without a native transport");

  const { g, posted, run } = inject();
  const shell = g.GeregeShell;
  expect(shell && Object.isFrozen(shell) && Object.isFrozen(shell.capabilities), "GeregeShell is not frozen");
  expect(shell.version === "1.6" && shell.platform === "macos" && shell.formFactor === "desktop", "config not applied");
  expect(!Object.keys(g).includes("__geregeShellResolve") && !Object.keys(g).includes("__geregeShellEmit"), "resolver is enumerable");
  run("window.__geregeShellResolve = null; window.GeregeShell = null;");
  expect(typeof g.__geregeShellResolve === "function" && g.GeregeShell === shell, "globals are writable");
  run(bridge.replace("/*__GEREGE_SHELL_CONFIG__*/ null", JSON.stringify({ version: "9", platform: "x", formFactor: "x", origin: ORIGIN, methods: [], events: [], capabilities: [] })));
  expect(g.GeregeShell === shell, "a second injection replaced the object");

  let unsupported = null;
  await shell.invoke("notify.show", {}).catch((e) => { unsupported = e; });
  expect(unsupported && posted.length === 0, "an unadvertised method was posted to native");

  const pending = shell.invoke("device.identity", { a: 1 });
  expect(posted.length === 1 && posted[0].method === "device.identity" && posted[0].params.a === 1 && typeof posted[0].id === "string", "envelope shape");
  g.__geregeShellResolve("unknown-id", true, 1);
  g.__geregeShellResolve(posted[0].id, true, { platform: "macos" });
  g.__geregeShellResolve(posted[0].id, false, "second settle");
  const value = await pending;
  expect(value && value.platform === "macos", "resolve did not deliver the value");

  const failing = shell.invoke("external.open", {});
  g.__geregeShellResolve(posted[1].id, false, "URL scheme not allowed");
  let rejection = null;
  await failing.catch((e) => { rejection = e; });
  expect(rejection && rejection.message === "URL scheme not allowed", "reject did not carry the native message");

  const seen = [];
  const off = shell.on("shell:navigate", (p) => seen.push(p));
  shell.on("shell:search", () => seen.push("unadvertised"));
  g.__geregeShellEmit("shell:navigate", { path: "/apps" });
  g.__geregeShellEmit("shell:search", { query: "x" });
  off();
  g.__geregeShellEmit("shell:navigate", { path: "/after" });
  expect(seen.length === 1 && seen[0].path === "/apps", "event delivery / unsubscribe / advertised-only");

  for (const transport of ["webview2", "android"]) {
    const t = inject({ transport, config: { platform: transport } });
    void t.g.GeregeShell.invoke("external.open", { url: "https://x.y" });
    expect(t.posted.length === 1 && t.posted[0].params.url === "https://x.y", `${transport} transport`);
  }
}
await bridgeChecks();

if (problems.length) {
  for (const p of problems) console.error(`::error::${p}`);
  process.exit(1);
}
console.log(
  `shell contract: ${contract.methods.size} methods, ${contract.events.size} events, ${contract.capabilities.size} capabilities; ` +
    `${clients.length} clients, pins and bridge script agree.`,
);
