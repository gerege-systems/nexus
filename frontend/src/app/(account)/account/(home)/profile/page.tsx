import { redirect } from "next/navigation";

// The profile is the dashboard's Профайл tab now (src/features/home/PersonHome).
// Kept as a redirect for bookmarks and the links that still name it.
export default function ProfileMoved() {
  redirect("/account/dashboard");
}
