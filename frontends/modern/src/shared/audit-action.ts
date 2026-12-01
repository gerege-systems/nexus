import type { useI18n } from "@/shared/i18n";

type Translate = ReturnType<typeof useI18n>["t"];

/** The columns of an audit row a spreadsheet gets (the console's AuditEntry has them). */
type AuditRow = Record<"created_at" | "operator_email" | "action" | "target_type" | "target_id" | "reason", string> & {
  target_name?: string;
};

/**
 * An audit action's name in words. The trail stores codes (`tenant.suspend`);
 * a screen shows what happened. A code with no entry yet — one added later on
 * the server — is shown as itself rather than as a blank.
 */
export function auditAction(action: string, t: Translate): string {
  const key = `cp.audit_action.${action}`;
  const text = t(key);
  return text === key ? action : text;
}

/** What an audit row acted on, in words: a name the server resolved, a console
 *  app's name, a setting's key — never a bare UUID when anything better exists. */
export function auditTarget(entry: { target_type: string; target_id: string; target_name?: string }, t: Translate): string {
  if (entry.target_name) return entry.target_name;
  if (entry.target_type === "console_app") {
    const key = `cp.app.${entry.target_id.replace(/^nexus\.console\./, "")}`;
    const text = t(key);
    return text === key ? entry.target_id : text;
  }
  if (entry.target_type === "setting" || entry.target_type === "flag") return entry.target_id;
  // The kind of thing (an e-ID, a session, a device), in words, where there is one.
  const key = `cp.audit_target.${entry.target_type}`;
  const text = entry.target_type ? t(key) : key;
  if (text !== key) return text;
  return entry.target_id ? "—" : "";
}

// Reasons the server writes itself, in English, for rows nobody typed.
const SERVER_REASONS: Record<string, string> = {
  "created by the setup wizard": "cp.audit_reason.setup",
};

/** An audit row's reason for display; a server-written one in the reader's language. */
export function auditReason(reason: string, t: Translate): string {
  const key = SERVER_REASONS[reason];
  return key ? t(key) : reason;
}

/**
 * The rows on screen as a spreadsheet: what the filters found, newest first,
 * with a BOM so Excel reads the Cyrillic as UTF-8. Fields are quoted, and one
 * starting with = + - @ is prefixed so a spreadsheet does not run it.
 */
export function auditCSV<Row extends AuditRow>(entries: Row[]): string {
  const cell = (value: string) => {
    const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const head = ["created_at", "operator_email", "action", "target_type", "target_id", "target_name", "reason"];
  const rows = entries.map((e) =>
    [e.created_at, e.operator_email, e.action, e.target_type, e.target_id, e.target_name, e.reason].map((v) => cell(v ?? "")).join(","),
  );
  return "\uFEFF" + [head.join(","), ...rows].join("\r\n");
}
