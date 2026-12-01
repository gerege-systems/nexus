import { describe, expect, it } from "vitest";

import { deviceLineFromHost, deviceLineFromUserAgent, lineScreenPath } from "@/shell/device-line";

const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";

/**
 * Шугамыг User-Agent-аас таних — middleware-ийн эхний алхам. Буруу таньвал
 * ажлын муж буруу нүүр үзүүлэх, эсвэл бүрхүүлийг хөтөч гэж үзэх хоёрын аль нэг
 * болно. Хоёулаа чимээгүй.
 */
describe("deviceLineFromUserAgent", () => {
  it("бүрхүүлийн тэмдэгтээр шугамыг таана", () => {
    // The desktop and phone apps are no line: they are Work, the web app in full.
    expect(deviceLineFromUserAgent(`${SAFARI} GeregeShell/mobile`)).toBeNull();
    expect(deviceLineFromUserAgent("Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 GeregeShell/desktop")).toBeNull();
    expect(deviceLineFromUserAgent("Mozilla/5.0 (Windows NT 10.0) Edg/130 GeregeShell/kiosk")?.line).toBe("kiosk");
  });

  it("хөтөч, танихгүй шугам, хагас тэмдэгтэд null", () => {
    expect(deviceLineFromUserAgent(SAFARI)).toBeNull();
    expect(deviceLineFromUserAgent(`${SAFARI} GeregeShell/tv`)).toBeNull();
    expect(deviceLineFromUserAgent(`${SAFARI} NotGeregeShell/kiosk`)).toBeNull();
    expect(deviceLineFromUserAgent(`${SAFARI} GeregeShell/kioskx`)).toBeNull();
    expect(deviceLineFromUserAgent("")).toBeNull();
    expect(deviceLineFromUserAgent(null)).toBeNull();
    expect(deviceLineFromUserAgent(undefined)).toBeNull();
  });

  it("нүүр дэлгэцийн зам нь шугамын нэрээр гарна", () => {
    const line = deviceLineFromUserAgent("GeregeShell/kiosk");
    expect(line && lineScreenPath(line)).toBe("/edge/kiosk");
  });
});

describe("deviceLineFromHost", () => {
  it("хамгийн зүүн шошго нь шугам", () => {
    expect(deviceLineFromHost("kiosk.nexus.gerege.net")?.line).toBe("kiosk");
    expect(deviceLineFromHost("POS.nexus.gerege.net")).toBeNull();
    expect(deviceLineFromHost("desktop.localhost:3000")).toBeNull();
    expect(deviceLineFromHost("mobile.localhost:3000")).toBeNull();
    expect(deviceLineFromHost("kiosk.localhost:3000")?.line).toBe("kiosk");
  });

  it("үндсэн болон бусад хост нь хөтөч", () => {
    expect(deviceLineFromHost("nexus.gerege.net")).toBeNull();
    expect(deviceLineFromHost("admin.nexus.gerege.net")).toBeNull();
    expect(deviceLineFromHost("kiosk")).toBeNull();
    expect(deviceLineFromHost("localhost:3000")).toBeNull();
    expect(deviceLineFromHost(null)).toBeNull();
  });
});
