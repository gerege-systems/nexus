import { expect, test } from "vitest";

import { returnAddress } from "@/app/cp/return-to-app";

const hosts = ["backups.example.mn", "reports.example.mn"];

test("a console app's own host is a place to go back to, port and path kept", () => {
  expect(returnAddress("https://backups.example.mn/backups/runs?range=1h", hosts)).toBe("https://backups.example.mn/backups/runs?range=1h");
  expect(returnAddress("http://reports.example.mn:3000/dwh", hosts)).toBe("http://reports.example.mn:3000/dwh");
});

test("anything else is ignored: no open redirect", () => {
  expect(returnAddress(null, hosts)).toBe("");
  expect(returnAddress("https://evil.example/backups", hosts)).toBe("");
  expect(returnAddress("https://backups.example.mn.evil.example/", hosts)).toBe("");
  expect(returnAddress("javascript:alert(1)//backups.example.mn", hosts)).toBe("");
  expect(returnAddress("/cp/tenants", hosts)).toBe("");
  expect(returnAddress("https://backups.example.mn/", [])).toBe("");
});
