#!/usr/bin/env node
/** Exercise the built Next server, including proxy and server-component gates. */

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import { once } from "node:events";

const port = 3137;
const server = spawn(process.execPath, ["scripts/start-built.mjs", String(port)], {
  env: { ...process.env, CONTROL_PLANE_HOST: "admin.localhost" },
  stdio: ["ignore", "pipe", "pipe"],
});

let output = "";
server.stdout.on("data", (chunk) => {
  output += chunk;
});
server.stderr.on("data", (chunk) => {
  output += chunk;
});

function request(host, path) {
  return new Promise((resolve, reject) => {
    const call = http.get(
      {
        hostname: "127.0.0.1",
        port,
        path,
        headers: { Host: `${host}:${port}` },
      },
      (response) => {
        response.resume();
        response.on("end", () =>
          resolve({
            status: response.statusCode,
            location: response.headers.location || "",
            vary: response.headers.vary || "",
            cacheControl: response.headers["cache-control"] || "",
          }),
        );
      },
    );
    call.on("error", reject);
  });
}

async function waitUntilReady() {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`Next exited before startup:\n${output}`);
    try {
      await request("nexus.localhost", "/");
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw new Error(`Next did not start within 15 seconds:\n${output}`);
}

try {
  await waitUntilReady();

  // The console at "/" itself; a bare /cp goes back there.
  // "/" answers differently per host, so no cache may hand one host's page to
  // another: either it varies on Host or it is never stored. A rendered page's
  // Vary is Next's own (RSC headers), and its Cache-Control is no-store.
  const root = await request("admin.localhost", "/");
  assert.equal(root.status, 200);
  assert.ok(
    /(?:^|,\s*)Host(?:,|$)/i.test(root.vary) || /no-store|private/i.test(root.cacheControl),
    `root is cacheable: ${root.cacheControl}`,
  );

  const bare = await request("admin.localhost", "/cp");
  assert.equal(bare.status, 308);
  assert.equal(bare.location, "/");
  assert.equal((await request("admin.localhost", "/cp/tenants")).status, 200);
  assert.equal((await request("admin.localhost", "/login")).status, 404);
  assert.equal((await request("admin.localhost", "/api/v1/auth/login")).status, 404);

  assert.equal((await request("nexus.localhost", "/")).status, 200);
  // An old /cp link on another host goes to the console host, path and query
  // kept; its API does not move with it.
  const elsewhere = await request("nexus.localhost", "/cp/tenants?page=2");
  assert.equal(elsewhere.status, 308);
  assert.equal(elsewhere.location, `http://admin.localhost:${port}/cp/tenants?page=2`);
  assert.match(elsewhere.vary, /(?:^|,\s*)Host(?:,|$)/i);
  assert.equal((await request("nexus.localhost", "/cpx")).status, 404);

  console.log("built control-plane host: redirect, allow, deny and console-elsewhere boundaries are correct.");
} finally {
  if (server.exitCode === null) {
    server.kill("SIGTERM");
    await Promise.race([once(server, "exit"), new Promise((resolve) => setTimeout(resolve, 2_000))]);
    if (server.exitCode === null) server.kill("SIGKILL");
  }
}
