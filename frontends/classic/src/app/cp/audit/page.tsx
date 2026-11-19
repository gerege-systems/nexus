import { redirect } from "next/navigation";

// The ledger is the operators screen's second tab (app/cp/operators?tab=audit).
// Kept as a redirect for bookmarks; filters ride along.
export default async function AuditMoved({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = new URLSearchParams({ tab: "audit" });
  for (const [key, value] of Object.entries(await searchParams)) {
    if (key !== "tab" && typeof value === "string") query.set(key, value);
  }
  redirect(`/cp/operators?${query.toString()}`);
}
