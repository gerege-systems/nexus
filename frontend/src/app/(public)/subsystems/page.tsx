import { redirect } from "next/navigation";

// Part of /about now.
export default function Page() {
  redirect("/about#subsystems");
}
