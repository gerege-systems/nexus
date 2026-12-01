"use client";

import { HomePage } from "@/portals/me/home/home-page";

/** «Нүүр»: the person's board (portals/me/home/home-board); the profile is «Профайл ба e-ID» (/account/profile). */
export default function MyDashboardPage() {
  return <HomePage board />;
}
