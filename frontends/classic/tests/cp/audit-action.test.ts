import { expect, test } from "vitest";

import { auditAction, auditReason, auditTarget } from "@/features/console/audit-action";
import { jobDetail, jobName } from "@/features/console/cp-jobs";
import { audit } from "@/shared/i18n/addons/audit";
import { cp } from "@/shared/i18n/addons/cp";

// A code the dictionary knows reads as words; one added later on the server
// reads as itself, never as the lookup key.
const t = ((key: string) => (({ ...cp, ...audit }) as Record<string, { mn: string }>)[key]?.mn ?? key) as never;

test("a known audit code is shown in words, an unknown one as itself", () => {
  expect(auditAction("operator.session.begin", t)).toBe("Консолд нэвтэрсэн");
  expect(auditAction("something.new", t)).toBe("something.new");
});

test("a target reads as a name, never as a bare id when something better exists", () => {
  const raw = ((key: string) => key) as never;
  expect(auditTarget({ target_type: "operator", target_id: "425bb6a0", target_name: "Бат" }, raw)).toBe("Бат");
  expect(auditTarget({ target_type: "console_app", target_id: "nexus.console.ops" }, t)).toBe("Системийн үйл ажиллагаа");
  expect(auditTarget({ target_type: "setting", target_id: "ai.model" }, raw)).toBe("ai.model");
  expect(auditTarget({ target_type: "operator", target_id: "gone-id" }, raw)).toBe("—");
  // A kind of thing with no id of its own reads as its kind, in words.
  expect(auditTarget({ target_type: "eid", target_id: "" }, t)).toBe("e-ID");
  expect(auditTarget({ target_type: "session", target_id: "" }, t)).toBe("Сесс");
});

test("a reason the server wrote in English reads in the reader's language", () => {
  expect(auditReason("created by the setup wizard", t)).toBe("Анхны тохируулгаар үүсгэсэн");
  expect(auditReason("хуулийн шаардлага", t)).toBe("хуулийн шаардлага");
});

test("a background job and its detail read in words", () => {
  const tv = ((key: string, vars?: Record<string, string>) => {
    const text = (cp as Record<string, { mn: string }>)[key]?.mn ?? key;
    return text.replace(/\{(\w+)\}/g, (_, name: string) => vars?.[name] ?? "");
  }) as never;
  expect(jobName("scheduled_reports", tv)).toBe("Товлосон тайлан");
  expect(jobName("something_new", tv)).toBe("something_new");
  expect(jobDetail("2 schedule(s) failed on their last run", tv)).toBe("2 товлолт сүүлийн удаа бүтэлгүйтсэн");
  expect(jobDetail("registry said 502", tv)).toBe("registry said 502");
});
