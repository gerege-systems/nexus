import { describe, expect, it } from "vitest";

import { asksSomething } from "@/shared/notification-asks";

// docs/REQUESTS.md: a notification asks when its kind is "ask" or "ask.…"; the
// older words still count, and a decision told back only tells.
describe("asksSomething", () => {
  it("reads the ask kind", () => {
    expect(asksSomething({ app: "mn.contract.app", kind: "ask.sign" })).toBe(true);
    expect(asksSomething({ app: "x", kind: "ask" })).toBe(true);
  });
  it("still reads the words apps used before the rule", () => {
    expect(asksSomething({ app: "mn.esign", kind: "document" })).toBe(true);
  });
  it("leaves out what only tells", () => {
    expect(asksSomething({ app: "io.gerege.nexus.core", kind: "join.decided" })).toBe(false);
    expect(asksSomething({ app: "mn.lease", kind: "lease.expiring" })).toBe(false);
  });
});
