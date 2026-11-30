import { expect, test } from "vitest";

import { isMessengerApp } from "@/shell/messenger-app";

test("only Nexus Messenger's web view is the messenger app", () => {
  expect(isMessengerApp("Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) AppleWebKit/605.1.15 (KHTML, like Gecko) NexusMessenger/1.1.0")).toBe(
    true,
  );
  expect(
    isMessengerApp("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) NexusMessenger/1.0.0"),
  ).toBe(true);
  expect(isMessengerApp("Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) AppleWebKit/605.1.15 (KHTML, like Gecko)")).toBe(false);
  expect(isMessengerApp("Mozilla/5.0 Chrome/140.0 Safari/537.36 NexusMessengerX")).toBe(false);
});
