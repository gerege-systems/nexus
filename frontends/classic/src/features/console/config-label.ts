import type { useI18n } from "@/shared/i18n";

type Translate = ReturnType<typeof useI18n>["t"];

/** A setting's or credential's name in words; one added later reads as its key. */
export function configLabel(kind: "setting" | "credential", key: string, t: Translate): string {
  const id = `cp.${kind}.${key}`;
  const text = t(id);
  return text === id ? key : text;
}
