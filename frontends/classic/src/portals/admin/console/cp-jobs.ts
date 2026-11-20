import type { useI18n } from "@/shared/i18n";

type Translate = ReturnType<typeof useI18n>["t"];

/** A background job's name in words; a job added later shows as its key. */
export function jobName(name: string, t: Translate): string {
  const key = `cp.job.${name}`;
  const text = t(key);
  return text === key ? name : text;
}

/**
 * A job's detail in the reader's language. The server writes two fixed
 * sentences in English; anything else is an error's own words and is shown as
 * it came.
 */
export function jobDetail(detail: string, t: Translate): string {
  if (detail === "the catalogue comes from the bundled file") return t("cp.job.detail.bundled_catalogue");
  const failed = /^(\d+) schedule\(s\) failed on their last run$/.exec(detail);
  if (failed) return t("cp.job.detail.schedules_failed", { count: failed[1] });
  return detail;
}
