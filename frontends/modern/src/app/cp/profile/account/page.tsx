import { redirect } from "next/navigation";

// The account is on the console dashboard itself now (app/cp/profile).
// Kept as a redirect for bookmarks.
export default function AccountMoved() {
  redirect("/cp/profile");
}
