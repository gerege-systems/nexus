import assert from "node:assert/strict";
import { test } from "vitest";

import {
  consoleAddress,
  controlPlaneHostDecision,
  developerHostDecision,
  consoleAppHostDecision,
  monitorAPIBase,
  monitorHostDecision,
} from "../src/shell/control-plane-host.mjs";

const decide = (host, path, configured = "admin.localhost") => controlPlaneHostDecision(host, configured, path);

test("the console host admits only console-owned paths", () => {
  assert.equal(decide("admin.localhost:3000", "/"), "rewrite");
  assert.equal(decide("admin.localhost:3000", "/cp"), "redirect");

  for (const path of ["/cp/audit", "/api/platform/v1", "/api/platform/v1/session"]) {
    assert.equal(decide("ADMIN.LOCALHOST.", path), "allow", path);
  }

  for (const path of ["/login", "/settings", "/api/v1/auth/login", "/cpx", "/api/platform/v10", "/robots.txt"]) {
    assert.equal(decide("admin.localhost", path), "not-found", path);
  }
});

test("tenant and look-alike hosts are not treated as the console", () => {
  for (const host of ["nexus.localhost:3000", "localhost:3000", "open.gerege.mn", "admin.localhost.attacker.example", "", null]) {
    assert.equal(decide(host, "/"), "other-host", String(host));
    assert.equal(decide(host, "/login"), "other-host", String(host));
  }
  assert.equal(decide("admin.localhost", "/cp", ""), "other-host");
});

test("a console page on another host is sent to the console host; its API is not", () => {
  for (const host of ["nexus.localhost:3000", "localhost:3000", "admin.localhost.attacker.example", "", null]) {
    for (const path of ["/cp", "/cp/audit"]) {
      assert.equal(decide(host, path), "elsewhere", `${host} ${path}`);
    }
    for (const path of ["/cpx", "/api/platform/v1/session"]) {
      assert.equal(decide(host, path), "other-host", `${host} ${path}`);
    }
  }
  assert.equal(decide("nexus.localhost", "/cp", ""), "other-host");
  assert.equal(decide("nexus.localhost", "/cp", null), "other-host");
});

test("the console address keeps path and query and goes to https on a real host", () => {
  assert.equal(
    consoleAddress("http://nexus.gerege.net:3000/cp/audit?page=2", "Admin.Nexus.Gerege.net.").href,
    "https://admin.nexus.gerege.net/cp/audit?page=2",
  );
  assert.equal(consoleAddress("https://nexus.gerege.net/cp", "admin.nexus.gerege.net").href, "https://admin.nexus.gerege.net/cp");
  assert.equal(consoleAddress("http://nexus.localhost:3000/cp", "admin.localhost").href, "http://admin.localhost:3000/cp");
});

test("the developer host admits /dev, the login, the API and the authorization server", () => {
  const dev = (host, path) => developerHostDecision(host, "developer.localhost", path);
  assert.equal(dev("developer.localhost:3000", "/"), "rewrite");
  assert.equal(dev("developer.localhost:3000", "/dev"), "redirect");
  for (const path of [
    "/dev/apps",
    "/login",
    "/auth/eid/callback",
    "/api/v1/auth/me",
    "/oauth2/auth",
    "/.well-known/jwks.json",
    "/brand/logo.png",
  ]) {
    assert.equal(dev("DEVELOPER.LOCALHOST.", path), "allow", path);
  }
  for (const path of ["/cp", "/org/settings", "/devx", "/apps/sso-clients/api-keys", "/robots.txt"]) {
    assert.equal(dev("developer.localhost", path), "not-found", path);
  }
  assert.equal(dev("gerege.localhost", "/dev"), "foreign");
  assert.equal(dev("gerege.localhost", "/dev/apps"), "foreign");
  assert.equal(dev("gerege.localhost", "/login"), "other-host");
  assert.equal(developerHostDecision("developer.localhost", "", "/dev"), "other-host");
});

test("the monitoring host owns /monitoring and nothing else; /monitoring is nowhere else", () => {
  const host = "monitoring.example.test";
  assert.equal(monitorHostDecision(host, host, "/"), "rewrite");
  assert.equal(monitorHostDecision(host, host, "/monitoring"), "redirect");
  assert.equal(monitorHostDecision("MONITORING.example.test:443", host, "/monitoring/api"), "allow");
  assert.equal(monitorHostDecision(host, host, "/brand/logo.svg"), "allow");
  assert.equal(monitorHostDecision(host, host, "/cp"), "not-found");
  assert.equal(monitorHostDecision(host, host, "/api/platform/v1/me"), "not-found");
  assert.equal(monitorHostDecision(host, host, "/monitoringx"), "not-found");
  assert.equal(monitorHostDecision("nexus.example.test", host, "/monitoring"), "foreign");
  assert.equal(monitorHostDecision("nexus.example.test", host, "/login"), "other-host");
  assert.equal(monitorHostDecision(host, "", "/monitoring"), "other-host");
});

test("the reports host owns /dwh and nothing else; /dwh is nowhere else", () => {
  const host = "reports.example.test";
  assert.equal(consoleAppHostDecision(host, host, "/", "/dwh"), "rewrite");
  assert.equal(consoleAppHostDecision(host, host, "/dwh", "/dwh"), "redirect");
  assert.equal(consoleAppHostDecision(host, host, "/dwh/ask", "/dwh"), "allow");
  assert.equal(consoleAppHostDecision(host, host, "/org/reports", "/dwh"), "not-found");
  assert.equal(consoleAppHostDecision(host, host, "/monitoring", "/dwh"), "not-found");
  assert.equal(consoleAppHostDecision("nexus.example.test", host, "/dwh", "/dwh"), "foreign");
  assert.equal(consoleAppHostDecision("nexus.example.test", host, "/org/reports", "/dwh"), "other-host");
});

test("the monitoring app reaches the console's API on the console's host", () => {
  assert.equal(
    monitorAPIBase("https://monitoring.example.test/monitoring", "admin.example.test", ""),
    "https://admin.example.test/api/platform/v1",
  );
  // Development keeps the scheme and port; a configured absolute address wins.
  assert.equal(
    monitorAPIBase("http://monitoring.localhost:3100/monitoring", "admin.localhost", ""),
    "http://admin.localhost:3100/api/platform/v1",
  );
  assert.equal(
    monitorAPIBase("http://monitoring.localhost:3100/monitoring", "admin.localhost", "http://admin.localhost:8080/api/platform/v1/"),
    "http://admin.localhost:8080/api/platform/v1",
  );
  assert.equal(monitorAPIBase("https://monitoring.example.test/monitoring", "", ""), "/api/platform/v1");
});

test("the backups app owns /backups on its host, and /backups is nowhere else", () => {
  const host = "backups.example.test";
  assert.equal(consoleAppHostDecision(host, host, "/", "/backups"), "rewrite");
  assert.equal(consoleAppHostDecision(host, host, "/backups/history", "/backups"), "allow");
  assert.equal(consoleAppHostDecision(host, host, "/monitoring", "/backups"), "not-found");
  assert.equal(consoleAppHostDecision("nexus.example.test", host, "/backups", "/backups"), "foreign");
});
