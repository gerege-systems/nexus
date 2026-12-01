import { expect, test } from "vitest";

import { daysSince, duration, hoursSince } from "@/portals/admin/backups/use-backups";
import type { BackupEntry } from "@/portals/admin/console/api";

const at = (iso: string) => new Date(iso).getTime();

test("ages are whole days and fractional hours, and nothing when there was nothing", () => {
  const now = at("2026-10-28T12:00:00Z");
  expect(daysSince("2026-09-27T12:00:00Z", now)).toBe(31);
  expect(daysSince(null, now)).toBeNull();
  expect(hoursSince("2026-10-28T09:30:00Z", now)).toBe(2.5);
});

test("a run's duration reads as minutes and seconds, and is unknown until it finished", () => {
  const entry = { started_at: "2026-10-28T03:00:00Z", finished_at: "2026-10-28T03:04:05Z" } as BackupEntry;
  expect(duration(entry)).toBe("4m 5s");
  expect(duration({ ...entry, finished_at: "2026-10-28T03:00:09Z" })).toBe("9s");
  expect(duration({ ...entry, finished_at: null })).toBeNull();
});
