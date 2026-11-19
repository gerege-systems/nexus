/**
 * Saving a file (src/shell/save-blob.ts): in a browser, a clicked link; in an
 * app whose shell advertises `fs.save`, the shell's own save dialog over the
 * bridge (docs/SHELL_CONTRACT.md §5 `fs.saveAs`) — a webview drops the link.
 */
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { saveBlob, SHELL_SAVE_MAX_BYTES } from "@/shell/save-blob";

const pdf = new Blob(["%PDF-1.7 signed"], { type: "application/pdf" });

/** What the browser's way leaves behind: the link that was clicked. */
let clicked: { href: string; download: string }[] = [];
const createObjectURL = vi.fn(() => "blob:https://nexus.test/1");
const revokeObjectURL = vi.fn();

function shell(capabilities: string[], invoke: (method: string, params?: Record<string, unknown>) => Promise<unknown>) {
  const fake = { version: "1.6", platform: "ios", formFactor: "mobile", capabilities, invoke: vi.fn(invoke), on: () => () => {} };
  Object.assign(window, { GeregeShell: fake });
  return fake;
}

beforeEach(() => {
  clicked = [];
  // jsdom has no object URLs and would try to navigate on a link's click.
  Object.assign(URL, { createObjectURL, revokeObjectURL });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    clicked.push({ href: this.href, download: this.download });
  });
});

afterEach(() => {
  delete (window as { GeregeShell?: unknown }).GeregeShell;
});

test("a browser saves with a clicked link and lets the object URL go", async () => {
  await saveBlob(pdf, "contract-signed.pdf");
  expect(clicked).toEqual([{ href: "blob:https://nexus.test/1", download: "contract-signed.pdf" }]);
  expect(createObjectURL).toHaveBeenCalledWith(pdf);
  expect(revokeObjectURL).toHaveBeenCalledWith("blob:https://nexus.test/1");
  expect(document.querySelector("a[download]")).toBeNull();
});

test("an app that does not advertise fs.save keeps the browser's way", async () => {
  const fake = shell(["external.open", "device.identity"], async () => null);
  await saveBlob(pdf, "contract-signed.pdf");
  expect(clicked).toHaveLength(1);
  expect(fake.invoke).not.toHaveBeenCalled();
});

test("an app that advertises fs.save gets the bytes over the bridge, and no link is clicked", async () => {
  const fake = shell(["fs.save"], async () => ({ path: "contract-signed.pdf" }));
  await saveBlob(pdf, "contract-signed.pdf");
  expect(fake.invoke).toHaveBeenCalledTimes(1);
  const [method, params] = fake.invoke.mock.calls[0];
  expect(method).toBe("fs.saveAs");
  expect(Object.keys(params ?? {}).sort()).toEqual(["base64", "filename"]);
  expect(params?.filename).toBe("contract-signed.pdf");
  expect(atob(String(params?.base64))).toBe("%PDF-1.7 signed");
  expect(clicked).toEqual([]);
  expect(createObjectURL).not.toHaveBeenCalled();
});

test("closing the app's save dialog is not an error", async () => {
  shell(["fs.save"], async () => {
    throw new Error("Cancelled");
  });
  await expect(saveBlob(pdf, "contract-signed.pdf")).resolves.toBeUndefined();
  expect(clicked).toEqual([]);
});

test("a save the app fails is the caller's error, not a silent link", async () => {
  shell(["fs.save"], async () => {
    throw new Error("Content missing or invalid");
  });
  await expect(saveBlob(pdf, "contract-signed.pdf")).rejects.toThrow("Content missing or invalid");
  expect(clicked).toEqual([]);
});

test("a file over the bridge's 15 MB is refused before it is sent", async () => {
  const fake = shell(["fs.save"], async () => ({ path: "big.pdf" }));
  const big = new Blob([new Uint8Array(SHELL_SAVE_MAX_BYTES + 1)]);
  await expect(saveBlob(big, "big.pdf")).rejects.toThrow(/15 MB/);
  expect(fake.invoke).not.toHaveBeenCalled();
  expect(clicked).toEqual([]);
});
