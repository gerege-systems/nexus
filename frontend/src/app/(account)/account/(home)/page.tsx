import { redirect } from "next/navigation";

// The Profile app opens on its dashboard. /me is the app's root, kept as a
// redirect so a bookmark or a rail tile that points at the bare path still
// lands somewhere real.
export default function MeIndex() {
  redirect("/account/dashboard");
}
