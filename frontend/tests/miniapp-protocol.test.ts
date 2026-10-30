import { describe, expect, it } from "vitest";
import { frameURL, parseRequest, safeExternalLink } from "@/features/miniapp/protocol";

const source = {};
const origin = "https://app.example.mn";
const ok = { nexus: "miniapp", v: 1, id: "m1_abc", method: "ready", params: {} };

describe("parseRequest", () => {
  it("accepts a well-formed request from the framed window on its origin", () => {
    expect(parseRequest({ data: ok, origin, source } as never, source, origin)).toEqual({ id: "m1_abc", method: "ready", params: {} });
  });

  it("drops anything from another window, another origin, or no frame at all", () => {
    expect(parseRequest({ data: ok, origin, source: {} } as never, source, origin)).toBeNull();
    expect(parseRequest({ data: ok, origin: "https://evil.example", source } as never, source, origin)).toBeNull();
    expect(parseRequest({ data: ok, origin, source: null } as never, null, origin)).toBeNull();
  });

  it("drops envelopes of the wrong shape and methods outside v1", () => {
    for (const data of [
      { ...ok, nexus: "other" },
      { ...ok, v: 2 },
      { ...ok, id: "bad id!" },
      { ...ok, method: "payments.start" },
      { ...ok, params: [] },
      "string",
      null,
    ]) {
      expect(parseRequest({ data, origin, source } as never, source, origin)).toBeNull();
    }
  });
});

describe("safeExternalLink", () => {
  it("passes web, mail and phone links only", () => {
    expect(safeExternalLink("https://a.mn/x")).toBe("https://a.mn/x");
    expect(safeExternalLink("tel:+97699")).toBe("tel:+97699");
    expect(safeExternalLink("javascript:alert(1)")).toBeNull();
    expect(safeExternalLink("file:///etc/passwd")).toBeNull();
    expect(safeExternalLink(42)).toBeNull();
  });
});

describe("frameURL", () => {
  it("puts the token and host in the fragment, never the query", () => {
    const url = new URL(frameURL("https://app.example.mn/start?x=1", "https://nexus.gerege.net", "jwt.value.sig"));
    expect(url.search).toBe("?x=1");
    const fragment = new URLSearchParams(url.hash.slice(1));
    expect(fragment.get("nexus_launch")).toBe("jwt.value.sig");
    expect(fragment.get("nexus_host")).toBe("https://nexus.gerege.net");
  });
});
