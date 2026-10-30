// Spelled out, so Tailwind sees the classes.
const TONE = { success: "text-success", warning: "text-warning", danger: "text-danger" } as const;

/** One figure at the top of a console list: what it counts, the number, and a line of why. */
export default function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value?: number;
  hint?: string;
  tone?: "success" | "warning" | "danger";
}) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${tone ? TONE[tone] : "text-foreground"}`}>{value ?? "—"}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}
