import { describe, expect, it } from "vitest";

import { bestOf, natOf, nearest } from "@/features/messages/ice";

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

  it("puts the nearest two regions first, an unmeasured one after the measured", () => {
    localStorage.setItem("nexus.ice-rtt", JSON.stringify({ ub: 20, fra: 180, sel: 60, dead: 1e9 }));
    const order = nearest(["fra", "dead", "new", "ub", "sel"].map((region) => ({ region }))).map((r) => r.region);
    expect(order).toEqual(["ub", "sel"]);
    localStorage.setItem("nexus.ice-rtt", JSON.stringify({ ub: 20, dead: 1e9 }));
    expect(nearest(["dead", "new", "ub"].map((region) => ({ region }))).map((r) => r.region)).toEqual(["ub", "new"]);
    localStorage.removeItem("nexus.ice-rtt");
  });
});
