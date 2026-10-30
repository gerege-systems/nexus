import { redirect } from "next/navigation";

// Scheduled reports are under the background jobs now (app/cp/ops/jobs,
// «Ажил ба хуваарь»). Kept as a redirect for bookmarks.
export default function SchedulesMoved() {
  redirect("/cp/ops/jobs#schedules");
}
