import { describe, expect, it } from "vitest";
import { isEmbedHost, readLaunch } from "@/shared/miniapp-guest";
import { embedFrameAncestors } from "@/proxy";

describe("the embed line", () => {
  it("is known by its first label only", () => {
    expect(isEmbedHost("embed.nexus.gerege.net")).toBe(true);
    expect(isEmbedHost("embed.localhost:3000")).toBe(true);
    expect(isEmbedHost("nexus.gerege.net")).toBe(false);
    expect(isEmbedHost("desktop.nexus.gerege.net")).toBe(false);
    expect(isEmbedHost("embed")).toBe(false);
  });

  it("may be framed only by the https origins the deployment names", () => {
    expect(embedFrameAncestors(undefined)).toBe("'none'");
    expect(embedFrameAncestors("*")).toBe("'none'");
    expect(embedFrameAncestors("https://web.telegram.org/k/, http://plain.mn https://nexus.other.mn")).toBe(
      "https://web.telegram.org https://nexus.other.mn",
    );
  });
});

describe("readLaunch", () => {
  it("takes Telegram's initData from the fragment", () => {
    expect(readLaunch({ search: "", hash: "#tgWebAppData=query_id%3DA%26hash%3Dh&tgWebAppVersion=7.0" })).toEqual({
      kind: "telegram",
      host: "telegram",
      payload: "query_id=A&hash=h",
    });
  });

  it("knows a Teams tab by its address; the token is asked of Teams later", () => {
    expect(readLaunch({ search: "?host=teams&kind=teams", hash: "" })).toEqual({ kind: "teams", host: "teams", payload: "" });
    expect(readLaunch({ search: "?kind=teams", hash: "" })).toBeNull();
  });

  it("takes a Nexus host's launch token and origin, and needs the host id", () => {
    expect(readLaunch({ search: "?host=gerege", hash: "#nexus_launch=a.b.c&nexus_host=https%3A%2F%2Fnexus.gerege.net" })).toEqual({
      kind: "nexus",
      host: "gerege",
      payload: "a.b.c",
      hostOrigin: "https://nexus.gerege.net",
    });
    expect(readLaunch({ search: "", hash: "#nexus_launch=a.b.c" })).toBeNull();
    expect(readLaunch({ search: "?host=x", hash: "" })).toBeNull();
  });
});
