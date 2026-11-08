import { describe, expect, it } from "vitest";

import { appleMobile, installState } from "@/shared/pwa";

describe("installing the platform as an app (src/shared/pwa)", () => {
  it("offers the browser's dialog when there is one, the iOS steps on Apple phones, nothing once installed", () => {
    expect(installState({ installed: false, prompt: true, ios: false })).toBe("ready");
    expect(installState({ installed: false, prompt: false, ios: true })).toBe("ios");
    expect(installState({ installed: true, prompt: true, ios: true })).toBe("installed");
    expect(installState({ installed: false, prompt: false, ios: false })).toBe("none");
  });

  it("knows an iPhone, and an iPad that calls itself a Mac", () => {
    expect(appleMobile("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", 5)).toBe(true);
    expect(appleMobile("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe(true);
    expect(appleMobile("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0)).toBe(false);
    expect(appleMobile("Mozilla/5.0 (Linux; Android 15)", 5)).toBe(false);
  });
});
