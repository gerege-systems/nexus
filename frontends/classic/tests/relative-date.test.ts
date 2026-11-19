/** Mongolian relative dates are said by hand: Chrome answers RelativeTimeFormat("mn") in English. */
import { expect, test } from "vitest";
import { relativeDate } from "@/shared/datetime";

const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

test("relative dates in Mongolian", () => {
  expect(relativeDate(ago(10_000), "—", "mn")).toBe("Сая");
  expect(relativeDate(ago(2 * 3_600_000), "—", "mn")).toBe("2 цагийн өмнө");
  expect(relativeDate(ago(26 * 3_600_000), "—", "mn")).toBe("Өчигдөр");
  expect(relativeDate(ago(5 * 86_400_000), "—", "mn")).toBe("5 хоногийн өмнө");
  expect(relativeDate(undefined, "—", "mn")).toBe("—");
});
