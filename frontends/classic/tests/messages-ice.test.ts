import { describe, expect, it } from "vitest";

import { bestOf, natOf } from "@/features/messages/ice";

describe("the messenger's network probe", () => {
  it("ranks a public mapping above a relay above a local address", () => {
    expect(bestOf(["host", "relay", "srflx"])).toBe("srflx");
    expect(bestOf(["host", "relay"])).toBe("relay");
    expect(bestOf(["host"])).toBe("host");
    expect(bestOf([])).toBe("none");
  });

  it("calls a NAT open only when two servers saw one public port", () => {
    expect(natOf([40000, 40000])).toBe("open");
    expect(natOf([40000, 40001])).toBe("symmetric");
    expect(natOf([40000])).toBe("unknown");
  });
});
